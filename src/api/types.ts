import type { components } from "./schema";

export type Conversation = components["schemas"]["ConversationResponseDto"];
export type TimelineItem = Omit<
  components["schemas"]["TimelineItemResponseDto"],
  "imageAttachment"
> & { imageAttachment?: ImageAttachment | null };
export type TimelinePage = Omit<
  components["schemas"]["TimelinePageResponseDto"],
  "items"
> & { items: TimelineItem[] };
export type TimelineContext = Omit<
  components["schemas"]["TimelineContextResponseDto"],
  "items"
> & { items: TimelineItem[] };
export type AssistantResponse = components["schemas"]["AssistantResponseDto"];
export type SavedResponse = components["schemas"]["SavedResponseItemDto"];
export type SavedResponsePage = components["schemas"]["SavedResponsePageDto"];
export type SavedResponseState = components["schemas"]["SavedResponseStateDto"];
export type BootstrapResponse = Omit<
  components["schemas"]["BootstrapResponseDto"],
  "timeline"
> & { timeline: TimelinePage };
export type UserMessage = Omit<
  components["schemas"]["UserMessageResponseDto"],
  "imageAttachment"
> & { imageAttachment?: ImageAttachment | null };
export interface ImageAttachment {
  id: string;
  conversationId: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp";
  byteLength: number;
  createdAt: string;
}

export interface TemporaryMediaText {
  text: string;
}

export type ResponseEvent =
  | {
      type: "response.started";
      responseId: string;
      sequence: number;
      occurredAt: string;
    }
  | {
      type: "response.delta";
      responseId: string;
      sequence: number;
      occurredAt: string;
      delta: string;
    }
  | {
      type: "response.completed";
      responseId: string;
      sequence: number;
      occurredAt: string;
      content: string;
    }
  | {
      type: "response.failed";
      responseId: string;
      sequence: number;
      occurredAt: string;
      failureCode: "generation_failed";
    }
  | {
      type: "response.cancelled";
      responseId: string;
      sequence: number;
      occurredAt: string;
    };

export const terminalResponseStatuses = new Set<AssistantResponse["status"]>([
  "completed",
  "failed",
  "cancelled",
]);

export const connectedCapabilities = {
  text: true,
  photographs: true,
  audio: true,
  saved: true,
} as const;
