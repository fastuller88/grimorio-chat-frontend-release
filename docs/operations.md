# Operations and deployment

The inspected backend has a multi-stage Docker build and a non-root runtime. Development Compose
provides MongoDB with a persistent volume and health check. These are existing mechanisms; they
are not evidence that a public deployment pipeline is ready after private-package extraction.

The current Docker recipe still assumes bundled resources and the review checkout uses a local
private dependency. A future deployment must explicitly provision that dependency and define a
read-only asset mount before those recipes can be considered compatible with the separated build.
Do not treat the existing image as a sanitized public artifact.

## Configuration responsibilities

| Configuration                       | Purpose                                      |
| ----------------------------------- | -------------------------------------------- |
| Database connection                 | Server-owned MongoDB access                  |
| Identity-provider secret            | Server-side session verification             |
| Model-provider credential           | Server-side inference transport              |
| Allowed browser origins             | Explicit CORS boundary                       |
| Private package pin                 | Approved code artifact version and integrity |
| Private asset root and manifest pin | Verified read-only reference assets          |

Exact authorized package identifiers and behavior settings belong in private operational records.
Examples in public documentation must not be copied from live credentials or private profiles.

Provision required database indexes before admitting production traffic when automatic index
creation is disabled. Preserve the existing unique and ownership-related constraints. Readiness
checks dependency availability; liveness is not an authorization or end-to-end behavior test.

Authorized development checkouts should use frozen dependencies and isolated databases. No startup
command in this documentation should be interpreted as bypassing the required private artifacts.
