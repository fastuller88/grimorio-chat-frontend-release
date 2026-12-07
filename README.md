# Conversational web client

A mobile-first React application built with strict TypeScript, Vite, React Router and Clerk.
The client handles presentation and network recovery; the backend owns authorization, response
state and inference behavior.

## User flow

A signed-in user bootstraps the canonical conversation, reads recent timeline items and submits
messages. Stable client-generated identifiers make retries safe. The client renders authenticated
SSE deltas and reconciles terminal state with the durable response resource.

Older history is loaded above the visible timeline while preserving scroll position. After a page
reload, an active response keeps the composer blocked until durable reconciliation or cancellation.
A stale response read cannot replace an already observed terminal state.

## Supporting features

Private images are uploaded as multipart content and attached to a conversation message. Image
content is fetched with authentication. Audio is transcribed through a temporary endpoint and
becomes editable text before submission; the original audio is not a conversation attachment.
Saved responses are references to existing completed responses. Theme preference is local UI state.

## Client configuration

`VITE_API_BASE_URL` selects the backend origin. `VITE_CLERK_PUBLISHABLE_KEY` contains the identity
provider's publishable client key. The client must never receive the server secret key, model
provider credential, private definition assets or internal request captures.

Clerk manages sign-in, invitation acceptance and sessions. Development/test identity helpers are
restricted to the test build. Production and local browser origins must be configured explicitly
on the backend and identity provider.

The frontend uses authenticated `fetch` streaming, not an unauthenticated EventSource connection.
See [recovery](docs/stream-recovery.md) and [message sequence](docs/message-flow.md).

## Private distribution review

This repository starts from a new independent history and contains neutral presentation assets.
Historical screenshots, research, credentials and prototype extraction tooling are excluded.
The client does not contain the injected assistant definition or knowledge package.

Compilation, lint, 32 unit tests and 16 isolated browser tests have passed. Browser tests use
synthetic API responses; they do not certify the fully configured live backend/authentication flow.
The focus-cleanup warning was resolved by capturing the thumbnail element for effect cleanup.

This repository remains private for review. Semantic privacy, final credential/history scanning
and integrated operational acceptance remain release gates. Do not import original private Git
commits or publish/merge without approval.
