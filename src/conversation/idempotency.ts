export interface SubmissionIds {
  clientMessageId: string;
  clientResponseId: string;
}

export interface PendingSubmission extends SubmissionIds {
  content: string;
}

export function createSubmissionIds(
  randomUuid: () => string = () => crypto.randomUUID(),
): SubmissionIds {
  return {
    clientMessageId: `web-message-${randomUuid()}`,
    clientResponseId: `web-response-${randomUuid()}`,
  };
}

export function reuseSubmission(
  current: PendingSubmission | null,
  content: string,
  createIds: () => SubmissionIds = createSubmissionIds,
): PendingSubmission {
  if (current?.content === content) return current;
  return { content, ...createIds() };
}
