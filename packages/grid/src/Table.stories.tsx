import {useEffect, useMemo, useState} from 'react'
import type {ExpandedState, PaginationState, SortingState} from '@tanstack/react-table'
import type {Meta, StoryObj} from '@storybook/react-vite'
import {fn} from 'storybook/test'
import {Badge, Button, Select, SearchBox, Text} from '@fluentui/react-components'

import {Table} from './Table'
import type {GridColumnDef} from './gridFeatures'
import {columns, makePeople, type OrgNode, orgChart, orgColumns, type Person, people} from './storyData'

const meta = {
    title: 'Grid/Table',
    component: Table<Person>,
    args: {
        data: people,
        columns,
    },
    argTypes: {
        columns: {control: false},
        data: {control: false},
    },
} satisfies Meta<typeof Table<Person>>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** Click a column header to sort ascending, descending, then back to unsorted. Headers expose `aria-sort`. */
export const Sorting: Story = {
    args: {showPagination: false, data: people.slice(0, 8)},
}

function SearchExample(args: React.ComponentProps<typeof Table<Person>>) {
    const [query, setQuery] = useState('')
    const filtered = useMemo(() => {
        const term = query.toLowerCase()
        return people.filter((p) => p.name.toLowerCase().includes(term) || p.email.toLowerCase().includes(term))
    }, [query])
    return (
        <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
            <SearchBox
                aria-label="Search people"
                placeholder="Search people..."
                value={query}
                onChange={(_e, d) => setQuery(d.value)}
            />
            <Table {...args} data={filtered} showPageCount/>
        </div>
    )
}

/** A controlled search input filtering `data`, as the demo app does. The grid returns to page 1 when the data changes. */
export const Search: Story = {
    render: (args) => <SearchExample {...args}/>,
}

/** The rows-per-page select offers 5, 10, 20 and 50. `initialPageSize` only sets the first render. */
export const SmallPageSize: Story = {
    args: {initialPageSize: 5, showPageCount: true},
}

export const NoPageLength: Story = {
    name: 'Pagination without page length select',
    args: {showPageLength: false, initialPageSize: 5},
}

export const NoPageSelector: Story = {
    name: 'Pagination without page selector',
    args: {showPageSelector: false, initialPageSize: 5},
}

export const NoPagination: Story = {
    name: 'Without pagination',
    args: {showPagination: false, data: people.slice(0, 5)},
}

export const Empty: Story = {
    args: {data: []},
}

/** A spinner overlays the table. The current page, sorting and page size are kept. */
export const Loading: Story = {
    args: {loading: true},
}

const customColumns: GridColumnDef<Person>[] = [
    {
        accessorKey: 'name',
        header: 'Name',
        cell: ({row}) => <Text weight="semibold">{row.original.name}</Text>,
    },
    {
        accessorKey: 'role',
        header: 'Role',
        cell: ({row}) => <Badge appearance="tint" color="brand">{row.original.role}</Badge>,
    },
    {
        accessorKey: 'modified',
        header: 'Modified',
        cell: ({row}) => new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium', timeZone: 'UTC'}).format(new Date(row.original.modified)),
    },
]

/** Cells are rendered with the column's `cell` function, so any React content works. */
export const CustomCells: Story = {
    args: {columns: customColumns},
}

/** Rows become focusable and activate on click, Enter or Space. See the Actions panel. */
export const ClickableRows: Story = {
    args: {onRowClick: fn()},
}

/** Adds a checkbox column. Select-all covers the current page, and `onSelectionChange` receives every selected row. See the Actions panel. */
export const Selectable: Story = {
    args: {selectable: true, onSelectionChange: fn(), initialPageSize: 5},
}

/** With `getRowId`, selection follows each row's id, so it survives the data being reordered or refetched. */
export const SelectableWithRowIds: Story = {
    args: {selectable: true, onSelectionChange: fn(), initialPageSize: 5, getRowId: (row) => String(row.id)},
}

/** A Columns menu above the table shows and hides columns. The selection column is never listed. */
export const ColumnMenu: Story = {
    args: {showColumnMenu: true, selectable: true, initialPageSize: 5},
}

