import type { AssistantResponse, TimelineItem } from "../api/types";

export interface LatestResponseState {
  responseId: string | null;
  sequence: number;
  terminal: boolean;
}

export function shouldAcceptResponseState(
  latest: LatestResponseState,
  response: Pick<AssistantResponse, "id" | "sequence">,
  incomingTerminal: boolean,
): boolean {
  if (latest.responseId !== response.id) return true;
  return (
    response.sequence > latest.sequence ||
    (response.sequence === latest.sequence &&
      (!latest.terminal || incomingTerminal))
  );
}

export function isNearConversationEnd(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  threshold = 120,
): boolean {
  return scrollHeight - scrollTop - clientHeight <= threshold;
}

export function toChronological(
  itemsNewestFirst: TimelineItem[],
): TimelineItem[] {
  return [...itemsNewestFirst].reverse();
}

export function mergeCanonicalTimeline(
  currentChronological: TimelineItem[],
  incomingNewestFirst: TimelineItem[],
): TimelineItem[] {
  const items = new Map(currentChronological.map((item) => [item.id, item]));
  for (const item of incomingNewestFirst) items.set(item.id, item);
  return [...items.values()].sort((left, right) => {
    const byDate = left.createdAt.localeCompare(right.createdAt);
    return byDate === 0 ? left.id.localeCompare(right.id) : byDate;
  });
}

export function mergeOlderTimeline(
  currentChronological: TimelineItem[],
  olderNewestFirst: TimelineItem[],
): TimelineItem[] {
  const seen = new Set(currentChronological.map(({ id }) => id));
  const older = toChronological(olderNewestFirst).filter(
    ({ id }) => !seen.has(id),
  );
  return [...older, ...currentChronological];
}

export function mergeChronologicalBefore(
  current: TimelineItem[],
  older: TimelineItem[],
): TimelineItem[] {
  const seen = new Set(current.map(({ id }) => id));
  return [...older.filter(({ id }) => !seen.has(id)), ...current];
}

export function mergeChronologicalAfter(
  current: TimelineItem[],
  newer: TimelineItem[],
): TimelineItem[] {
  const seen = new Set(current.map(({ id }) => id));
  return [...current, ...newer.filter(({ id }) => !seen.has(id))];
}

export function upsertTimelineItem(
  current: TimelineItem[],
  item: TimelineItem,
): TimelineItem[] {
  const index = current.findIndex(({ id }) => id === item.id);
  if (index < 0) return [...current, item];
  return current.map((existing, position) =>
    position === index ? item : existing,
  );
}
