# 1. Ship the grid as a library

Status: accepted (2026-11-29). Decides #14.

## Context
The README presents a reusable component, but there is no package build, `exports` map or published types. Consumers must copy `src/components`. Contributing to `microsoft/fluentui-contrib` (#16) only accepts packages, and Storybook (#15) belongs next to the component.

## Decision
Ship the grid as a library, not a copy-paste template.

- `packages/grid`: component, types and build (ESM + `.d.ts`), with an `exports` map. Peer dependencies: `@fluentui/react-components`, `react`, `@tanstack/react-table`.
- `apps/demo`: landing page and demo, consuming the package rather than relative imports.
- pnpm workspace at the repo root.

## Consequences
- Unblocks #15 (stories live with the package) and #16 (contrib needs a package).
- More tooling to maintain, and the public API must stay stable. The API was stabilised in #8.
- The workspace split lands in its own PR after #22 and #23 merge, to avoid conflicting with them. Batch 3 (#10, #15) follows on the new layout.
