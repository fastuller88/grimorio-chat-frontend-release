import type { TimelineItem } from "../api/types";
import {
  isNearConversationEnd,
  mergeCanonicalTimeline,
  mergeChronologicalAfter,
  mergeChronologicalBefore,
  mergeOlderTimeline,
  shouldAcceptResponseState,
  toChronological,
  upsertTimelineItem,
} from "./timeline";

const item = (id: string): TimelineItem => ({
  id,
  conversationId: "conversation",
  role: "user",
  content: id,
  status: "completed",
  saved: false,
  createdAt: `2026-08-04T00:00:0${id}.000Z`,
});

describe("timeline helpers", () => {
  it("follows growth only while the reader remains near the end", () => {
    expect(isNearConversationEnd(680, 400, 1160)).toBe(true);
    expect(isNearConversationEnd(300, 400, 1160)).toBe(false);
  });
  it("keeps visible items when a canonical refresh arrives late", () => {
    expect(
      mergeCanonicalTimeline(
        [item("1"), item("3")],
        [item("2"), item("1")],
      ).map(({ id }) => id),
    ).toEqual(["1", "2", "3"]);
  });

  it("turns newest-first backend pages into conversational order", () => {
    expect(toChronological([item("3"), item("2")]).map(({ id }) => id)).toEqual(
      ["2", "3"],
    );
  });

  it("prepends older pages and deduplicates stable identifiers", () => {
    expect(
      mergeOlderTimeline([item("2"), item("3")], [item("2"), item("1")]).map(
        ({ id }) => id,
      ),
    ).toEqual(["1", "2", "3"]);
  });

  it("extends chronological context in both directions", () => {
    expect(
      mergeChronologicalBefore(
        [item("2"), item("3")],
        [item("1"), item("2")],
      ).map(({ id }) => id),
    ).toEqual(["1", "2", "3"]);
    expect(
      mergeChronologicalAfter(
        [item("2"), item("3")],
        [item("3"), item("4")],
      ).map(({ id }) => id),
    ).toEqual(["2", "3", "4"]);
  });

  it("reconciles a durable item without adding a duplicate", () => {
    expect(
      upsertTimelineItem([item("1")], { ...item("1"), content: "durable" }),
    ).toEqual([expect.objectContaining({ id: "1", content: "durable" })]);
  });

  it("accepts a lower sequence when it belongs to a new response", () => {
    expect(
      shouldAcceptResponseState(
        { responseId: "previous", sequence: 101, terminal: true },
        { id: "current", sequence: 80 },
        true,
      ),
    ).toBe(true);
  });

  it("rejects a stale update from the same response", () => {
    expect(
      shouldAcceptResponseState(
        { responseId: "current", sequence: 80, terminal: true },
        { id: "current", sequence: 79 },
        false,
      ),
    ).toBe(false);
  });
});
