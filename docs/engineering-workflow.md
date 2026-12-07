# Engineering workflow and AI-assisted development

The project combines explicit design constraints with testable changes. AI assistance is guided
by repository context and reviewed results; product and architectural decisions remain intentional.
The distribution's [AGENTS.md](../AGENTS.md) gives tools a neutral, versioned starting point.

## From product intent to a reviewed change

1. Identify the user flow, ownership boundary and expected failure/recovery behavior.
2. Inspect the relevant modules and contracts. Record a significant architectural decision with
   alternatives and consequences when it changes a lasting boundary.
3. Implement a focused change with typed interfaces and a clear verification scope.
4. Exercise success, authorization, retry and failure cases at the appropriate layer.
5. Update documentation and review the diff, privacy boundary and observed test results.

## Task-specific review skills

The original development workspace organized reusable instructions in `AGENTS.md` and
`.agents/skills/<name>/SKILL.md`. Review areas included architecture, vertical feature delivery,
API contracts, test design, architectural decisions, security/privacy and Git workflow. These are
development practices, not model inference tools or capabilities of the assistant.

This distribution carries the neutral repository guidance and this explanation. It does not ship
the original private skill collection, research workspace or evaluation corpus, and it does not
claim that an automated agent enforces every architectural rule.

## Patterns with a practical purpose

- **Typed API boundaries:** OpenAPI-derived types keep HTTP contracts visible at the client edge.
- **Explicit response state:** durable server state governs completion, cancellation and recovery.
- **Idempotent interaction:** stable submission identifiers cooperate with backend retry guarantees.
- **Authenticated incremental rendering:** fetch-based SSE supports bearer authentication while
  handling chunk boundaries, interruption and stale observations.
- **Behavior-oriented tests:** Testing Library and Playwright exercise interactions and recovery on
  desktop/mobile, while keeping synthetic browser tests separate from live backend acceptance.

The private core changes the server-side assistant definition. Client changes are needed when the
user interaction or API contract changes, not merely because private knowledge is updated.
