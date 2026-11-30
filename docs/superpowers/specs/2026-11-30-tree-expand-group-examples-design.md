# Tree grid, expandable rows, grouping and selection examples

Status: draft for approval (2026-11-30). Relates to #17 (roadmap).

## Intent
Consumers of the grid should be able to see, in Storybook, what it can do beyond a flat paged table. The grid has no
support for hierarchy or row expansion today, so these patterns are added as first-class grid features and shown with
stories. Accessibility is the part consumers cannot easily get right themselves, so the grid owns it.

## Goals
- `getSubRows` makes a **tree grid**: chevron and indent in the first data column, `aria-expanded`/`aria-level` on rows.
- `renderRowDetail` makes **expandable detail rows** (accordion style): a toggle column and a full-width detail row.
- `grouping` makes a **grouped by column** view: group header rows with a count, expandable.
- Expansion is uncontrolled by default and controllable (`expanded` / `onExpandedChange`).
- Stories, each runnable in Storybook, for every feature below.
- Tests (behaviour + axe) for each feature; CHANGELOG entry.

## Non-goals
- Demo app pages (stories only).
- Server-side mode combined with tree or grouping (detail rows are fine server-side).
- Variable-height rows under `virtualize` (detail rows are not supported with `virtualize`; say so in the prop docs).
- Drag-and-drop reordering, lazy-loading of children, aggregation beyond a row count.

## Anti-goals
- A workaround dressed as an example (consumers flattening data into `data`).
- Public API that is hard to keep stable: keep new props few and named after what the consumer wants, not TanStack internals.

## Constraints
- Library is TanStack Table v9 with opt-in features (`gridFeatures.ts`): the expanding and grouping features and their
  row models must be registered. Verify exact v9 names against the installed version.
- Existing contracts must not change: selection ids, `onSelectionChange`, pagination, `aria-rowindex`/`aria-rowcount`,
  keyboard row navigation (Up/Down/Home/End, Enter/Space for `onRowClick`).
- `aria-rowcount`, `aria-rowindex` and the "Showing x of y rows" tag must stay correct when rows are expanded.
- Fluent UI v9 components and tokens only; light and dark themes.

## Approaches
- **A. Recipes only** (consumer flattens data, own chevron cell): rejected. No row-level ARIA, fights sorting/filtering, detail rows impossible.
- **B. First-class support, then stories** (chosen by the user).
- **C. Tree only as a feature, rest as recipes**: rejected by the user in favour of B.

## Design (my calls unless marked)
**API** (all optional on `TableProps`):
- `getSubRows?: (row: TData) => TData[] | undefined`: turns on tree mode.
- `renderRowDetail?: (row: Row) => ReactNode`: adds a leading toggle column; the detail renders in a full-width row under its row.
- `grouping?: string[]` + `onGroupingChange?`: column ids to group by. Group rows show `value (count)`.
- `expanded?: ExpandedState` + `onExpandedChange?`, and `defaultExpanded?: boolean` (`true` expands everything on first render).
- Tree and grouping chevrons render inside the first visible data column's cell, wrapped by the grid (consumer `cell` functions unchanged).

**Behaviour**
- Roles: `treegrid` when `getSubRows` or `grouping` is set, otherwise unchanged. Rows get `aria-level`, `aria-expanded`
  (only on rows that can expand), `aria-posinset`/`aria-setsize`. Detail toggles are buttons with `aria-expanded` and `aria-controls`.
- Keyboard (treegrid pattern): Right expands a focused collapsed row, Left collapses it (or moves to the parent). Enter/Space keep activating `onRowClick`. Row focusability follows the existing `onRowClick` rule; with tree/grouping rows are focusable so they can be expanded.
- Pagination counts top-level rows (children stay with their parent on one page). "Showing x of y rows" counts top-level rows.
- Selection with a tree: rows are selected independently (no cascade to children); group rows are not selectable.
- Filtering a tree keeps the parents of matching children visible; sorting sorts siblings within their parent.
- `virtualize` works with tree and grouping (uniform row height).

**Stories** (`Table.stories.tsx`, same style as existing: short doc comment each)
1. `TreeGrid`: org chart or file tree, with sorting and a filter.
2. `TreeGridControlled`: "Expand all" / "Collapse all" buttons driving `expanded`.
3. `ExpandableRows`: accordion detail rows (for example a person's recent activity).
4. `GroupedByColumn`: group by one column, with a control to change or clear the grouping.
5. `SelectionWithBulkActions`: `onSelectionChange` drives a "n selected, Delete" bar; deleting works because of `getRowId`.
6. `SelectionAcrossPages`: client-side paging with a live count of selected rows including other pages.

**Process:** one branch, one commit per feature (tree, detail rows, grouping, then stories where not part of a feature),
a PR with a Mermaid diagram and before/after screenshots of the new stories.

## Calls settled after the builder check (my calls)
- **Combinations:** `getSubRows`, `renderRowDetail` and `grouping` are mutually exclusive. If more than one is set, the first in that order wins and a development-only `console.warn` says so. Documented in the prop comments. Halves the test and story matrix.
- **Which column holds the chevron:** the first *visible data* column (not the selection or detail-toggle column), recalculated when columns are hidden or reordered. The chevron wraps the column's own `cell` output.
- **Group rows:** one cell spanning every data column (selection column excluded and left empty), showing the raw grouped value plus `(count)` as text, not the column's `cell` renderer. The grouped column stays visible as a normal column on leaf rows.
- **ARIA counts:** `aria-rowcount` is the number of top-level rows across all pages plus header rows, as today. A visible row's `aria-rowindex` is its position in the flattened list of rows currently rendered (expanded children and detail rows each count). Keyboard navigation keeps using `aria-rowindex`.
- **Select all:** selects the current page's top-level rows only, matching today's "current page" rule. `onSelectionChange` reports every selected row whose id is selected, wherever it sits in the tree (the existing core-row lookup walks sub-rows). Tree selection is keyed by row id, so tree mode recommends `getRowId`.
- **Expansion state:** `expanded` wins over `defaultExpanded`. `defaultExpanded` applies once, on first render only. Changing `grouping` resets expansion. Expansion is keyed by row id, so it follows `getRowId` like selection does; without it, ids are positions and replacing `data` resets expansion.

## Left to the builder
Exact v9 feature/row-model names and aggregation setup; chevron/indent styling and spacing; story data (keep small and
realistic, add to `storyData.ts`); how filtering retains parents; handling of `aria-rowindex` for hidden children.
