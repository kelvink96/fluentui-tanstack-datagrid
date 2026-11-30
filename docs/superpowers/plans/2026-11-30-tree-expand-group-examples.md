# Tree grid, expandable rows, grouping and selection examples: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add tree grid, expandable detail rows and group-by-column support to the grid, and show them, plus two selection patterns, in Storybook.

**Architecture:** Register TanStack v9's expanding and grouping features in `gridFeatures.ts`. `Table.tsx` gets optional props (`getSubRows`, `renderRowDetail`, `grouping`, `expanded`, ...) that feed `useTable`. Row rendering gains level/expanded ARIA, a chevron wrapper on the first data column, a detail row, and a spanning group row. Each feature ships with its story.

**Tech Stack:** React, Fluent UI v9, `@tanstack/react-table` 9.3.1 (`rowExpandingFeature`, `createExpandedRowModel`, `columnGroupingFeature`, `createGroupedRowModel`, `aggregationFn_count`), Vitest + Testing Library + vitest-axe, Storybook 10.

**Spec:** `docs/superpowers/specs/2026-11-30-tree-expand-group-examples-design.md` (read it first; its "Calls settled after the builder check" section is binding).

## Global Constraints
- Existing contracts unchanged: selection ids, `onSelectionChange`, pagination, keyboard row navigation (Up/Down/Home/End; Enter/Space for `onRowClick`).
- `getSubRows`, `renderRowDetail`, `grouping` are mutually exclusive; first set wins in that order; dev-only `console.warn` otherwise.
- Role is `treegrid` only when `getSubRows` or `grouping` is set.
- Pagination and "Showing x of y rows" count top-level rows (`paginateExpandedRows: false`).
- Out of scope: server-side mode with tree/grouping; detail rows with `virtualize`; aggregation beyond count.
- Fluent UI v9 components and tokens only; works in light and dark themes.
- Repo rules: one heavy command per message (typecheck, lint, tests), scoped to the package; tests per file, never the full suite; separate commits for lint/test fixes found on the way.

## Review Focus
- Tree with a single top-level row and no children: no chevron, no `aria-expanded` on it.
- `data` replaced while rows are expanded and `getRowId` is set: expansion follows the ids; without it, expansion resets.
- Filter text matching only a child: its parent stays visible (and expanded so the match is seen).
- Group with `grouping` changed to `[]`: back to a flat table, expansion cleared, role back to `table`.
- Hiding the first data column via the column menu: the chevron moves to the next visible data column.

## File structure
- Modify `packages/grid/src/gridFeatures.ts`: register features, row models, `aggregationFns`.
- Modify `packages/grid/src/Table.tsx`: props, state, row rendering. If the row renderer grows past readability, extract `ExpanderCell.tsx` and `DetailRow.tsx` / `GroupRow.tsx` next to it.
- Modify `packages/grid/src/Table.test.tsx`: tests (existing file is the convention; add `describe` blocks per feature).
- Modify `packages/grid/src/storyData.ts`, `Table.stories.tsx`: data and stories.
- Modify `CHANGELOG.md`, `README.md` (feature list).

---

### Task 1: Tree grid

**Files:** Modify `gridFeatures.ts`, `Table.tsx`, `Table.test.tsx`, `storyData.ts`, `Table.stories.tsx`.

**Interfaces:**
- Produces on `TableProps<TData>`:
  `getSubRows?: (row: TData) => TData[] | undefined`,
  `expanded?: ExpandedState`, `onExpandedChange?: (expanded: ExpandedState) => void`, `defaultExpanded?: boolean`.
- Produces in `Table.tsx`: `ExpanderCell` (chevron `Button`, `aria-expanded`, indent by `row.depth`), and a `useExpansionMode(props)` helper returning `'tree' | 'detail' | 'group' | undefined` and doing the mutual-exclusion warning (reused by Tasks 2 and 3).
- Produces in `storyData.ts`: `orgChart` (about 12 nodes, 3 levels, `children?: OrgNode[]`).

