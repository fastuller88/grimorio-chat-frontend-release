# Security and privacy boundaries

Session verification establishes an owner identity server-side. Every personal resource operation
checks ownership; absent and foreign resources must not become an enumeration oracle. Browser
controls and opaque identifiers are not authorization mechanisms.

Keep provider credentials and identity-provider secrets in server configuration. Browser bundles
contain only intended public client configuration. Restrict allowed browser origins explicitly;
authentication still applies to allowed origins.

Logs should contain request identifiers, stable error codes, counts, durations and state changes.
Do not log message bodies, authorization headers, cookies, attachments, memories, private instructions
or full model request payloads. Regression captures are private evidence, not application telemetry.

Private image access requires the same ownership boundary as conversation access. Temporary media
processing has a distinct lifetime from persisted conversation attachments. Production retention,
account-wide erasure and deployment controls must be assessed independently; this documentation
makes no general certification that every operational privacy requirement is already complete.

The definition package and its compiled declarations remain private. Startup asset verification
checks a trusted manifest pin and its files; it assumes the package stays immutable after validation.
A hash proves equality to a trusted reference, not the identity of its publisher.

Before any future publication, inspect Git history, test material, build outputs, container layers,
lockfiles and caches in addition to the current source tree. A neutral README alone is insufficient.
