import { ApiError, toApiError } from "./api-error";
import type {
  AssistantResponse,
  BootstrapResponse,
  ResponseEvent,
  TimelinePage,
  TimelineContext,
  UserMessage,
  ImageAttachment,
  SavedResponsePage,
  SavedResponseState,
  TemporaryMediaText,
} from "./types";
import { decodeResponseEvent, SseParser } from "../streaming/sse-parser";

export type TokenProvider = () => Promise<string | null>;

export class GrimorioApi {
  constructor(
    private readonly baseUrl: string,
    private readonly getToken: TokenProvider,
  ) {}

  bootstrap(signal?: AbortSignal): Promise<BootstrapResponse> {
    return this.json("/v1/bootstrap", { method: "PUT", signal });
  }

  timeline(
    conversationId: string,
    after: string,
    signal?: AbortSignal,
  ): Promise<TimelinePage> {
    const query = new URLSearchParams({ after });
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/timeline?${query.toString()}`,
      { signal },
    );
  }

  timelineContext(
    conversationId: string,
    responseId: string,
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<TimelineContext> {
    const query = new URLSearchParams({ responseId });
    if (cursor) query.set("cursor", cursor);
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/timeline/context?${query.toString()}`,
      { signal },
    );
  }

  appendMessage(
    conversationId: string,
    input: {
      clientMessageId: string;
      content?: string;
      imageAttachmentId?: string;
    },
    signal?: AbortSignal,
  ): Promise<UserMessage> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: "POST",
        body: JSON.stringify(input),
        signal,
      },
    );
  }

  uploadImage(
    conversationId: string,
    input: { clientAttachmentId: string; image: File },
    signal?: AbortSignal,
  ): Promise<ImageAttachment> {
    const form = new FormData();
    form.set("clientAttachmentId", input.clientAttachmentId);
    form.set("image", input.image);
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/image-attachments`,
      { method: "POST", body: form, signal },
    );
  }

  async imageContent(
    conversationId: string,
    attachmentId: string,
    signal?: AbortSignal,
  ): Promise<Blob> {
    const response = await this.authorizedFetch(
      `/v1/conversations/${encodeURIComponent(conversationId)}/image-attachments/${encodeURIComponent(attachmentId)}/content`,
      { signal },
    );
    if (!response.ok) throw await toApiError(response);
    return response.blob();
  }

  transcribeAudio(
    input: { audio: Blob; clientTranscriptionId: string; language?: string },
    signal?: AbortSignal,
  ): Promise<TemporaryMediaText> {
    const form = new FormData();
    form.set("audio", input.audio, "recording.webm");
    form.set("clientTranscriptionId", input.clientTranscriptionId);
    if (input.language) form.set("language", input.language);
    return this.json("/v1/audio-transcriptions", {
      method: "POST",
      body: form,
      signal,
    });
  }

  createResponse(
    conversationId: string,
    input: { clientResponseId: string; sourceMessageId: string },
    signal?: AbortSignal,
  ): Promise<AssistantResponse> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses`,
      {
        method: "POST",
        body: JSON.stringify(input),
        signal,
      },
    );
  }

  getResponse(
    conversationId: string,
    responseId: string,
    signal?: AbortSignal,
  ): Promise<AssistantResponse> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses/${encodeURIComponent(responseId)}`,
      { signal },
    );
  }

  savedResponses(
    after?: string,
    signal?: AbortSignal,
  ): Promise<SavedResponsePage> {
    const query = new URLSearchParams();
    if (after) query.set("after", after);
    const suffix = query.size ? `?${query.toString()}` : "";
    return this.json(`/v1/saved-responses${suffix}`, { signal });
  }

  saveResponse(
    conversationId: string,
    responseId: string,
    signal?: AbortSignal,
  ): Promise<SavedResponseState> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses/${encodeURIComponent(responseId)}/saved`,
      { method: "PUT", signal },
    );
  }

  unsaveResponse(
    conversationId: string,
    responseId: string,
    signal?: AbortSignal,
  ): Promise<SavedResponseState> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses/${encodeURIComponent(responseId)}/saved`,
      { method: "DELETE", signal },
    );
  }

  cancelResponse(
    conversationId: string,
    responseId: string,
    signal?: AbortSignal,
  ): Promise<AssistantResponse> {
    return this.json(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses/${encodeURIComponent(responseId)}/cancel`,
      { method: "POST", signal },
    );
  }

  async streamResponse(
    conversationId: string,
    responseId: string,
    onEvent: (event: ResponseEvent) => void,
    signal?: AbortSignal,
  ): Promise<void> {
    const response = await this.authorizedFetch(
      `/v1/conversations/${encodeURIComponent(conversationId)}/responses/${encodeURIComponent(responseId)}/events`,
      { headers: { Accept: "text/event-stream" }, signal },
    );
    if (!response.ok) throw await toApiError(response);
    if (!response.body)
      throw new ApiError(
        0,
        "stream_unavailable",
        "El stream no está disponible.",
      );

    const parser = new SseParser();
    const decoder = new TextDecoder();
    const reader = response.body.getReader();
    let lastSequence = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        for (const parsed of parser.push(
          decoder.decode(value, { stream: true }),
        )) {
          const event = decodeResponseEvent(parsed);
          if (event.sequence <= lastSequence) continue;
          lastSequence = event.sequence;
          onEvent(event);
        }
      }
      for (const parsed of parser.push(decoder.decode())) {
        const event = decodeResponseEvent(parsed);
        if (event.sequence > lastSequence) onEvent(event);
      }
      for (const parsed of parser.finish()) {
        const event = decodeResponseEvent(parsed);
        if (event.sequence > lastSequence) onEvent(event);
      }
    } finally {
      reader.releaseLock();
    }
  }

  private async json<T>(path: string, init: RequestInit): Promise<T> {
    const headers = new Headers(init.headers);
    if (!(init.body instanceof FormData))
      headers.set("Content-Type", "application/json");
    const response = await this.authorizedFetch(path, {
      ...init,
      headers,
    });
    if (!response.ok) throw await toApiError(response);
    return (await response.json()) as T;
  }

  private async authorizedFetch(
    path: string,
    init: RequestInit,
  ): Promise<Response> {
    const token = await this.getToken();
    if (!token)
      throw new ApiError(
        401,
        "authentication_required",
        "La sesión ya no está disponible.",
      );
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${this.baseUrl}${path}`, {
      ...init,
      cache: init.cache ?? "no-store",
      headers,
    });
  }
}
