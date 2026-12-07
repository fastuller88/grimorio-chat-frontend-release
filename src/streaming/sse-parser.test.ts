import { decodeResponseEvent, SseParser } from "./sse-parser";

describe("SseParser", () => {
  it("parses fragmented events, multiline data, comments, and multiple events", () => {
    const parser = new SseParser();
    expect(
      parser.push(
        'event: response.started\nid: r:1\ndata: {"type":"response.started",',
      ),
    ).toEqual([]);
    const events = parser.push(
      '"responseId":"r","sequence":1,\ndata: "occurredAt":"2026-08-04T00:00:00.000Z"}\n\n' +
        ': keepalive\nevent: response.delta\ndata: {"type":"response.delta","responseId":"r","sequence":2,"occurredAt":"2026-08-04T00:00:01.000Z","delta":"hola"}\n\n',
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({ event: "response.started", id: "r:1" });
    expect(events[0]?.data).toContain("\n");
    expect(decodeResponseEvent(events[1])).toMatchObject({
      type: "response.delta",
      delta: "hola",
    });
  });

  it("flushes a terminal event without a final blank line", () => {
    const parser = new SseParser();
    parser.push(
      'data: {"type":"response.cancelled","responseId":"r","sequence":3,"occurredAt":"2026-08-04T00:00:00.000Z"}',
    );
    expect(decodeResponseEvent(parser.finish()[0])).toMatchObject({
      type: "response.cancelled",
    });
  });

  it("rejects unknown backend event names", () => {
    expect(() =>
      decodeResponseEvent({
        data: '{"type":"provider.token","responseId":"r","sequence":1,"occurredAt":"now"}',
      }),
    ).toThrow("Invalid SSE response event");
  });
});
