export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly requestId: string | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ErrorEnvelope {
  error?: { code?: unknown; message?: unknown; requestId?: unknown };
}

export async function toApiError(response: Response): Promise<ApiError> {
  let body: ErrorEnvelope = {};
  try {
    body = (await response.json()) as ErrorEnvelope;
  } catch {
    // The stable status remains useful when an intermediary returned no JSON.
  }
  const code =
    typeof body.error?.code === "string" ? body.error.code : "request_failed";
  const message =
    typeof body.error?.message === "string"
      ? body.error.message
      : "No se pudo completar la solicitud.";
  const envelopeRequestId =
    typeof body.error?.requestId === "string" ? body.error.requestId : null;
  const requestId = response.headers.get("X-Request-Id") ?? envelopeRequestId;
  return new ApiError(response.status, code, message, requestId);
}
