# Assistant definition boundary

The chat infrastructure supplies identity-neutral services. A trusted private definition supplies
behavior-specific preparation and reference assets. The frontend never downloads that definition,
selects arbitrary instructions or provides executable plugins.

| Runtime responsibilities                                 | Definition responsibilities                |
| -------------------------------------------------------- | ------------------------------------------ |
| Authentication and owner authorization                   | Definition-specific instruction content    |
| Persistence, idempotency and resource lifecycle          | Context composition and selection policies |
| Network clients and credential configuration             | Versioned behavior implementations         |
| HTTP/SSE envelopes and provider execution infrastructure | Private reference assets                   |

The inspected transition uses a pinned private code artifact and a separately verified local asset
package. The existing internal facade and compatibility exports preserve original contracts.
This is not a sandbox: the code package is trusted server code reviewed before installation.

Private artifact versions are independent from behavior versions. Updates require controlled
provisioning, integrity verification and request-preservation tests. Definition metadata must not
be added to provider requests merely because packaging changes.

Documentation describes contracts and trust boundaries. It must not expose instruction text,
source-specific document order, behavioral hypotheses, evaluation conversations, rejected variants,
or details that reconstruct a private identity. Research is archived separately and never becomes
runtime content just because it is stored near a package.

The current private checkout still has transition dependencies and historical material. This draft
does not assert that a public distribution can build independently or that historical content has
been sanitized.
