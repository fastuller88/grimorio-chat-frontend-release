import { createSubmissionIds, reuseSubmission } from "./idempotency";

describe("submission idempotency", () => {
  it("creates distinct message and response identifiers", () => {
    const values = ["message-id", "response-id"];
    const ids = createSubmissionIds(() => values.shift()!);
    expect(ids).toEqual({
      clientMessageId: "web-message-message-id",
      clientResponseId: "web-response-response-id",
    });
  });

  it("reuses identifiers for a retry of the same operation", () => {
    const original = {
      content: "hola",
      clientMessageId: "m",
      clientResponseId: "r",
    };
    expect(
      reuseSubmission(original, "hola", () => ({
        clientMessageId: "new",
        clientResponseId: "new",
      })),
    ).toBe(original);
  });

  it("creates a new operation when the content changes", () => {
    expect(
      reuseSubmission(
        { content: "hola", clientMessageId: "m", clientResponseId: "r" },
        "otro",
        () => ({ clientMessageId: "m2", clientResponseId: "r2" }),
      ),
    ).toEqual({
      content: "otro",
      clientMessageId: "m2",
      clientResponseId: "r2",
    });
  });
});