- [ ] **Step 1: Failing tests** in a new `describe('tree grid')`:
  - `renders children only after expanding`: collapsed parent shows no child; clicking the button named `Expand <name>` shows them and sets `aria-expanded="true"`.
  - `sets treegrid role, aria-level and no aria-expanded on leaves`.
  - `ArrowRight expands and ArrowLeft collapses the focused row; ArrowLeft on a child focuses its parent`.
  - `controlled expanded wins over defaultExpanded` and `defaultExpanded expands all on first render only`.
  - `pagination counts top-level rows` (page size 2, 3 parents, one expanded: page 1 still holds 2 parents plus children).
  - `has no axe violations` (vitest-axe) with one row expanded.
  - Review Focus: single top-level row with no children has no chevron; filter matching only a child keeps its parent visible; replacing `data` with `getRowId` keeps expansion, without it resets; hiding the first data column moves the chevron.
- [ ] **Step 2: Run** `pnpm --filter fluentui-tanstack-datagrid exec vitest run src/Table.test.tsx -t "tree grid"`. Expected: FAIL (props unknown).
- [ ] **Step 3: Register** `rowExpandingFeature`, `expandedRowModel: createExpandedRowModel()` in `gridFeatures.ts`.
- [ ] **Step 4: Wire props** into `useTable` (`getSubRows`, `paginateExpandedRows: false`, `filterFromLeafRows: true`, `state.expanded`, `onExpandedChange` that updates own state and calls the consumer). `defaultExpanded` seeds initial state with `true`. Expansion state is keyed by row id.
- [ ] **Step 5: Render:** wrap the first visible non-selection cell in `ExpanderCell`; set `role="treegrid"` on the Fluent table, and `aria-level`, `aria-expanded` (only when `row.getCanExpand()`), `aria-posinset`, `aria-setsize` on rows; make rows focusable in tree mode; extend the row `onKeyDown` with ArrowRight/ArrowLeft per spec. `aria-rowindex` is the position in the flattened rendered list (existing `index`).
- [ ] **Step 6: Run** the same command. Expected: PASS. Then `pnpm --filter fluentui-tanstack-datagrid typecheck` (alone).
- [ ] **Step 7: Stories** `TreeGrid` (sorting, a filterable name column) and `TreeGridControlled` (Expand all / Collapse all `Button`s driving `expanded`), each with a one-line doc comment, matching existing story style. View both in `pnpm storybook` and screenshot (light and dark) for the PR.
- [ ] **Step 8: Commit** `feat(grid): tree grid with getSubRows (#17)`.

### Task 2: Expandable detail rows

**Files:** Modify `Table.tsx`, `Table.test.tsx`, `storyData.ts`, `Table.stories.tsx`.

**Interfaces:**
- Consumes: `useExpansionMode`, `expanded`/`onExpandedChange`/`defaultExpanded`, `rowExpandingFeature` from Task 1.
- Produces: `renderRowDetail?: (row: Row<GridFeatures, TData>) => ReactNode` on `TableProps`; `DETAIL_COLUMN_ID` leading toggle column (fixed width like the selection column); `DetailRow` (a `TableRow` with one `TableCell colSpan={visibleColumnCount}`).

- [ ] **Step 1: Failing tests** in `describe('expandable rows')`:
  - `toggle button has aria-expanded and aria-controls pointing at the detail row`.
  - `detail renders under its row only when expanded`.
  - `role stays table (not treegrid)`.
  - `aria-rowindex counts detail rows` (row below an expanded detail has index +2).
  - `setting renderRowDetail together with getSubRows warns in development and tree wins`.
  - `has no axe violations`.
  - Review Focus: Enter/Space on a focused row with `onRowClick` still calls it and does not toggle; the toggle button click does not trigger `onRowClick`.
