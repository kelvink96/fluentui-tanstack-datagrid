# Fluent TanStack Grid

A data grid built with [Fluent UI v9](https://react.fluentui.dev) and [TanStack Table v9](https://tanstack.com/table), organised as a pnpm workspace: the grid is the `fluentui-tanstack-datagrid` package in `packages/grid`, and `apps/demo` is the landing page and demo app that consumes it. The package is built as a library (ESM and type declarations) but is not published to npm yet.

![Fluent TanStack Grid Screenshot](showcase.png)

## Features

- Fluent UI table markup (`Table`, `TableRow`, ...) driven by TanStack Table v9.
- Client-side column sorting: click a sortable header to cycle ascending, descending, off. Headers expose `aria-sort`.
- Client-side pagination: first/previous/next/last buttons, a "Go to page" input (out-of-range values are clamped) and a rows-per-page select (5, 10, 20, 50).
- Per-column text filters: opt a column in with `enableColumnFilter: true`. Filtering is a case-insensitive "contains" match, returns to the first page and updates the row counts; when nothing matches the table shows "No matching rows."
- Optional "Showing x of y rows" summary.
- Optional server-side mode (`rowCount`): you fetch each page and sort order, the grid reports page and sort changes. Selection persists across pages by row id.
- Optional virtualisation (`virtualize`): only the rows in view are rendered, so tens of thousands of rows stay fast.
- Optional tree grid (`getSubRows`): chevron and indent in the first column, `aria-level`/`aria-expanded` on rows, Right/Left Arrow to expand and collapse.
- Optional expandable detail rows (`renderRowDetail`): a toggle column opens a panel under the row, accordion style.
- Optional grouping (`grouping`): rows sharing a column value sit under an expandable group row showing the value and count.
- Optional row activation through `onRowClick` (mouse, Enter or Space), with arrow-key navigation between rows.
- Loading state (`loading`) and an empty state when `data` is empty.
- Returns to the first page when the number of rows changes (for example after you filter the data).
- The demo app also has `UserAvatar` and `Flex` helpers and a `dateFormatter` utility; these are demo code, not part of the package.

## Not yet

- No global search and no non-text filters (numbers, dates, selects). The demo's search filters the array itself and passes the result as `data`.
- Server-side filtering: column filters (and your own search) work on the rows in `data`, so with server-side mode they only narrow the current page.
- No column reordering or pinning.
- No responsive layout work beyond what Fluent UI provides.
- No theming of its own. It inherits whatever `FluentProvider` theme you wrap it in; the demo uses `webLightTheme`.
- Not published to npm yet, and no hosted demo yet (Storybook is available, see below).

## Getting started

Requires Node 20.19+ / 22.13+ and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; use `corepack enable`).

```bash
git clone https://github.com/kelvink96/fluentui-tanstack-datagrid.git
cd fluentui-tanstack-datagrid
pnpm install
pnpm dev
```

| Script | Purpose |
| --- | --- |
| `pnpm dev` | Start the demo app (Vite dev server) |
| `pnpm build` | Build the grid library, then the demo app |
| `pnpm preview` | Serve the production build |
| `pnpm storybook` | Start Storybook for the grid |
| `pnpm lint` | Run ESLint |
| `pnpm typecheck` | Typecheck the grid and the demo |
| `pnpm test` | Run the Vitest suite (Testing Library and vitest-axe) |

## Storybook

Stories for the grid (default, sorting, search, pagination options, empty, loading, custom cells and dark theme) live in `packages/grid/src/*.stories.tsx`, with a docs page and props table and the accessibility addon enabled. Use the Theme item in the toolbar to switch between light and dark.

```bash
pnpm storybook
```

The published Storybook is at https://kelvink96.github.io/fluentui-tanstack-datagrid/. It is built and deployed to GitHub Pages by `.github/workflows/storybook.yml` on every push to `main`. For the deploy to work, a maintainer must enable Pages in the repository settings (Settings > Pages > Source: GitHub Actions).

## Using the component

The package is not on npm yet, so consume it from a clone of this repository as a workspace dependency (`"fluentui-tanstack-datagrid": "workspace:*"`). Peer dependencies: `@fluentui/react-components`, `@fluentui/react-icons`, `@tanstack/react-table` (v9), `@tanstack/react-virtual` and `react` (v19).

```tsx
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {GridColumnDef, Table} from 'fluentui-tanstack-datagrid';

interface Person {
    id: number;
    name: string;
    email: string;
}

const columns: GridColumnDef<Person>[] = [
    {accessorKey: 'name', header: 'Name'},
    {accessorKey: 'email', header: 'Email'},
    {
        id: 'actions',
        header: 'Actions',
        cell: ({row}) => <button onClick={() => alert(row.original.id)}>View</button>
    }
];

const people: Person[] = [
    {id: 1, name: 'Ada Lovelace', email: 'ada@example.com'},
    {id: 2, name: 'Grace Hopper', email: 'grace@example.com'}
];

export function App() {
    return (
        <FluentProvider theme={webLightTheme}>
            <Table
                data={people}
                columns={columns}
                initialPageSize={5}
                showPageCount
                onRowClick={(row) => console.log(row.original)}
            />
        </FluentProvider>
    );
}
```

