import { toApiError } from "./api-error";

describe("API errors", () => {
  it("preserves stable public error codes", async () => {
    const error = await toApiError(
      new Response(
        JSON.stringify({
          error: { code: "response_already_active", message: "Active." },
        }),
        {
          status: 409,
          headers: { "X-Request-Id": "request-public-123" },
        },
      ),
    );
    expect(error).toMatchObject({
      status: 409,
      code: "response_already_active",
      message: "Active.",
      requestId: "request-public-123",
    });
  });

  it("does not require an intermediary error body", async () => {
    await expect(
      toApiError(new Response("", { status: 503 })),
    ).resolves.toMatchObject({
      status: 503,
      code: "request_failed",
    });
  });
});
