# Grimorio · Assistant Experience

**A continuous workspace for interacting with a configurable AI assistant.**

Grimorio explores an assistant experience that can retain context and support continuity across
interactions. The interface gives that experience a durable timeline, responsive streaming,
multimodal input and recovery when a connection is interrupted. Its behavior is shaped by the
backend's selected definition and memory configuration.

**Sabio is the project's private behavioral core.** Its identity, instructions, knowledge and
interaction policies are injected into the backend, not embedded in this React application.
The client presents the experience; it does not decide what the assistant remembers or how its
requests are constructed.

## Architecture

```mermaid
flowchart LR
  User[User] --> UI[Responsive conversation workspace]
  subgraph Client[Grimorio web · React and TypeScript]
    UI --> Session[Clerk session]
    UI --> Timeline[Timeline and composer]
    Timeline --> API[Typed API client]
    API --> Recovery[Stream and durable-state reconciliation]
    Recovery --> Timeline
  end
  Session -->|Bearer token| API
  API <-->|REST and authenticated SSE| Backend[Grimorio backend]
  Core[Private Sabio core and knowledge] -->|Server-side injection| Backend
  Backend <--> DB[(MongoDB)]
  Backend --> Model[Model provider]
```

There is no browser-to-core or browser-to-model-provider connection. Server credentials, private
knowledge and request construction stay on the backend. The same client can present a compatible
backend with a different supported definition or configuration without bundling its private content.
Changes to interaction contracts may still require client work.

## Experience and reliability

- **A persistent conversation:** bootstrap the timeline, load older history while preserving scroll
  position, and keep the active response consistent after reload.
- **Streaming with recovery:** parse authenticated fetch-based SSE across arbitrary network chunks;
  reconcile interrupted execution against durable server state instead of assuming a closed stream
  means success or submitting the work again.
- **Safe retries:** stable client-generated identifiers and terminal-state reconciliation cooperate
  with backend idempotency. Stale reads cannot undo completion already observed.
- **Multimodal input:** authenticated image attachments and voice transcription into editable text.
  Audio transcription and image behavior depend on the configured server capabilities.
- **Focused presentation:** responsive layouts, theme preference and saved references to completed
  responses keep the conversation accessible across desktop and mobile screens.

Memory and continuity are **server-owned capabilities**, not promises made by the UI. The active
profile, context limits and memory permissions determine what is available. The browser neither
selects arbitrary personality instructions nor grants permission to retain information.

## Technical approach

**Stack:** React 19 · strict TypeScript · Vite · React Router · Clerk · OpenAPI-derived API types ·
fetch/SSE · Vitest · Testing Library · Playwright · Docker/Nginx.

The implementation separates presentation, session handling, API access and response recovery.
Tests cover user-visible behavior and network/state edge cases, with desktop and mobile browser
scenarios using synthetic API responses. These tests complement the backend's private
request-preservation checks; they do not claim to validate a personality from UI snapshots.

## Local development

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm dev
```

Configure `VITE_API_BASE_URL` and `VITE_CLERK_PUBLISHABLE_KEY` in an ignored local environment file.
The Clerk publishable key is a client setting; server secrets and model credentials must never
use `VITE_` variables. Configure the browser origin in Clerk and the backend CORS allowlist.

An actual assistant session requires a running backend with its compatible private core, knowledge
assets and server credentials. This repository alone does not recreate Sabio. The production build
uses `pnpm build`; `pnpm validate` checks format, lint, types, unit tests, browser tests and build.

## Delivery and development tooling

MCP-connected GitHub and browser tools support repository review and local verification; they
operate outside the assistant runtime. The original backend GitHub Actions pipeline stages fast
PR checks, extended integration/API/Bruno checks, artifact generation, a maintainer approval gate
and post-merge build verification.

This client builds into an Nginx image with SPA routing and versioned-asset caching. Public browser
configuration is injected at build time. The backend's pipeline describes ecosystem practices;
no separate frontend Actions workflow was found in the inspected source.

See [MCP, pipeline and deployment](docs/delivery-pipeline.md) for diagrams, verified mechanisms and
the distinction between the original setup and the separated release.

## Engineering practice

AI-assisted development follows explicit repository instructions, typed contracts and focused
review of privacy, accessibility, recovery and tests. See [AGENTS.md](AGENTS.md) and the
[engineering workflow](docs/engineering-workflow.md). This documents the development discipline
without distributing private prompts, research or assistant knowledge.

Continue with [stream recovery](docs/stream-recovery.md), [message flow](docs/message-flow.md), and
the [backend architecture](https://github.com/fastuller88/grimorio-chat-backend-release).

_This public repository contains the web client. Assistant behavior and knowledge are supplied
by the backend through its separately provisioned private core; they are not bundled with the client._