Use `GridColumnDef<TData>` for column definitions rather than TanStack's `ColumnDef`: TanStack v9 is opt-in per feature and the grid registers only sorting, filtering, pagination, selection, expanding, grouping, column visibility and sizing (see `packages/grid/src/gridFeatures.ts`). `apps/demo/src/pages/Demo.tsx` shows a fuller example with custom cells, search, avatars and a menu.

### Props

`Table` also accepts Fluent UI `Table` props (for example `size`), which are passed to the underlying table.

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `data` | `TData[]` | required | Rows to display. An empty array renders the empty state. |
| `columns` | `GridColumnDef<TData>[]` | required | Column definitions. |
| `initialPageSize` | `number` | `10` | Page size on first render. The rows-per-page select offers 5, 10, 20 and 50. |
| `showPagination` | `boolean` | `true` | Show the first/previous/next/last buttons. |
| `showPageSelector` | `boolean` | `true` | Show "Page x of y" and the "Go to page" input. |
| `showPageLength` | `boolean` | `true` | Show the rows-per-page select. |
| `showPageCount` | `boolean` | `false` | Show "Showing x of y rows". |
| `loading` | `boolean` | `false` | Overlays a loading indicator on the table body while data loads. |
| `onRowClick` | `(row: Row<GridFeatures, TData>) => void` | none | Called when a row is clicked, or activated with Enter or Space. Rows are focusable only when this is set. |
| `selectable` | `boolean` | `false` | Adds a checkbox column. Rows expose `aria-selected`, and the header checkbox selects every row on the current page. |
| `onSelectionChange` | `(rows: TData[]) => void` | none | Called with the data of all selected rows, including other pages. The selection is cleared (called with `[]`) when the row count changes. |
| `getRowId` | `(row: TData, index: number) => string` | row index | Stable id per row. Selection then follows the row when the data is reordered or refetched, and `onSelectionChange` is called with the selected rows of the new data. Without it, the selection is cleared when the row count changes. |
| `showColumnMenu` | `boolean` | `false` | Shows a "Columns" menu above the table with one checkbox per column to show or hide it. `aria-colcount` and `aria-colindex` follow the visible columns. The selection column is never listed. |
| `rowCount` | `number` | none | Total rows on the server. Turns on server-side mode (see below): `data` is one page and is not sliced or sorted. |
| `pagination` | `{pageIndex: number; pageSize: number}` | internal | Controlled page and page size. |
| `onPaginationChange` | `(pagination) => void` | none | Called with the new page and page size. |
| `sorting` | `{id: string; desc: boolean}[]` | internal | Controlled sorting. |
| `onSortingChange` | `(sorting) => void` | none | Called with the new sorting when a sortable header is clicked. |
| `virtualize` | `boolean` | `false` | Renders only the rows in view inside a scrolling box with a sticky header (see below). Replaces client-side pagination. |
| `virtualHeight` | `number` | `480` | Height in pixels of the scrolling box. Only used with `virtualize`. |
| `rowHeight` | `number` | `44` | Height in pixels of every row. Only used with `virtualize`. |
| `getSubRows` | `(row: TData) => TData[] \| undefined` | none | Turns the table into a tree grid (see Expanding rows below). |
| `renderRowDetail` | `(row: Row<GridFeatures, TData>) => ReactNode` | none | Adds a toggle column and a detail panel under each open row. Ignored with `virtualize`. |
| `grouping` | `string[]` | none | Column ids to group rows by. Group rows show the value and row count and cannot be selected. |
| `expanded` | `ExpandedState` | internal | Which rows are expanded, by row id (`true` for all). Controlled expansion. |
| `onExpandedChange` | `(expanded: ExpandedState) => void` | none | Called when the user expands or collapses a row. |
| `defaultExpanded` | `boolean` | `false` | Expand every row on first render. |

### Expanding rows

`getSubRows`, `renderRowDetail` and `grouping` are three ways of expanding rows, and they are mutually exclusive: if more than one is set, the first in that order is used and a development warning is logged.

- **Tree grid (`getSubRows`)**: the table gets the `treegrid` role. Pages count top-level rows, so children stay with their parent. A filter that matches a child keeps its parents visible, expanded. Rows are selected independently (selecting a parent does not select its children). Pass `getRowId` so expansion survives the data being replaced; without it expansion resets when the number of rows changes.
- **Detail rows (`renderRowDetail`)**: the table keeps the `table` role; the toggle is a button with `aria-expanded` and `aria-controls`, and detail rows count in `aria-rowindex`.
- **Grouping (`grouping`)**: changing `grouping` collapses every group, and an empty array is a flat table.

Not supported yet: tree or grouping together with server-side mode, and detail rows with `virtualize`.

### Virtualisation

