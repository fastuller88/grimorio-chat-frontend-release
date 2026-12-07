# Repository guidance for AI-assisted development

## Scope and evidence

Read README.md and the relevant architecture, operation and verification documents before editing.
Treat code, contracts and test results as evidence. Keep changes focused and document material
limitations. Use English for repository content. Follow the owner's current instructions.

## Privacy and preservation

Keep credentials, private definition implementations, authored identity/knowledge, research and
conversation/request captures out of this repository and its Git history. Never log tokens,
message bodies, memory or provider requests. Use synthetic data for ordinary automated tests.
Do not regenerate private reference baselines to make a behavioral change appear equivalent.

## Frontend boundaries

Keep identity secrets, model calls and assistant policies on the backend. Preserve authenticated
streaming, idempotent submission identifiers and monotonic terminal-state reconciliation. Treat
interruption and stale reads as explicit states; do not infer completion from stream closure.
Preserve usable keyboard/focus behavior and responsive layouts.

## Verification

Use the affected Vitest/Testing Library and Playwright tests when behavior changes; `pnpm validate`
includes style, types, unit/browser tests and the production build. Browser tests use synthetic API
responses. Report their scope separately from configured live acceptance. Documentation-only
changes need link, diagram, format and privacy checks.

## Review

Work on a review branch. Describe the resulting behavior, evidence and limitations in the PR.
Do not import commits from original private histories. Do not merge or change visibility without
the owner's authorization. Repository guidance is a review aid; it does not replace tests or
maintainer judgment.
