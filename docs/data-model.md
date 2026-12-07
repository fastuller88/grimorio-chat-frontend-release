# Persistence model

MongoDB stores documents with explicit application references and owner filters. The diagram is a
conceptual view of the public chat domain, not a relational database schema or an exhaustive list
of physical indexes and internal context collections.

```mermaid
erDiagram
  OWNER ||--o{ CONVERSATION : owns
  CONVERSATION ||--o{ USER_MESSAGE : contains
  CONVERSATION ||--o{ ASSISTANT_RESPONSE : contains
  USER_MESSAGE ||--o{ ASSISTANT_RESPONSE : source
  CONVERSATION ||--o{ IMAGE_ATTACHMENT : owns
  OWNER ||--o{ SAVED_RESPONSE : saves
  ASSISTANT_RESPONSE ||--o{ SAVED_RESPONSE : referenced_by
  CONVERSATION {
    string id
    string ownerId
  }
  USER_MESSAGE {
    string id
    string conversationId
    string clientMessageId
  }
  ASSISTANT_RESPONSE {
    string id
    string conversationId
    string clientResponseId
    string status
  }
  IMAGE_ATTACHMENT {
    string id
    string conversationId
    string ownerId
  }
  SAVED_RESPONSE {
    string ownerId
    string conversationId
    string responseId
    date savedAt
  }
```

Opaque IDs identify resources; possession of an ID never authorizes access. Reads and mutations
include the authenticated owner and verify parent relationships. Saved responses reference existing
responses rather than maintaining a second copy of generated text.

Stable client identifiers support retry semantics. Database constraints and application validation
must agree on uniqueness and conflicting reuse. Response state and completion metadata survive a
stream disconnect. Private context and internal delivery records are separate implementation concerns;
this diagram does not expose the assistant's behavioral model.