- [ ] **Step 2: Run** with `-t "expandable rows"`. Expected: FAIL.
- [ ] **Step 3: Implement** the toggle column (prepended after the selection column), `DetailRow` rendering after each expanded row, `renderedIndexes`/`aria-rowindex` accounting so detail rows count. Not supported with `virtualize`: ignore `renderRowDetail` then, with a dev warning.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then typecheck alone.
- [ ] **Step 5: Story** `ExpandableRows`: per-person recent activity list in the detail. Screenshot light and dark.
- [ ] **Step 6: Commit** `feat(grid): expandable detail rows with renderRowDetail (#17)`.

### Task 3: Group by column

**Files:** Modify `gridFeatures.ts`, `Table.tsx`, `Table.test.tsx`, `Table.stories.tsx`.

**Interfaces:**
- Consumes: `useExpansionMode`, expansion props, `treegrid` role logic from Task 1.
- Produces: `grouping?: string[]`, `onGroupingChange?: (grouping: string[]) => void` on `TableProps`; `GroupRow` (one cell, `colSpan` of the data columns, text `` `${value} (${count})` ``, chevron button, `aria-expanded`, `aria-level`).
- `gridFeatures.ts` registers `columnGroupingFeature`, `groupedRowModel: createGroupedRowModel()`, `aggregationFns: {count: aggregationFn_count}`.

- [ ] **Step 1: Failing tests** in `describe('grouping')`:
  - `renders one group row per distinct value with its count, collapsed`.
  - `expanding a group shows its leaf rows; the grouped column stays visible on leaves`.
  - `group rows have no select checkbox and select-all covers leaf rows only`.
  - `changing grouping resets expansion`; `grouping=[]` restores role="table" and a flat table (Review Focus).
  - `has no axe violations`.
- [ ] **Step 2: Run** with `-t "grouping"`. Expected: FAIL.
- [ ] **Step 3: Implement** features, `grouping` state (controlled by prop with own-state fallback, like sorting), group-row rendering (raw value, not the column's `cell`), `aria-rowindex` counting group rows, expansion reset on grouping change. Group rows are focusable and respond to ArrowRight/Left and Enter/Space (toggle).
- [ ] **Step 4: Run** the same command. Expected: PASS. Then typecheck alone.
- [ ] **Step 5: Story** `GroupedByColumn`: a `Select` above the table (`None`, `Department`, `Status`) driving `grouping`. Screenshot light and dark.
- [ ] **Step 6: Commit** `feat(grid): group rows by column (#17)`.

### Task 4: Selection stories, docs, PR

**Files:** Modify `Table.stories.tsx`, `CHANGELOG.md`, `README.md`.

- [ ] **Step 1: Story** `SelectionWithBulkActions`: `getRowId`, `onSelectionChange` drives a bar reading `N selected` with a `Delete` button that removes the rows from local `data` state.
- [ ] **Step 2: Story** `SelectionAcrossPages`: client-side paging (page size 5), live text "N selected (M on this page)", showing that selection spans pages. Both stories use only existing props; no library change.
- [ ] **Step 3: Docs:** CHANGELOG entries for the three features and note the combination rule and the `virtualize`/server-side limits; README feature list lines for tree, detail rows, grouping.
- [ ] **Step 4: Verify** each, one command per message: `pnpm --filter fluentui-tanstack-datagrid exec vitest run src/Table.test.tsx` in shards by `-t` per describe (`tree grid`, `expandable rows`, `grouping`, then the rest), `pnpm lint`, `pnpm --filter fluentui-tanstack-datagrid typecheck`, `pnpm --filter fluentui-tanstack-datagrid build-storybook`. Fix failures in separate commits.
- [ ] **Step 5: Commit** `docs(grid): selection stories and changelog for tree, detail and grouping (#17)`.
- [ ] **Step 6: PR:** open from `feat/grid-roadmap-17` with before/after screenshots of the new stories, a `## Diagram` section with a ```mermaid block (props -> useTable -> row renderers -> ARIA), and a `## Video` placeholder. Stop dev servers and Storybook before finishing.