/** Drag the edge of a header, or Tab to its handle and use Left/Right Arrow. Columns stop at 180px and the table scrolls sideways when they no longer fit. The selection column stays fixed. */
export const ResizableColumns: Story = {
    args: {selectable: true, initialPageSize: 5},
}

const filterableColumns: GridColumnDef<Person>[] = columns.map((column) => ({...column, enableColumnFilter: true}))

/** Columns opt in with `enableColumnFilter: true`. Typing in a filter narrows the rows (case-insensitive "contains"), updates "Showing x of y rows" and returns to page 1. */
export const ColumnFilters: Story = {
    args: {columns: filterableColumns, showPageCount: true, initialPageSize: 5},
}

const SERVER_DELAY_MS = 600

/** Stands in for an API: sorts the whole data set, then returns one page of it and the total, after a delay. */
function fetchPage({pageIndex, pageSize}: PaginationState, sorting: SortingState): Promise<{rows: Person[]; total: number}> {
    const [sort] = sorting
    const sorted = sort
        ? [...people].sort((a, b) => String(a[sort.id as keyof Person]).localeCompare(String(b[sort.id as keyof Person])) * (sort.desc ? -1 : 1))
        : people
    const rows = sorted.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
    return new Promise((resolve) => setTimeout(() => resolve({rows, total: sorted.length}), SERVER_DELAY_MS))
}

function ServerSideExample(args: React.ComponentProps<typeof Table<Person>>) {
    const [pagination, setPagination] = useState<PaginationState>({pageIndex: 0, pageSize: 5})
    const [sorting, setSorting] = useState<SortingState>([])
    const [page, setPage] = useState<{key: string; rows: Person[]; total: number}>({key: '', rows: [], total: people.length})
    const key = JSON.stringify([pagination, sorting])
    const loading = page.key !== key

    useEffect(() => {
        let stale = false
        fetchPage(pagination, sorting).then((result) => {
            if (!stale) setPage({key, ...result})
        })
        return () => {
            stale = true
        }
    }, [key, pagination, sorting])

    return (
        <Table
            {...args}
            data={page.rows}
            rowCount={page.total}
            pagination={pagination}
            onPaginationChange={setPagination}
            sorting={sorting}
            onSortingChange={setSorting}
            loading={loading}
            getRowId={(row) => String(row.id)}
            selectable
            showPageCount
        />
    )
}

/** The consumer owns paging and sorting: `data` is one page, `rowCount` the server total, and changes come back through callbacks. Selection follows row ids across pages; the overlay shows while a page loads. */
export const ServerSide: Story = {
    render: (args) => <ServerSideExample {...args}/>,
}

const manyPeople = makePeople(50_000)

/**
 * `virtualize` renders only the rows in view, so 50,000 rows scroll smoothly. It replaces client-side pagination (there is no pager) and
 * keeps a sticky header, sorting, column filters, selection and Up/Down/Home/End navigation (rows are focusable with `onRowClick`).
 * Every row must be `rowHeight` tall.
 */
export const Virtualised: Story = {
    args: {data: manyPeople, virtualize: true, virtualHeight: 480, rowHeight: 44, selectable: true, onRowClick: fn(), getRowId: (row) => String(row.id)},
}

/**
 * `getSubRows` turns the table into a tree grid. The first column gets a chevron and indent, rows expose `aria-level` and
 * `aria-expanded`, and Right/Left Arrow expand and collapse the focused row (Left on a child moves to its parent).
 * Pages count top-level rows, sorting orders siblings, and a filter that matches a child keeps its parents visible. Pass `getRowId` so expansion survives data changes.
 */
export const TreeGrid: Story = {
    render: () => <Table<OrgNode> data={orgChart} columns={orgColumns} getSubRows={(node) => node.reports} getRowId={(node) => node.id}/>,
}

function TreeGridControlledExample() {
    const [expanded, setExpanded] = useState<ExpandedState>({})
    return (
        <>
            <div style={{display: 'flex', gap: 8, marginBottom: 8}}>
                <Button onClick={() => setExpanded(true)}>Expand all</Button>
                <Button onClick={() => setExpanded({})}>Collapse all</Button>
            </div>
            <Table<OrgNode>
                data={orgChart}
                columns={orgColumns}
                getSubRows={(node) => node.reports}
                getRowId={(node) => node.id}
                expanded={expanded}
                onExpandedChange={setExpanded}
            />
        </>
    )
}

