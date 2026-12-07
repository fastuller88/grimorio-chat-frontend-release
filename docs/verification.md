# Verification strategy

The application separates unit, database integration, HTTP contract and end-to-end checks. Integration
uses disposable MongoDB instances; normal test execution replaces external identity and model calls
with controlled doubles. Provider credentials and production data are unnecessary for these tests.

Verify ownership rejection, stable retry identifiers, conflicting reuse, response cancellation,
stream interruption, durable recovery and persisted completion. Contract tests compare the exposed
HTTP surface against the reviewed OpenAPI description.

Definition preservation adds private checks at the provider SDK boundary: compare complete request
bodies, message order, exact text, parameters, auxiliary calls and resulting effects against frozen
references. Do not regenerate references to accept extraction differences. Generative responses from
independent live calls are not promised identical by this method.

Private evaluations may read original documents and conversation fixtures. Those dependencies are supplied from the private archive through local ignored mounts, preserving
the existing paths and exact input bytes. The mounts must not enter Git or build artifacts.
The neutral documentation set intentionally does not contain those corpora or raw captures.

This documentation-only change is verified by source-tree fingerprints, archive byte equality,
local-link checks and a privacy review of the authored text. Unit and affected evaluator checks are run for the integration; this does not claim completion
of the full PR readiness gate. Full required validation remains necessary
before integrating or publishing a new runtime revision.
