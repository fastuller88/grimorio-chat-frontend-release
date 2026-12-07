# MCP-assisted development and delivery

## MCP in the engineering workflow

Model Context Protocol (MCP) integrations support development and inspection. They are separate
from the assistant's inference path: the shipped application does not invoke development MCP
servers to construct a reply or load its private identity.

| Integration                    | Evidence and role                                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| GitHub tools                   | Used during this review to inspect repositories, prepare changes and manage private draft PRs.                                            |
| Browser/computer-use tools     | Used to inspect the local interface, follow authentication and observe the owner-led conversation test.                                   |
| OpenAI documentation connector | Configured in the development environment for documentation lookup; configuration alone is not evidence of a project-specific invocation. |
| Render connector               | Configured in the development environment; this does not establish a currently deployed service or an automated production release.       |

Connector credentials, local MCP configuration, private tool output and access tokens are not
shipped with the application. Repository instructions and task-specific review practices guide
how tools are used; a tool connection is not a substitute for evidence or approval.

## The original GitHub Actions pipeline

The inspected backend workspace contains three workflow definitions: `ci.yml`,
`manual-approval.yml` and `post-merge.yml` under `.github/workflows/`. They describe staged quality
checks for PRs targeting `develop` and `master`:

```mermaid
flowchart TD
  PR[Pull request] --> Fast[Commit and branch policy · format · lint · types · unit tests]
  PR --> Status{Ready for review?}
  Status -->|Yes| Full[Policy · MongoDB integration · API contract · end-to-end tests]
  Status -->|Yes| Artifacts[OpenAPI generation and Bruno acceptance reports]
  Fast --> Gate[Aggregate validation gate]
  Full --> Gate
  Artifacts --> Gate
  Status -->|Yes| Approval[Maintainer checklist tied to PR head]
  Gate --> Review[Maintainer review]
  Approval --> Review
  Review -->|Authorized merge| Merge[develop or master]
  Merge --> Smoke[Post-merge typecheck and build]
```

Draft PRs receive faster feedback; the extended jobs and approval checklist are gated on review
readiness. The final job requires the validation dependencies to succeed. Runs use frozen pnpm
dependencies and a pinned Node version, read-only repository permissions and concurrency
cancellation. OpenAPI and Bruno reports are uploaded as review artifacts.

**This is CI and post-merge verification, not an observed production deployment workflow.**
The inspected jobs contain no image publication, service rollout or production promotion step.
Their presence documents the original engineering setup, not a claim that every historical run
passed. The release repositories do not currently include these workflow files: private research
and preservation checks need a deliberate split before the workflow can be transferred.

## Deployment boundaries

The frontend Dockerfile builds the Vite application with Node and pnpm, then serves static output
through Nginx. The Nginx configuration supplies SPA fallback, long-lived caching for versioned
assets and revalidated application navigation. The container listens on port 8080.

`VITE_API_BASE_URL` and `VITE_CLERK_PUBLISHABLE_KEY` are supplied at build time and become client
configuration. The Clerk publishable key is intended for the browser. No server secret, model key
or private core belongs in these variables or the generated bundle. Changing these settings
requires rebuilding the static application.

```mermaid
flowchart LR
  Source[Reviewed React source] --> Build[Vite build]
  Config[Public API origin and Clerk publishable key] --> Build
  Build --> Nginx[Nginx static application image]
  Nginx --> Browser[Browser]
  Browser --> Clerk[Clerk session]
  Browser -->|Bearer REST and SSE| API[Configured backend with private core]
```

No frontend-specific GitHub Actions workflow was found in the inspected frontend workspace.
The backend workflow above is ecosystem engineering context, not a claim that it runs this
client's checks. Frontend validation is available through `pnpm validate`, including Playwright
browser tests and a production build.

Historical frontend notes refer to Koyeb; a live remote revision was not verified. The diagram
shows the container delivery boundary, not an observed automated production rollout. The owner
accepted the local authenticated conversation with the separated backend and injected private core.
