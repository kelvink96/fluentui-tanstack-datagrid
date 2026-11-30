# Changelog

## Unreleased

### Changed

- The repository is now a pnpm workspace: the grid is the `fluentui-tanstack-datagrid` package in `packages/grid` (ESM build with type declarations, `exports` map and peer dependencies), and the landing page and demo moved to `apps/demo`, which imports the package instead of relative paths. `Flex` and `UserAvatar` are no longer exported; they are demo code. See `docs/adr/0001-ship-the-grid-as-a-library.md`.

### Breaking changes

- `Table`: the `pageCount` prop was renamed to `initialPageSize`. It always set the initial number of rows per page, not a page count.
- `Table`: the unused `filters` prop was removed.
- `Table`: props now extend `Omit<FluentTableProps, 'children'>` instead of `Partial<FluentTableProps>`.
- `dateFormatter` (`apps/demo/src/utils`): the signature changed from `(isoString, withTime?)` to `(value, { withTime, locale, timeZone })`.
  - Output is now unambiguous (`1 Nov 2024` in `en-GB`, `Nov 1, 2024` in `en-US`) instead of `DD-MM-YYYY`.
  - The time zone defaults to `UTC`, the locale to the runtime locale.
  - Invalid input returns an empty string.

### Added

- `Table`: `onRowClick(row)`, called on click and on Enter/Space. Rows are only focusable when it is set.
- `Table`: tree grid (`getSubRows`, `expanded`, `onExpandedChange`, `defaultExpanded`), expandable detail rows (`renderRowDetail`) and grouping by column (`grouping`). They are mutually exclusive, and are not supported together with server-side mode (tree, grouping) or `virtualize` (detail rows). Storybook has stories for each, plus selection with bulk actions and selection across pages.

### Changed

- `Table`: `loading` now overlays a spinner on the table instead of replacing it, so the current page, sorting and page size are kept. The empty state is not shown while loading.
- `Table`: rows no longer compare `JSON.stringify(row.original)` to decide whether to re-render, and `row` is typed as `Row<GridFeatures, TData>` instead of `any`.

### Removed

- The `moment` dependency, replaced by `Intl.DateTimeFormat`.
