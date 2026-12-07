# System architecture

The inspected backend is a modular monolith, not a set of independently deployed business services.
The web client is a separate application. Authentication and model execution depend on external
providers, while application data is persisted in MongoDB.

```mermaid
flowchart LR
  U[User] --> W[Web client]
  W --> I[Identity provider]
  W -->|Bearer REST and SSE| API[API and ownership boundary]
  API --> C[Conversation application services]
  C --> DB[(MongoDB)]
  C --> O[Inference orchestration]
  O --> D[Private definition contracts]
  D --> A[Verified private assets]
  O --> P[Model provider adapter]
  P --> M[External model provider]
  API --> T[Temporary media services]
  T --> P
```

The diagram shows responsibility boundaries rather than a new service topology. Auxiliary private
behavior can receive an existing provider client through a port; client construction, credentials
and persistence stay in runtime composition.

## Component responsibilities

| Area                     | Owns                                                                        |
| ------------------------ | --------------------------------------------------------------------------- |
| Identity                 | Verification of credentials and authenticated owner context                 |
| Conversations            | Timeline, messages, durable responses, saved references and image ownership |
| Inference                | Provider ports, execution selection and provider output conversion          |
| Orchestration            | Composition of authorized inputs and coordination of response lifecycle     |
| Temporary media          | Bounded transcription and interpretation requests                           |
| Internal context storage | Owner-scoped state and versioned shared reference data                      |
| Health                   | Liveness and dependency readiness                                           |

Authentication is never delegated to the definition package. Infrastructure adapters implement
application ports; controllers do not implement business policy. Provider-native objects and
MongoDB persistence documents do not become public API contracts.

The code extraction is a transitional boundary: compatibility imports still connect existing
modules to the private artifact. A fully neutral public SDK and independent public build are
remaining integration work, not capabilities claimed by this draft.
