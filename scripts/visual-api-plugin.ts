import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export function visualApiPlugin(enabled: boolean): Plugin {
  return {
    name: "grimorio-visual-test-api",
    configureServer(server) {
      if (!enabled) return;
      let activeResponse: Record<string, unknown> | null = null;
      let durableResponse: Record<string, unknown> | null = null;
      server.middlewares.use((request, response, next) => {
        const path = request.url ?? "";
        if (!path.startsWith("/v1/")) {
          next();
          return;
        }
        if (path === "/v1/bootstrap") {
          sendJson(response, {
            conversation,
            timeline: { items: [], nextCursor: null },
            activeResponse,
          });
          return;
        }
        if (path.includes("/timeline?")) {
          sendJson(response, { items: olderTimeline, nextCursor: null });
          return;
        }
        if (path.endsWith("/messages") && request.method === "POST") {
          void readJson(request).then((body) =>
            sendJson(
              response,
              {
                id: sourceMessageId,
                conversationId,
                clientMessageId: body.clientMessageId,
                role: "user",
                content: body.content,
                createdAt: now,
              },
              201,
            ),
          );
          return;
        }
        if (path.endsWith("/responses") && request.method === "POST") {
          activeResponse = responseResource("pending", null, 0);
          durableResponse = activeResponse;
          sendJson(response, activeResponse, 201);
          return;
        }
        if (path.endsWith("/events")) {
          durableResponse = responseResource(
            "completed",
            "Este es otro mensaje de prueba.",
            4,
          );
          activeResponse = null;
          response.writeHead(200, {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
          });
          response.end(
            sse("response.started", {
              responseId,
              sequence: 1,
              occurredAt: now,
            }) +
              sse("response.delta", {
                responseId,
                sequence: 2,
                occurredAt: now,
                delta: "Este es otro ",
              }) +
              sse("response.delta", {
                responseId,
                sequence: 3,
                occurredAt: now,
                delta: "mensaje de prueba.",
              }) +
              sse("response.completed", {
                responseId,
                sequence: 4,
                occurredAt: now,
                content: durableResponse.content,
              }),
          );
          return;
        }
        if (path.endsWith("/cancel") && request.method === "POST") {
          durableResponse = responseResource("cancelled", null, 1);
          activeResponse = null;
          sendJson(response, durableResponse);
          return;
        }
        if (path.includes(`/responses/${responseId}`)) {
          sendJson(
            response,
            durableResponse ?? responseResource("pending", null, 0),
          );
          return;
        }
        sendJson(response, { error: { code: "not_found" } }, 404);
      });
    },
  };
}

const now = "2026-08-04T15:00:00.000Z";
const conversationId = "10000000-0000-4000-8000-000000000001";
const sourceMessageId = "20000000-0000-4000-8000-000000000001";
const responseId = "30000000-0000-4000-8000-000000000001";
const conversation = { id: conversationId, createdAt: now, updatedAt: now };
const olderTimeline = [
  timeline(
    "visual-older-assistant",
    "assistant",
    "Volver también puede ser una forma de continuar.",
  ),
  timeline(
    "visual-older-user",
    "user",
    "Quería dejar esto aquí para volver después.",
  ),
];

function timeline(id: string, role: "user" | "assistant", content: string) {
  return {
    id,
    conversationId,
    role,
    content,
    status: "completed",
    createdAt: now,
  };
}

function responseResource(
  status: string,
  content: string | null,
  sequence: number,
) {
  return {
    id: responseId,
    conversationId,
    clientResponseId: "visual-response",
    sourceMessageId,
    status,
    content,
    sequence,
    failureCode: null,
    createdAt: now,
    startedAt: status === "pending" ? null : now,
    finishedAt: status === "completed" || status === "cancelled" ? now : null,
  };
}

function sse(type: string, body: Record<string, unknown>) {
  return `event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`;
}

function sendJson(response: ServerResponse, body: unknown, status = 200) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readJson(
  request: IncomingMessage,
): Promise<Record<string, unknown>> {
  request.setEncoding("utf8");
  let body = "";
  for await (const chunk of request) {
    if (typeof chunk === "string") body += chunk;
  }
  return JSON.parse(body) as Record<string, unknown>;
}
