# HTTP surface

The operations below are derived from the inspected backend OpenAPI paths. This table is an
informational index, not a replacement for the complete request/response schemas.

| Method | Path                                                                          | Purpose                                           |
| ------ | ----------------------------------------------------------------------------- | ------------------------------------------------- |
| GET    | `/health`                                                                     | Liveness.                                         |
| GET    | `/ready`                                                                      | Dependency readiness.                             |
| GET    | `/v1/conversations/{conversationId}/timeline/context`                         | Read timeline context around an anchor.           |
| POST   | `/v1/conversations`                                                           | Access an owned chat resource.                    |
| GET    | `/v1/conversations`                                                           | Access an owned chat resource.                    |
| GET    | `/v1/conversations/{conversationId}/timeline`                                 | Read cursor-based conversation history.           |
| GET    | `/v1/conversations/{conversationId}`                                          | Access an owned chat resource.                    |
| POST   | `/v1/conversations/{conversationId}/messages`                                 | Submit or list user messages.                     |
| GET    | `/v1/conversations/{conversationId}/messages`                                 | Submit or list user messages.                     |
| PUT    | `/v1/bootstrap`                                                               | Initialize or recover the canonical conversation. |
| POST   | `/v1/conversations/{conversationId}/image-attachments`                        | Upload a private image attachment.                |
| GET    | `/v1/conversations/{conversationId}/image-attachments/{attachmentId}/content` | Read private attachment content.                  |
| GET    | `/v1/saved-responses`                                                         | List saved response references.                   |
| POST   | `/v1/conversations/{conversationId}/responses`                                | Create or read durable assistant responses.       |
| PUT    | `/v1/conversations/{conversationId}/responses/{responseId}/saved`             | Save or remove a completed-response reference.    |
| DELETE | `/v1/conversations/{conversationId}/responses/{responseId}/saved`             | Save or remove a completed-response reference.    |
| GET    | `/v1/conversations/{conversationId}/responses/{responseId}`                   | Access an owned chat resource.                    |
| POST   | `/v1/conversations/{conversationId}/responses/{responseId}/cancel`            | Request durable cancellation.                     |
| GET    | `/v1/conversations/{conversationId}/responses/{responseId}/events`            | Receive authenticated response events.            |
| POST   | `/v1/audio-transcriptions`                                                    | Transcribe temporary audio.                       |
| POST   | `/v1/image-interpretations`                                                   | Interpret a temporary image.                      |

Business requests use the authenticated owner context. Resource IDs are opaque and do not grant
access by themselves. Readiness and liveness are technical endpoints; verify infrastructure access
controls separately from business authorization.

Messages and responses have distinct idempotency identifiers. The response request points to an
existing owned source message. Cursor navigation and timeline context avoid fetching an unbounded
history. The server defines stable JSON error envelopes and provider-independent streaming events.

Multipart media routes are separate from JSON chat messages. Image attachment content requires
authenticated access. Temporary audio becomes text; it is not persisted as an audio conversation
attachment. Internal reference selection and definition parameters are not client configuration.

The original OpenAPI file is not duplicated here: its examples, descriptions and generated client
artifacts require a separate publication review. No paths or payload contracts were changed by
writing this index.
