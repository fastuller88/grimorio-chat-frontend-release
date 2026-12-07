# Message and response flow

Message creation and response creation are separate operations. This permits explicit retry
identifiers and a durable response resource tied to the source user message.

```mermaid
sequenceDiagram
  actor User
  participant Web
  participant API
  participant Store as Owned persistence
  participant Definition as Private definition
  participant Model as Model adapter
  User->>Web: Submit text
  Web->>API: POST message + stable clientMessageId
  API->>Store: Validate owner and persist idempotently
  Store-->>API: Durable message
  Web->>API: POST response + source message + stable clientResponseId
  API->>Store: Create pending response
  Web->>API: Authenticated GET events
  API->>Store: Claim response execution
  API->>Definition: Prepare existing authorized inputs
  Definition-->>API: Prepared request
  API->>Model: Execute provider request
  Model-->>API: Streamed events
  API-->>Web: Provider-independent SSE events
  API->>Store: Persist terminal response state
  Web->>API: Reconcile durable state when necessary
```

The diagram abstracts internal preparation and auxiliary calls; it does not imply that every
configuration performs exactly one model call. Definition-specific composition is intentionally
outside this documentation.

Retries reuse client identifiers. Conflicting reuse and concurrent active execution are validated
by the backend. Cancellation is a durable operation, not merely closing a browser connection.
Private post-completion effects remain governed by existing ownership and idempotency rules.
