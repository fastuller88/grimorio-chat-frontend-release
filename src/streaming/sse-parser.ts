import type { ResponseEvent } from "../api/types";

export interface ParsedSseEvent {
  event?: string;
  id?: string;
  data: string;
}

export class SseParser {
  private buffer = "";

  push(chunk: string): ParsedSseEvent[] {
    this.buffer += chunk.replaceAll("\r\n", "\n").replaceAll("\r", "\n");
    const events: ParsedSseEvent[] = [];
    let boundary = this.buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const block = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const parsed = parseBlock(block);
      if (parsed) events.push(parsed);
      boundary = this.buffer.indexOf("\n\n");
    }
    return events;
  }

  finish(): ParsedSseEvent[] {
    const trailing = this.buffer.trim();
    this.buffer = "";
    const parsed = trailing ? parseBlock(trailing) : null;
    return parsed ? [parsed] : [];
  }
}

function parseBlock(block: string): ParsedSseEvent | null {
  const data: string[] = [];
  let event: string | undefined;
  let id: string | undefined;
  for (const line of block.split("\n")) {
    if (!line || line.startsWith(":")) continue;
    const separator = line.indexOf(":");
    const field = separator >= 0 ? line.slice(0, separator) : line;
    let value = separator >= 0 ? line.slice(separator + 1) : "";
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "event") event = value;
    if (field === "id") id = value;
    if (field === "data") data.push(value);
  }
  return data.length ? { event, id, data: data.join("\n") } : null;
}

const eventTypes = new Set<ResponseEvent["type"]>([
  "response.started",
  "response.delta",
  "response.completed",
  "response.failed",
  "response.cancelled",
]);

export function decodeResponseEvent(event: ParsedSseEvent): ResponseEvent {
  const value: unknown = JSON.parse(event.data);
  if (!value || typeof value !== "object")
    throw new Error("Invalid SSE event payload.");
  const record = value as Record<string, unknown>;
  if (
    typeof record.type !== "string" ||
    !eventTypes.has(record.type as ResponseEvent["type"]) ||
    typeof record.responseId !== "string" ||
    typeof record.sequence !== "number" ||
    typeof record.occurredAt !== "string"
  ) {
    throw new Error("Invalid SSE response event.");
  }
  if (record.type === "response.delta" && typeof record.delta !== "string") {
    throw new Error("Invalid response delta.");
  }
  if (
    record.type === "response.completed" &&
    typeof record.content !== "string"
  ) {
    throw new Error("Invalid completed response.");
  }
  if (
    record.type === "response.failed" &&
    record.failureCode !== "generation_failed"
  ) {
    throw new Error("Invalid response failure.");
  }
  return record as ResponseEvent;
}