Set `virtualize` to render only the rows in view (plus a few either side) with [TanStack Virtual](https://tanstack.com/virtual), so a data set of tens of thousands of rows stays fast. It is opt-in; without it nothing changes.

**Relationship to pagination: virtualisation replaces client-side pagination.** With `virtualize` there is no pager and no page size; every row, after sorting and filtering, is reached by scrolling. We chose this over virtualising within a page because a page of 10 to 50 rows has nothing to gain from virtualisation, and a pager on top of a scroller gives two competing ways to move through the same rows. Server-side mode is the exception: with `rowCount` the server still owns the paging, so the pager stays and the current page is virtualised (useful for pages of hundreds or thousands of rows). `initialPageSize`, `pagination` and the `show...` pager props are ignored when the pager is hidden.

```tsx
<Table data={rows} columns={columns} virtualize virtualHeight={480} rowHeight={44} selectable getRowId={(r) => r.id}/>
```

- Rows are assumed to be `rowHeight` tall (the default matches Fluent's medium row). Cells that wrap onto more lines or custom cells that are taller will make the scroll position drift, so set `rowHeight` to match.
- The header stays visible while the body scrolls. The scrolling box is `virtualHeight` tall at most.
- `aria-rowcount` is the size of the whole data set and each rendered row's `aria-rowindex` is its position in it, so assistive technology knows rows exist beyond those in the DOM.
- With `onRowClick`, Up, Down, Home and End move through the whole list: the table scrolls to the target row, renders it and focuses it.
- Selection works on the whole data set. Selected rows stay selected when they scroll out of view, and the select-all checkbox selects every row. Pass `getRowId` as usual.
- Browser find (Ctrl+F) only sees the rows currently rendered.

### Server-side mode

Pass `rowCount` (the total on the server) to let the server do the paging and sorting. `data` is then only the current page; the grid does not slice or sort it. The page count, "Showing x of y rows" and the navigation buttons use `rowCount`. Client-side behaviour is unchanged when `rowCount` is not set.

```tsx
<Table
    data={page.rows}
    rowCount={page.total}
    pagination={pagination}          // {pageIndex, pageSize}
    onPaginationChange={setPagination}
    sorting={sorting}                // [{id: 'name', desc: false}]
    onSortingChange={setSorting}
    loading={isFetching}
    getRowId={(row) => row.id}
    selectable
/>
```

- `pagination` and `sorting` are optional: without them the grid tracks the state itself and only reports changes (they also work this way without `rowCount`).
- A sort change also asks for page 1 through `onPaginationChange`. Changing the page size keeps the first visible row on screen, so the page index may change too.
- Keep `loading` on while a page is fetched; the table, its controls and the overlay stay rendered while `data` is empty.
- Selection: pass `getRowId`. Selected rows on other pages stay selected, and `onSelectionChange` receives them all (the grid remembers rows it has seen). Cross-page selection requires `getRowId`. Without it, ids are positions within a page and would collide across pages, so the selection is cleared (and `onSelectionChange` called with `[]`) whenever the page or sort changes.
- Column filters stay client-side and only narrow the rows of the current page; the counts still come from `rowCount`. Send your own search or filter to the server and update `data` and `rowCount` instead.
- `rowCount={0}` shows the empty state.

## Keyboard and accessibility

- The table is wrapped in a labelled region, and the pagination controls in a labelled `nav`.
- Header cells expose `aria-sort`; the table sets `aria-rowcount` and `aria-colcount`, and rows and cells set `aria-rowindex` and `aria-colindex`.
- Sortable headers are buttons: Tab to one and press Enter or Space.
- Each data column header has a resize handle (`role="separator"`, labelled "Resize <header> column"). Drag it with the pointer, or Tab to it and press Left or Right Arrow to change the width by 10px. Columns start at 180px and cannot be made narrower; the table scrolls horizontally when the columns no longer fit. The selection column is not resizable, and a column can opt out with `enableResizing: false` in its definition.
- Columns with `enableColumnFilter: true` show a text input under the header, labelled "Filter <header>". It is a normal tab stop, and typing filters immediately. Filters are not applied to columns that do not opt in.
- When `onRowClick` is set, rows are in the tab order. Enter or Space activates the focused row, Up/Down move between rows and Home/End jump to the first or last row on the page. Keys pressed on controls inside a row (buttons, menus) are not intercepted.
- In a tree grid or grouped table, rows are in the tab order. Right Arrow expands the focused row, Left Arrow collapses it (or moves to its parent), and the chevron is also a button.
- Pagination buttons, the "Go to page" input and the rows-per-page select have accessible names.
- Tests run [vitest-axe](https://github.com/chaance/vitest-axe) against the grid. This does not replace manual testing with a screen reader.

## Breaking changes

See [CHANGELOG.md](CHANGELOG.md) for API changes between versions, including the `pageCount` to `initialPageSize` rename and the removal of the unused `filters` prop.

## Contributing

1. Fork the repository and create a branch.
2. Make your change and run `pnpm lint`, `pnpm typecheck` and `pnpm test`.
3. Open a pull request. CI runs lint, typecheck, test and build.

## License

[MIT](LICENSE) (c) 2026 Kelvin Kiprop

## Acknowledgments

- The Fluent UI and TanStack Table teams.
