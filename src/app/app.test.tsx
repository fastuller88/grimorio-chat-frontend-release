import { StrictMode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import type {
  AssistantResponse,
  BootstrapResponse,
  TimelineItem,
} from "../api/types";
import { TestAuthProvider } from "../auth/auth-context";
import { ThemeProvider } from "../theme/theme";
import { App } from "./app";

const conversation = {
  id: "10000000-0000-4000-8000-000000000001",
  createdAt: "2026-08-04T00:00:00.000Z",
  updatedAt: "2026-08-04T00:00:00.000Z",
};

const activeResponse: AssistantResponse = {
  id: "30000000-0000-4000-8000-000000000001",
  conversationId: conversation.id,
  clientResponseId: "client-response",
  sourceMessageId: "20000000-0000-4000-8000-000000000001",
  status: "pending",
  content: null,
  sequence: 0,
  failureCode: null,
  createdAt: "2026-08-04T00:00:00.000Z",
  startedAt: null,
  finishedAt: null,
  saved: false,
};

function bootstrap(
  overrides: Partial<BootstrapResponse> = {},
): BootstrapResponse {
  return {
    conversation,
    timeline: { items: [], nextCursor: null },
    activeResponse: null,
    ...overrides,
  };
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

function renderApp(path = "/", strict = false) {
  localStorage.setItem("grimorio:test-authenticated", "true");
  const tree = (
    <TestAuthProvider>
      <ThemeProvider>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>
    </TestAuthProvider>
  );
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe("Grimorio application", () => {
  it("waits for authentication and protects the private route", async () => {
    render(
      <TestAuthProvider>
        <ThemeProvider>
          <MemoryRouter initialEntries={["/"]}>
            <App />
          </MemoryRouter>
        </ThemeProvider>
      </TestAuthProvider>,
    );
    expect(
      await screen.findByRole("heading", {
        name: "Continúa tu conversación.",
      }),
    ).toBeVisible();
    expect(screen.getByText("Grimorio de")).toBeVisible();
    expect(screen.getByText("persona@ejemplo.test")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Seguir conversando" }),
    ).toBeVisible();
    expect(
      screen.queryByText("Tu cuenta está protegida por Clerk."),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Historia")).not.toBeInTheDocument();
  });

  it("centralizes bootstrap under React Strict Mode", async () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL) =>
      Promise.resolve(json(bootstrap())),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/", true);
    expect(
      await screen.findByText("No voy a fingir que ya te conozco."),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Mostrar una foto" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Contarlo con mi voz" }),
    ).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toContain("/v1/bootstrap");
  });

  it("resynchronizes the timeline when the tab regains focus", async () => {
    let bootstrapCalls = 0;
    const newest: TimelineItem = {
      id: "newest",
      conversationId: conversation.id,
      role: "assistant",
      content: "Mensaje recién completado",
      status: "completed",
      saved: false,
      createdAt: "2026-08-04T03:00:00.000Z",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        bootstrapCalls += 1;
        return json(
          bootstrap({
            timeline: {
              items: bootstrapCalls > 1 ? [newest] : [],
              nextCursor: null,
            },
          }),
        );
      }),
    );
    renderApp();
    await screen.findByText("No voy a fingir que ya te conozco.");
    fireEvent.focus(window);
    expect(await screen.findByText("Mensaje recién completado")).toBeVisible();
    expect(bootstrapCalls).toBe(2);
  });

  it("loads older timeline items from the combined cursor endpoint", async () => {
    const recent: TimelineItem = {
      id: "recent",
      conversationId: conversation.id,
      role: "assistant",
      content: "Reciente",
      status: "completed",
      saved: false,
      createdAt: "2026-08-04T02:00:00.000Z",
    };
    const older: TimelineItem = {
      id: "older",
      conversationId: conversation.id,
      role: "user",
      content: "Anterior",
      status: "completed",
      saved: false,
      createdAt: "2026-08-04T01:00:00.000Z",
    };
    const fetchMock = vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        requestUrl(input).includes("/timeline?")
          ? json({ items: [older], nextCursor: null })
          : json(
              bootstrap({
                timeline: { items: [recent], nextCursor: "older-cursor" },
              }),
            ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    expect(await screen.findByText("Reciente")).toBeVisible();
    const scroll = screen.getByTestId("conversation-scroll");
    Object.defineProperties(scroll, {
      scrollTop: { value: 0, writable: true },
      scrollHeight: { value: 800, configurable: true },
    });
    fireEvent.scroll(scroll);
    expect(await screen.findByText("Anterior")).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        requestUrl(url).includes("/timeline?after=older-cursor"),
      ),
    ).toBe(true);
  });

  it("offers a way back to the latest message after scrolling away from it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json(bootstrap())),
    );
    renderApp();
    await screen.findByLabelText("Escribir un mensaje");
    const scroll = screen.getByTestId("conversation-scroll");
    const scrollTo = vi.fn();
    Object.defineProperties(scroll, {
      clientHeight: { value: 200, configurable: true },
      scrollHeight: { value: 800, configurable: true },
      scrollTop: { value: 100, writable: true },
      scrollTo: { value: scrollTo, configurable: true },
    });

    fireEvent.scroll(scroll);
    const jump = await screen.findByLabelText(
      "Volver al final de la conversación",
    );
    await userEvent.click(jump);
    expect(scrollTo).toHaveBeenCalledWith({ top: 800, behavior: "smooth" });
  });

  it("sends text, streams deltas, and reconciles the durable response", async () => {
    const completed = {
      ...activeResponse,
      status: "completed" as const,
      content:
        "# Título\n\nUna **mirada** y *pausa*.\n\n- elemento\n\n> una cita\n\n`literal`\n\n---",
      sequence: 3,
      finishedAt: "2026-08-04T00:00:02.000Z",
    };
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'event: response.started\ndata: {"type":"response.started","responseId":"30000000-0000-4000-8000-000000000001","sequence":1,"occurredAt":"2026-08-04T00:00:00.000Z"}\n\n',
          ),
        );
        controller.enqueue(
          encoder.encode(
            'event: response.delta\ndata: {"type":"response.delta","responseId":"30000000-0000-4000-8000-000000000001","sequence":2,"occurredAt":"2026-08-04T00:00:01.000Z","delta":"Una mirada"}\n\n',
          ),
        );
        controller.enqueue(
          encoder.encode(
            'event: response.completed\ndata: {"type":"response.completed","responseId":"30000000-0000-4000-8000-000000000001","sequence":3,"occurredAt":"2026-08-04T00:00:02.000Z","content":"Una **mirada** completa."}\n\n',
          ),
        );
        controller.close();
      },
    });
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = requestUrl(input);
        if (url.endsWith("/v1/bootstrap")) return json(bootstrap());
        if (url.endsWith("/messages"))
          return json(
            {
              id: activeResponse.sourceMessageId,
              conversationId: conversation.id,
              clientMessageId: "message",
              role: "user",
              content: "Quiero **contarte** algo",
              createdAt: activeResponse.createdAt,
            },
            201,
          );
        if (url.endsWith("/responses")) return json(activeResponse, 201);
        if (url.endsWith("/events"))
          return new Response(stream, {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          });
        return json(completed);
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    const composer = await screen.findByLabelText("Escribir un mensaje");
    await userEvent.type(composer, "Quiero **contarte** algo");
    expect(
      screen.queryByLabelText("Grabar nota de voz"),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Enviar fragmento"));
    expect(
      await screen.findByRole("heading", { name: "Título" }),
    ).toBeVisible();
    const bold = screen.getByText("mirada");
    expect(bold).toBeVisible();
    expect(bold.tagName).toBe("STRONG");
    expect(screen.getByText("pausa").tagName).toBe("EM");
    expect(screen.getByRole("listitem")).toHaveTextContent("elemento");
    expect(screen.getByText("una cita")).toBeVisible();
    expect(screen.getByText("literal").tagName).toBe("CODE");
    expect(screen.getByRole("separator")).toBeVisible();
    const userBold = screen.getByText("contarte");
    expect(userBold.tagName).toBe("STRONG");
    expect(
      screen.queryByLabelText("Detener respuesta"),
    ).not.toBeInTheDocument();
    const messageCall = fetchMock.mock.calls.find(([input]) =>
      requestUrl(input).endsWith("/messages"),
    );
    const messageHeaders = new Headers(messageCall?.[1]?.headers);
    expect(messageHeaders.get("Content-Type")).toBe("application/json");
    expect(messageHeaders.get("Authorization")).toBe("Bearer test-clerk-token");
    const streamCall = fetchMock.mock.calls.find(([input]) =>
      requestUrl(input).endsWith("/events"),
    );
    const streamHeaders = new Headers(streamCall?.[1]?.headers);
    expect(streamHeaders.get("Accept")).toBe("text/event-stream");
    expect(streamHeaders.get("Authorization")).toBe("Bearer test-clerk-token");
  });

  it("recovers an active response and only unlocks after durable cancellation", async () => {
    const cancelled = {
      ...activeResponse,
      status: "cancelled" as const,
      sequence: 1,
      finishedAt: "2026-08-04T00:00:02.000Z",
    };
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input);
        if (url.endsWith("/v1/bootstrap"))
          return json(bootstrap({ activeResponse }));
        if (url.endsWith("/cancel") && init?.method === "POST")
          return json(cancelled);
        return json(activeResponse);
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    expect(await screen.findByLabelText("Detener respuesta")).toBeVisible();
    expect(screen.getByLabelText("Escribir un mensaje")).toBeDisabled();
    await userEvent.click(screen.getByLabelText("Detener respuesta"));
    expect(await screen.findByText("Respuesta detenida.")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByLabelText("Escribir un mensaje")).toBeEnabled(),
    );
  });

  it("treats response_already_active as state recovery", async () => {
    let bootstrapCalls = 0;
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input);
        if (url.endsWith("/v1/bootstrap")) {
          bootstrapCalls += 1;
          return json(
            bootstrap({
              activeResponse: bootstrapCalls > 1 ? activeResponse : null,
            }),
          );
        }
        if (url.endsWith("/messages")) {
          return json(
            {
              id: activeResponse.sourceMessageId,
              conversationId: conversation.id,
              clientMessageId: "message",
              role: "user",
              content: "Dos pestañas",
              createdAt: activeResponse.createdAt,
            },
            201,
          );
        }
        if (url.endsWith("/responses") && init?.method === "POST") {
          return json(
            {
              error: {
                code: "response_already_active",
                message: "A response is already active.",
              },
            },
            409,
          );
        }
        return json(activeResponse);
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    const composer = await screen.findByLabelText("Escribir un mensaje");
    await userEvent.type(composer, "Dos pestañas");
    await userEvent.click(screen.getByLabelText("Enviar fragmento"));
    expect(await screen.findByLabelText("Detener respuesta")).toBeVisible();
    expect(screen.getByLabelText("Escribir un mensaje")).toBeDisabled();
    expect(bootstrapCalls).toBe(2);
  });

  it("closes the session from the authenticated menu", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        requestUrl(input).endsWith("/v1/saved-responses")
          ? json({ items: [], nextCursor: null })
          : json(bootstrap()),
      ),
    );
    renderApp();
    await screen.findByText("No voy a fingir que ya te conozco.");
    await userEvent.click(screen.getByLabelText("Abrir menú"));
    await userEvent.click(
      screen.getByRole("button", { name: "Cerrar sesión" }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Continúa tu conversación.",
      }),
    ).toBeVisible();
    expect(localStorage.getItem("grimorio:test-authenticated")).toBeNull();
  });

  it("saves and unsaves a completed response through the durable endpoint", async () => {
    const response: TimelineItem = {
      id: activeResponse.id,
      conversationId: conversation.id,
      role: "assistant",
      content: "Una respuesta para conservar",
      status: "completed",
      saved: false,
      createdAt: activeResponse.createdAt,
    };
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input);
        if (url.endsWith("/saved") && init?.method === "PUT")
          return json({
            responseId: response.id,
            conversationId: conversation.id,
            saved: true,
            savedAt: "2026-08-13T20:00:00.000Z",
          });
        if (url.endsWith("/saved") && init?.method === "DELETE")
          return json({
            responseId: response.id,
            conversationId: conversation.id,
            saved: false,
            savedAt: null,
          });
        return json(
          bootstrap({ timeline: { items: [response], nextCursor: null } }),
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    const save = await screen.findByRole("button", {
      name: "Recordar huella",
    });
    await userEvent.click(save);
    expect(
      await screen.findByRole("button", { name: "Olvidar huella" }),
    ).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(
      screen.getByRole("button", { name: "Olvidar huella" }),
    );
    expect(
      await screen.findByRole("button", { name: "Recordar huella" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          requestUrl(input).endsWith("/saved") && init?.method === "PUT",
      ),
    ).toBe(true);
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          requestUrl(input).endsWith("/saved") && init?.method === "DELETE",
      ),
    ).toBe(true);
  });

  it("loads the owner-scoped saved response list in the drawer", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) =>
        requestUrl(input).endsWith("/v1/saved-responses")
          ? json({
              items: [
                {
                  responseId: activeResponse.id,
                  conversationId: conversation.id,
                  content: "Respuesta guardada desde el servidor",
                  createdAt: activeResponse.createdAt,
                  savedAt: "2026-08-13T20:00:00.000Z",
                },
              ],
              nextCursor: null,
            })
          : requestUrl(input).endsWith("/saved") && init?.method === "DELETE"
            ? json({
                responseId: activeResponse.id,
                conversationId: conversation.id,
                saved: false,
                savedAt: null,
              })
            : json(bootstrap()),
    );
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/guardadas");
    expect(
      await screen.findByText("Respuesta guardada desde el servidor"),
    ).toBeVisible();
    expect(screen.getByText(/Huella del/u)).toBeVisible();
    await userEvent.click(
      screen.getByRole("button", { name: "Olvidar huella" }),
    );
    expect(
      await screen.findByText("Todavía no has recordado huellas."),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          requestUrl(input).endsWith("/saved") && init?.method === "DELETE",
      ),
    ).toBe(true);
  });

  it("recovers an off-screen saved response and continues toward older context", async () => {
    const recent: TimelineItem = {
      id: "40000000-0000-4000-8000-000000000004",
      conversationId: conversation.id,
      role: "assistant",
      content: "Mensaje reciente visible en el bootstrap",
      status: "completed",
      saved: false,
      createdAt: "2026-08-14T08:00:00.000Z",
    };
    const anchored: TimelineItem = {
      id: activeResponse.id,
      conversationId: conversation.id,
      role: "assistant",
      content: "Respuesta anclada en su conversación",
      status: "completed",
      saved: true,
      createdAt: activeResponse.createdAt,
    };
    const aroundAnchor: TimelineItem = {
      id: "20000000-0000-4000-8000-000000000002",
      conversationId: conversation.id,
      role: "user",
      content: "Pregunta que originó la huella",
      status: "completed",
      saved: false,
      createdAt: "2026-08-03T23:59:00.000Z",
    };
    const muchOlder: TimelineItem = {
      id: "20000000-0000-4000-8000-000000000001",
      conversationId: conversation.id,
      role: "user",
      content: "Mensaje recuperado al pedir hacia atrás",
      status: "completed",
      saved: false,
      createdAt: "2026-08-03T22:00:00.000Z",
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.endsWith("/v1/saved-responses"))
        return json({
          items: [
            {
              responseId: anchored.id,
              conversationId: conversation.id,
              content: anchored.content,
              createdAt: anchored.createdAt,
              savedAt: "2026-08-13T20:00:00.000Z",
            },
          ],
          nextCursor: null,
        });
      if (url.includes("cursor=older-context"))
        return json({
          items: [muchOlder],
          anchorId: anchored.id,
          olderCursor: null,
          newerCursor: null,
        });
      if (url.includes("/timeline/context?"))
        return json({
          items: [aroundAnchor, anchored],
          anchorId: anchored.id,
          olderCursor: "older-context",
          newerCursor: null,
        });
      return json(
        bootstrap({ timeline: { items: [recent], nextCursor: null } }),
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    renderApp("/guardadas");
    expect(
      await screen.findByText("Mensaje reciente visible en el bootstrap"),
    ).toBeVisible();
    expect(
      screen.queryByLabelText("Huella seleccionada"),
    ).not.toBeInTheDocument();
    await screen.findByText(anchored.content as string);
    fireEvent.click(screen.getByRole("link"));
    expect(await screen.findByLabelText("Huella seleccionada")).toHaveClass(
      "timeline-anchor",
    );
    expect(
      fetchMock.mock.calls.some(([input]) => {
        const url = requestUrl(input);
        return (
          url.includes("/timeline/context?") &&
          url.includes(`responseId=${anchored.id}`)
        );
      }),
    ).toBe(true);
    expect(screen.getByText("Pregunta que originó la huella")).toBeVisible();

    const scroll = screen.getByTestId("conversation-scroll");
    Object.defineProperties(scroll, {
      scrollTop: { value: 0, writable: true },
      scrollHeight: { value: 1200, configurable: true },
      clientHeight: { value: 600, configurable: true },
    });
    fireEvent.scroll(scroll);

    expect(
      await screen.findByText("Mensaje recuperado al pedir hacia atrás"),
    ).toBeVisible();
    expect(
      fetchMock.mock.calls.some(([input]) => {
        const url = requestUrl(input);
        return (
          url.includes("/timeline/context?") &&
          url.includes(`responseId=${anchored.id}`) &&
          url.includes("cursor=older-context")
        );
      }),
    ).toBe(true);
    expect(
      screen.getAllByText("Respuesta anclada en su conversación"),
    ).toHaveLength(1);
  });

  it("keeps a selected photograph local without making backend calls", async () => {
    const fetchMock = vi.fn(async () => json(bootstrap()));
    vi.stubGlobal("fetch", fetchMock);
    renderApp();
    await screen.findByText("No voy a fingir que ya te conozco.");
    const file = new File(["image"], "recuerdo.png", { type: "image/png" });
    await userEvent.upload(
      screen.getByLabelText("Seleccionar fotografía"),
      file,
    );
    expect(screen.getByRole("img", { name: "recuerdo.png" })).toBeVisible();
    expect(
      await screen.findByText("Fotografía lista para enviar."),
    ).toBeVisible();
    expect(screen.queryByText("Lista para enviar")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("opens an authenticated message photograph full screen and closes it", async () => {
    const photographedMessage: TimelineItem = {
      id: "message-with-photo",
      conversationId: conversation.id,
      role: "user",
      content: "Un recuerdo",
      imageAttachment: {
        id: "40000000-0000-4000-8000-000000000001",
        conversationId: conversation.id,
        mediaType: "image/png",
        byteLength: 12,
        createdAt: "2026-08-04T00:00:00.000Z",
      },
      status: "completed",
      saved: false,
      createdAt: "2026-08-04T00:00:00.000Z",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        requestUrl(input).endsWith("/content")
          ? new Response(new Blob(["image"], { type: "image/png" }))
          : json(
              bootstrap({
                timeline: { items: [photographedMessage], nextCursor: null },
              }),
            ),
      ),
    );
    renderApp();

    const thumbnail = await screen.findByRole("button", {
      name: "Ampliar fotografía",
    });
    await userEvent.click(thumbnail);
    expect(
      screen.getByRole("dialog", { name: "Fotografía ampliada" }),
    ).toBeVisible();
    expect(document.body.style.overflow).toBe("hidden");

    await userEvent.click(
      screen.getByRole("button", { name: "Cerrar fotografía" }),
    );
    expect(
      screen.queryByRole("dialog", { name: "Fotografía ampliada" }),
    ).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(thumbnail).toHaveFocus();
  });

  it("records a local voice note and exposes stop and preview controls", async () => {
    class FakeMediaRecorder extends EventTarget {
      mimeType = "audio/webm";
      state: RecordingState = "inactive";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        const data = new Event("dataavailable");
        Object.defineProperty(data, "data", {
          value: new Blob(["voice"], { type: this.mimeType }),
        });
        this.dispatchEvent(data);
        this.dispatchEvent(new Event("stop"));
      }
    }
    const stopTrack = vi.fn();
    vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn(async () => ({
          getTracks: () => [{ stop: stopTrack }],
        })),
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) =>
        requestUrl(input).endsWith("/v1/audio-transcriptions")
          ? json({ text: "Texto transcrito para revisar" })
          : json(bootstrap()),
      ),
    );
    renderApp();
    await screen.findByText("No voy a fingir que ya te conozco.");
    await userEvent.click(
      screen.getByRole("button", { name: "Contarlo con mi voz" }),
    );
    expect(await screen.findByText("00:00")).toBeVisible();
    expect(screen.getByRole("button", { name: "Terminar" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Terminar" }));
    expect(
      await screen.findByDisplayValue("Texto transcrito para revisar"),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Reproducir nota" }),
    ).not.toBeInTheDocument();
    expect(stopTrack).toHaveBeenCalledOnce();
  });
});