/** The consumer owns the expanded state (`expanded` / `onExpandedChange`), so it can drive it from outside, here with Expand all and Collapse all. */
export const TreeGridControlled: Story = {
    render: () => <TreeGridControlledExample/>,
}

const activity = ['Updated profile', 'Reviewed a pull request', 'Joined a design critique', 'Closed three tickets']

/**
 * `renderRowDetail` adds a leading toggle column and shows a panel under the row when it is open (accordion style).
 * The toggle is a button with `aria-expanded` and `aria-controls`, and the panel can hold any content. Not available with `virtualize`.
 */
export const ExpandableRows: Story = {
    args: {
        initialPageSize: 5,
        getRowId: (row) => String(row.id),
        renderRowDetail: (row) => (
            <div style={{padding: 8}}>
                <Text weight="semibold">Recent activity for {row.original.name}</Text>
                <ul style={{margin: '4px 0 0', paddingInlineStart: 20}}>
                    {activity.map((item) => <li key={item}>{item}</li>)}
                </ul>
            </div>
        ),
    },
}

function GroupedExample() {
    const [groupBy, setGroupBy] = useState('role')
    return (
        <>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8}}>
                <label htmlFor="group-by">Group by</label>
                <Select id="group-by" value={groupBy} onChange={(e) => setGroupBy(e.target.value)}>
                    <option value="">None</option>
                    <option value="role">Role</option>
                </Select>
            </div>
            <Table<Person> data={people} columns={columns} getRowId={(row) => String(row.id)} grouping={groupBy ? [groupBy] : []} initialPageSize={5}/>
        </>
    )
}

/**
 * `grouping` gathers rows that share a value under an expandable group row showing the value and its row count. The grouped
 * column stays visible, group rows cannot be selected, and pages count group rows. Changing `grouping` collapses every group; an empty array shows a flat table.
 */
export const GroupedByColumn: Story = {
    render: () => <GroupedExample/>,
}

function BulkActionsExample() {
    const [rows, setRows] = useState(people)
    const [selected, setSelected] = useState<Person[]>([])
    return (
        <>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, minHeight: 32}}>
                <Text aria-live="polite">{selected.length} selected</Text>
                <Button
                    disabled={selected.length === 0}
                    onClick={() => {
                        const ids = new Set(selected.map((row) => row.id))
                        setRows((current) => current.filter((row) => !ids.has(row.id)))
                    }}
                >
                    Delete selected
                </Button>
            </div>
            <Table<Person>
                data={rows}
                columns={columns}
                selectable
                getRowId={(row) => String(row.id)}
                onSelectionChange={setSelected}
                initialPageSize={5}
            />
        </>
    )
}

/** `onSelectionChange` drives a bulk-action bar. Deleting rows works because `getRowId` ties the selection to row ids, so it follows the data. */
export const SelectionWithBulkActions: Story = {
    render: () => <BulkActionsExample/>,
}

function SelectionAcrossPagesExample() {
    const [pagination, setPagination] = useState<PaginationState>({pageIndex: 0, pageSize: 5})
    const [selected, setSelected] = useState<Person[]>([])
    const pageIds = new Set(people.slice(pagination.pageIndex * pagination.pageSize, (pagination.pageIndex + 1) * pagination.pageSize).map((row) => row.id))
    const onThisPage = selected.filter((row) => pageIds.has(row.id)).length
    return (
        <>
            <Text aria-live="polite" style={{display: 'block', marginBottom: 8}}>
                {selected.length} selected ({onThisPage} on this page)
            </Text>
            <Table<Person>
                data={people}
                columns={columns}
                selectable
                getRowId={(row) => String(row.id)}
                onSelectionChange={setSelected}
                pagination={pagination}
                onPaginationChange={setPagination}
            />
        </>
    )
}

/** Selection spans pages: the header checkbox covers the current page, and `onSelectionChange` receives every selected row, including those on other pages. */
export const SelectionAcrossPages: Story = {
    render: () => <SelectionAcrossPagesExample/>,
}

/** Use the Theme item in the toolbar to switch between light and dark for any story. This one starts dark. */
export const DarkTheme: Story = {
    globals: {theme: 'dark'},
}
