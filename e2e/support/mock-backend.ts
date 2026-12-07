import type { Page, Route } from "@playwright/test";

const conversation = {
  id: "10000000-0000-4000-8000-000000000001",
  createdAt: "2026-08-04T00:00:00.000Z",
  updatedAt: "2026-08-04T00:00:00.000Z",
};

export interface MockBackendOptions {
  activeOnBootstrap?: boolean;
  holdResponse?: boolean;
  withHistory?: boolean;
}

export async function installMockBackend(
  page: Page,
  options: MockBackendOptions = {},
) {
  const sourceId = "20000000-0000-4000-8000-000000000001";
  const responseId = "30000000-0000-4000-8000-000000000001";
  let active = options.activeOnBootstrap
    ? assistantResponse("pending", null, 0)
    : null;
  let durable = active;
  const recent = timelineItem(
    "recent",
    "assistant",
    "Mensaje reciente de ejemplo.",
  );
  const older = timelineItem("older", "user", "Un fragmento anterior.");

  await page.route("**/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.headers().authorization !== "Bearer test-clerk-token") {
      await json(route, { error: { code: "authentication_required" } }, 401);
      return;
    }
    if (url.pathname === "/v1/bootstrap") {
      await json(route, {
        conversation,
        timeline: {
          items: options.withHistory ? [recent] : [],
          nextCursor: options.withHistory ? "older-cursor" : null,
        },
        activeResponse: active,
      });
      return;
    }
    if (url.pathname.endsWith("/timeline")) {
      await json(route, { items: [older], nextCursor: null });
      return;
    }
    if (url.pathname === "/v1/saved-responses") {
      await json(route, { items: [], nextCursor: null });
      return;
    }
    if (
      url.pathname.endsWith("/image-attachments") &&
      request.method() === "POST"
    ) {
      await json(
        route,
        {
          id: "40000000-0000-4000-8000-000000000001",
          conversationId: conversation.id,
          mediaType: "image/png",
          byteLength: 12,
          createdAt: "2026-08-04T00:00:00.000Z",
        },
        201,
      );
      return;
    }
    if (
      url.pathname === "/v1/audio-transcriptions" &&
      request.method() === "POST"
    ) {
      await json(route, { text: "Texto transcrito" });
      return;
    }
    if (url.pathname.endsWith("/messages") && request.method() === "POST") {
      const input = request.postDataJSON() as {
        clientMessageId: string;
        content: string;
      };
      await json(
        route,
        {
          id: sourceId,
          conversationId: conversation.id,
          clientMessageId: input.clientMessageId,
          role: "user",
          content: input.content,
          createdAt: "2026-08-04T00:00:00.000Z",
        },
        201,
      );
      return;
    }
    if (url.pathname.endsWith("/responses") && request.method() === "POST") {
      active = assistantResponse("pending", null, 0);
      durable = active;
      await json(route, active, 201);
      return;
    }
    if (url.pathname.endsWith("/events")) {
      if (options.holdResponse) {
        durable = assistantResponse("in_progress", null, 1);
        active = durable;
        await route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body: sse("response.started", {
            responseId,
            sequence: 1,
            occurredAt: "2026-08-04T00:00:01.000Z",
          }),
        });
      } else {
        durable = assistantResponse("completed", "Respuesta de ejemplo.", 3);
        active = null;
        await route.fulfill({
          status: 200,
          contentType: "text/event-stream",
          body:
            sse("response.started", {
              responseId,
              sequence: 1,
              occurredAt: "2026-08-04T00:00:01.000Z",
            }) +
            sse("response.delta", {
              responseId,
              sequence: 2,
              occurredAt: "2026-08-04T00:00:02.000Z",
              delta: "Respuesta",
            }) +
            sse("response.completed", {
              responseId,
              sequence: 3,
              occurredAt: "2026-08-04T00:00:03.000Z",
              content: "Respuesta de ejemplo.",
            }),
        });
      }
      return;
    }
    if (url.pathname.endsWith("/cancel") && request.method() === "POST") {
      durable = assistantResponse(
        "cancelled",
        null,
        Math.max(durable?.sequence ?? 0, 1),
      );
      active = null;
      await json(route, durable);
      return;
    }
    if (url.pathname.includes(`/responses/${responseId}`)) {
      await json(route, durable ?? assistantResponse("cancelled", null, 1));
      return;
    }
    await json(route, { error: { code: "not_found" } }, 404);
  });
}

function assistantResponse(
  status: "pending" | "in_progress" | "completed" | "cancelled",
  content: string | null,
  sequence: number,
) {
  return {
    id: "30000000-0000-4000-8000-000000000001",
    conversationId: conversation.id,
    clientResponseId: "web-response-test",
    sourceMessageId: "20000000-0000-4000-8000-000000000001",
    status,
    content,
    sequence,
    failureCode: null,
    createdAt: "2026-08-04T00:00:00.000Z",
    startedAt: status === "pending" ? null : "2026-08-04T00:00:01.000Z",
    finishedAt:
      status === "completed" || status === "cancelled"
        ? "2026-08-04T00:00:03.000Z"
        : null,
    saved: false,
  };
}

function timelineItem(id: string, role: "user" | "assistant", content: string) {
  return {
    id,
    conversationId: conversation.id,
    role,
    content,
    status: "completed",
    saved: false,
    createdAt: "2026-08-04T00:00:00.000Z",
  };
}

function sse(type: string, body: Record<string, unknown>) {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`;
}

async function json(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}
