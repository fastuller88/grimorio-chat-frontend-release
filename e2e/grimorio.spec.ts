import { expect, test } from "@playwright/test";
import { installMockBackend } from "./support/mock-backend";

test("invitation, manual introduction, registration, and canonical bootstrap", async ({
  page,
}) => {
  await installMockBackend(page);
  await page.goto("/aceptar-invitacion?__clerk_ticket=test-ticket");
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(
    page.getByText("Has recibido una invitación al chat"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Contraseña").fill("una-clave-segura");
  await page.getByRole("button", { name: "Aceptar invitación" }).click();
  await expect(
    page.getByText("No voy a fingir que ya te conozco."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mostrar una foto" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Contarlo con mi voz" }),
  ).toBeVisible();
  await page.getByLabel("Ir al final de la conversación").click();
  await expect(page.getByLabel("Ir al final de la conversación")).toHaveClass(
    /home-pulse/,
  );
  await expect(page).toHaveURL("/");
});

test("login, text streaming, theme, and logout", async ({ page }) => {
  await installMockBackend(page);
  await page.goto("/login");
  await expect(
    page.getByRole("heading", {
      name: "Continúa tu conversación.",
    }),
  ).toBeVisible();
  await expect(page.getByText("persona@ejemplo.test")).toBeVisible();
  await expect(page.getByText(/protegida por Clerk/i)).toHaveCount(0);
  await page.getByLabel("Contraseña").fill("una-clave-segura");
  await page.getByRole("button", { name: "Seguir conversando" }).click();
  await page.getByLabel("Escribir un mensaje").fill("Quiero compartir algo");
  await expect(page.getByLabel("Grabar nota de voz")).toHaveCount(0);
  const photoPosition = await page
    .getByLabel("Añadir fotografía")
    .boundingBox();
  const sendPosition = await page.getByLabel("Enviar fragmento").boundingBox();
  expect(
    Math.abs((photoPosition?.y ?? 0) - (sendPosition?.y ?? 0)),
  ).toBeLessThan(2);
  await page.getByLabel("Enviar fragmento").click();
  await expect(page.getByText("Respuesta de ejemplo.")).toBeVisible();
  await page.getByLabel("Abrir menú").click();
  await page.getByRole("button", { name: "Claro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
});

test("loads older combined timeline without duplicates", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("grimorio:test-authenticated", "true"),
  );
  await installMockBackend(page, { withHistory: true });
  await page.goto("/");
  await expect(page.getByText("Mensaje reciente de ejemplo.")).toBeVisible();
  await page.locator(".conversation-scroll").evaluate((element) => {
    element.scrollTop = 0;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect(page.getByText("Un fragmento anterior.")).toBeVisible();
});

test("stops a recovered active response durably", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("grimorio:test-authenticated", "true"),
  );
  await installMockBackend(page, {
    activeOnBootstrap: true,
    holdResponse: true,
  });
  await page.goto("/");
  await expect(page.getByLabel("Escribir un mensaje")).toBeDisabled();
  await page.getByLabel("Detener respuesta").click();
  await expect(page.getByText("Respuesta detenida.")).toBeVisible();
  await expect(page.getByLabel("Escribir un mensaje")).toBeEnabled();
});

test("reloads during an active response without generating a second one", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("grimorio:test-authenticated", "true"),
  );
  await installMockBackend(page, { holdResponse: true });
  await page.goto("/");
  await page
    .getByLabel("Escribir un mensaje")
    .fill("Una respuesta que seguirá activa");
  await page.getByLabel("Enviar fragmento").click();
  await expect(page.getByLabel("Detener respuesta")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Detener respuesta")).toBeVisible();
  await expect(page.getByLabel("Escribir un mensaje")).toBeDisabled();
});

test("supports direct private navigation and connected sections honestly", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("grimorio:test-authenticated", "true"),
  );
  await installMockBackend(page);
  await page.goto("/guardadas");
  await expect(
    page.getByText("Todavía no has recordado huellas."),
  ).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page.goto("/momentos");
  await expect(page).toHaveURL("/guardadas");
  await expect(
    page.getByText("Todavía no has recordado huellas."),
  ).toBeVisible();
});

test("keeps a selected photograph as a local draft", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("grimorio:test-authenticated", "true"),
  );
  await installMockBackend(page);
  await page.goto("/");
  await page.getByLabel("Seleccionar fotografía").setInputFiles({
    name: "recuerdo.png",
    mimeType: "image/png",
    buffer: Buffer.from("local-photo"),
  });
  await expect(page.getByRole("img", { name: "recuerdo.png" })).toBeVisible();
  await page.getByLabel("Enviar fragmento").click();
  await expect(page.getByText("Respuesta de ejemplo.")).toBeVisible();
});

test("transcribes a voice note into editable text when recording stops", async ({
  page,
}) => {
  await page.addInitScript(() => {
    class TestMediaRecorder extends EventTarget {
      mimeType = "audio/webm";
      state: RecordingState = "inactive";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.dispatchEvent(
          new BlobEvent("dataavailable", {
            data: new Blob(["local-voice"], { type: this.mimeType }),
          }),
        );
        this.dispatchEvent(new Event("stop"));
      }
    }
    Object.defineProperty(window, "MediaRecorder", {
      configurable: true,
      value: TestMediaRecorder,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => ({
          getTracks: () => [{ stop() {} }],
        }),
      },
    });
    localStorage.setItem("grimorio:test-authenticated", "true");
  });
  await installMockBackend(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Contarlo con mi voz" }).click();
  await expect(page.getByRole("button", { name: "Terminar" })).toBeVisible();
  await expect(page.getByText("00:00")).toBeVisible();
  await page.getByRole("button", { name: "Terminar" }).click();
  await expect(page.getByLabel("Escribir un mensaje")).toHaveValue(
    "Texto transcrito",
  );
  await expect(
    page.getByRole("button", { name: "Reproducir nota" }),
  ).toHaveCount(0);
});
