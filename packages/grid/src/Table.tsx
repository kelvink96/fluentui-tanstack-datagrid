import {
    Button,
    Checkbox,
    makeStyles,
    mergeClasses,
    Input,
    Menu,
    MenuItemCheckbox,
    MenuList,
    MenuPopover,
    MenuTrigger,
    Select,
    tokens,
    SpinButton,
    Spinner,
    Table as FluentTable,
    TableBody,
    TableCell,
    TableHeader,
    TableHeaderCell,
    TableProps as FluentTableProps,
    TableRow,
    Tag,
    Text
} from '@fluentui/react-components';
import {ArrowNextFilled, TableSettingsRegular, ArrowPreviousFilled, ChevronDownRegular, ChevronLeftFilled, ChevronRightFilled, ChevronRightRegular} from '@fluentui/react-icons';
import {useVirtualizer} from '@tanstack/react-virtual';
import {Fragment, memo, ReactElement, ReactNode, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState} from "react";

import {Cell, ColumnFiltersState, ColumnSizingState, ExpandedState, flexRender, Header, PaginationState, Row, RowData, RowSelectionState, SortingState, Table as TanStackTable, Updater, useTable} from '@tanstack/react-table';
import {Empty} from './Empty';
import {Flex} from './Flex';
import {gridFeatures, GridColumnDef, GridFeatures} from './gridFeatures';

/** Narrowest a column may get before the table scrolls horizontally instead of squeezing cells. */
const MIN_COLUMN_WIDTH_PX = 180;

/** Defaults for virtualised tables: the scrolling viewport, and the row height Fluent's medium size renders. */
const DEFAULT_VIRTUAL_HEIGHT_PX = 480;
const DEFAULT_ROW_HEIGHT_PX = 44;

/** Extra rows rendered above and below the viewport so fast scrolling does not show blanks. */
const VIRTUAL_OVERSCAN_ROWS = 8;

/** Pixels moved by one arrow key press on a resize handle. */
const KEYBOARD_RESIZE_STEP_PX = 10;

const SELECT_COLUMN_ID = 'select';
const SELECT_COLUMN_WIDTH_PX = 48;
/** Leading column holding the expand/collapse button of rows with a detail panel. Same fixed width as the selection column. */
const DETAIL_COLUMN_ID = 'detail-toggle';
const selectColumnStyle = {
    width: `${SELECT_COLUMN_WIDTH_PX}px`,
    minWidth: `${SELECT_COLUMN_WIDTH_PX}px`,
    maxWidth: `${SELECT_COLUMN_WIDTH_PX}px`
};

/** Fixed width for the selection column, the resized width for a resized column, and none (auto) otherwise. */
const columnStyle = (id: string, size: number, columnSizing: ColumnSizingState) => {
    if (id === SELECT_COLUMN_ID || id === DETAIL_COLUMN_ID) return selectColumnStyle;
    return columnSizing[id] === undefined ? undefined : {width: `${size}px`};
};

/** Readable column name for labels: the header when it is a string, otherwise the column id. */
const columnLabel = (column: {id: string; columnDef: {header?: unknown}}) =>
    typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id;

/**
 * Rows the select-all checkbox covers: the selectable rows on show, and in a tree only the top-level ones (children are
 * selected one by one). Group rows are never selectable. TanStack's own page selection helpers do not follow this rule.
 */
const selectAllRows = <TData extends RowData>(table: TanStackTable<GridFeatures, TData>) => {
    const tree = table.options.getSubRows !== undefined;
    return table.getRowModel().rows.filter((row) => row.getCanSelect() && (!tree || row.depth === 0));
};

const shallowEqual = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) return true;
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length
        && keys.every((key) => Object.is((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
};

const selectionColumn = <TData extends RowData>(): GridColumnDef<TData> => ({
    id: SELECT_COLUMN_ID,
    header: ({table}) => {
        const rows = selectAllRows(table);
        const selectedCount = rows.filter((row) => row.getIsSelected()).length;
        const allSelected = rows.length > 0 && selectedCount === rows.length;
        return (
            <Checkbox
                aria-label="Select all rows"
                checked={allSelected ? true : selectedCount > 0 ? 'mixed' : false}
                onChange={() => table.setRowSelection((old) => {
                    const next = {...old};
                    rows.forEach((row) => {
                        if (allSelected) delete next[row.id];
                        else next[row.id] = true;
                    });
                    return next;
                })}
            />
        );
    },
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    cell: ({row, table}) => (
        // Keeps a checkbox click from also counting as a row click.
        <span onClick={(e) => e.stopPropagation()}>
            <Checkbox
                aria-label={`Select row ${table.getRowModel().rows.indexOf(row) + 1}`}
                checked={row.getIsSelected()}
                onChange={row.getToggleSelectedHandler()}
            />
        </span>
    )
});

/** Text for screen readers only, used where a header has no visible text. */
const visuallyHidden = {
    position: 'absolute', width: 1, height: 1, margin: -1, padding: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0
} as const;

/** DOM id of a row's detail panel. Row ids come from consumers, so anything unsafe in an id is replaced. */
const detailRowId = (tableId: string, rowId: string) => `${tableId}-detail-${rowId.replace(/[^A-Za-z0-9_-]/g, '_')}`;

/** Column with a button that shows or hides the row's detail panel. `tableId` makes `aria-controls` unique per table. */
const detailToggleColumn = <TData extends RowData>(tableId: string): GridColumnDef<TData> => ({
    id: DETAIL_COLUMN_ID,
    header: () => <span style={visuallyHidden}>Details</span>,
    enableSorting: false,
    enableHiding: false,
    enableResizing: false,
    cell: ({row}) => {
        const expanded = row.getIsExpanded();
        const label = String(row.getAllCells().find((cell) => cell.column.id !== SELECT_COLUMN_ID && cell.column.id !== DETAIL_COLUMN_ID)?.getValue() ?? 'row');
        return (
            <Button
                appearance="transparent"
                size="small"
                icon={expanded ? <ChevronDownRegular/> : <ChevronRightRegular/>}
                aria-label={`${expanded ? 'Collapse' : 'Expand'} details for ${label}`}
                aria-expanded={expanded}
                aria-controls={detailRowId(tableId, row.id)}
                // Keeps a toggle click from also counting as a row click.
                onClick={(e) => {
                    e.stopPropagation();
                    row.toggleExpanded();
                }}
            />
        );
    }
});


type ExpansionProps = {getSubRows?: unknown; renderRowDetail?: unknown; grouping?: string[]};

/**
 * Tree grid, detail rows and grouping are mutually exclusive. The first one set, in that order, wins; warns in development.
 */
const useExpansionMode = ({getSubRows, renderRowDetail, grouping}: ExpansionProps): 'tree' | 'detail' | 'group' | undefined => {
    const requested = [getSubRows !== undefined, renderRowDetail !== undefined, Boolean(grouping?.length)];
    const conflict = requested.filter(Boolean).length > 1;
    useEffect(() => {
        if (conflict && import.meta.env?.DEV) {
            console.warn('Table: getSubRows, renderRowDetail and grouping are mutually exclusive; only the first of them that is set is used.');
        }
    }, [conflict]);
    if (requested[0]) return 'tree';
    if (requested[1]) return 'detail';
    return requested[2] ? 'group' : undefined;
};

const useStyles = makeStyles({
    expanderCell: {
        display: 'flex',
        alignItems: 'center',
        columnGap: tokens.spacingHorizontalXS
    },
    // Same width as the small transparent chevron button, so rows without children line up with their siblings.
    expanderSpacer: {
        display: 'inline-block',
        flexShrink: 0,
        width: '24px'
    },
    focusVisible: {
        '&:focus-visible': {
            outline: '2px solid var(--colorBrandForeground1)',
            outlineOffset: '2px'
        }
    },
    body: {
        position: 'relative'
    },
    headerContent: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        rowGap: '4px'
    },
    noMatches: {
        textAlign: 'center',
        paddingBlock: '16px'
    },
    headerCell: {
        position: 'relative'
    },
    resizeHandle: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        right: 0,
        width: '8px',
        cursor: 'col-resize',
        touchAction: 'none',
        userSelect: 'none',
        '&:hover, &:active': {
            backgroundColor: tokens.colorNeutralStroke1Hover
        },
        '&:focus-visible': {
            outline: `2px solid ${tokens.colorBrandForeground1}`,
            outlineOffset: '-2px'
        }
    },
    toolbar: {
        display: 'flex',
        justifyContent: 'flex-end',
        marginBottom: '8px'
    },
    scroller: {
        overflowX: 'auto'
    },
    virtualScroller: {
        overflowY: 'auto'
    },
    stickyHeader: {
        position: 'sticky',
        top: 0,
        zIndex: 1,
        backgroundColor: tokens.colorNeutralBackground1
    },
    bar: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        columnGap: '16px',
        rowGap: '8px'
    },
    group: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: '8px',
        rowGap: '4px'
    },
    pageInput: {
        width: '96px',
        flexShrink: 0
    },
    loadingOverlay: {
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: tokens.colorNeutralBackgroundAlpha2
    }
});

export type TableProps<TData extends RowData> = Omit<FluentTableProps, 'children'> & {
    data: TData[];
    columns: GridColumnDef<TData>[];
    /** Show the previous/next/first/last page buttons. Defaults to `true`. */
    showPagination?: boolean;
    /** Show the "Showing x of y rows" tag. Defaults to `false`. */
    showPageCount?: boolean;
    /** Show the rows per page select. Defaults to `true`. */
    showPageLength?: boolean;
    /** Show the "Page x of y" text and the "Go to page" input. Defaults to `true`. */
    showPageSelector?: boolean;
    /** Rows per page on first render. Later changes are made by the user with the page size select. Defaults to 10. */
    initialPageSize?: number;
    /** Overlays a spinner on the table. The current page, sorting and page size are kept. */
    loading?: boolean;
    /** Called when a row is clicked, or activated with Enter/Space. Rows are only focusable when set. */
    onRowClick?: (row: Row<GridFeatures, TData>) => void;
    /** Adds a checkbox column for selecting rows. Defaults to `false`. */
    selectable?: boolean;
    /**
     * Called with the data of all selected rows whenever the selection changes, including rows on other pages.
     * The select-all checkbox only covers the current page. The selection is cleared (and this called with `[]`)
     * when the number of rows changes. Only used with `selectable`.
     */
    onSelectionChange?: (rows: TData[]) => void;
    /**
     * Returns a stable id for a row. Selection then follows the row rather than its position in `data`, so it
     * survives the data being reordered or refetched, and `onSelectionChange` is called with the selected rows of
     * the new data. Without it, rows are identified by their index and the selection is cleared when the row
     * count changes. Only used with `selectable`.
     */
    getRowId?: (row: TData, index: number) => string;
    /** Shows a "Columns" menu above the table for showing and hiding columns. Defaults to `false`. */
    showColumnMenu?: boolean;
    /**
     * Total number of rows on the server. Setting it turns on server-side mode: `data` is taken to be the current
     * page only, and the table neither slices it into pages nor sorts it. The page count, "Showing x of y rows"
     * and the navigation buttons use this total. Column filters still apply, client-side, to the rows on the current page.
     */
    rowCount?: number;
    /** Current page and page size. Makes them controlled; without it the table keeps track of them itself. */
    pagination?: PaginationState;
    /** Called with the new page and page size when the user changes either. */
    onPaginationChange?: (pagination: PaginationState) => void;
    /** Current sorting. Makes it controlled; without it the table keeps track of it itself. */
    sorting?: SortingState;
    /**
     * Called with the new sorting when the user clicks a sortable header. In server-side mode the table also asks
     * (through `onPaginationChange`) to return to the first page.
     */
    onSortingChange?: (sorting: SortingState) => void;
    /**
     * Renders only the rows in view, so tens of thousands of rows stay fast. The table scrolls inside a box of
     * `virtualHeight` with a sticky header. Without `rowCount` this replaces client-side pagination: there is no
     * pager and every row (after sorting and filtering) is reachable by scrolling. With `rowCount` (server-side
     * mode) the pager stays, and the current page is virtualised. Rows must be `rowHeight` tall. Defaults to `false`.
     */
    virtualize?: boolean;
    /** Height in pixels of the scrolling area when `virtualize` is set. Defaults to 480. */
    virtualHeight?: number;
    /** Height in pixels of every row when `virtualize` is set. Defaults to 44, the height of a medium Fluent row. */
    rowHeight?: number;
    /**
     * Returns the children of a row, which turns the table into a tree grid: the first data column gets an
     * expand/collapse chevron and indent, and rows expose `aria-level` and `aria-expanded`. Pages count top-level
     * rows, so children stay on the page of their parent. A filter that matches a child keeps its parents visible,
     * expanded. Pass `getRowId` so expansion and selection survive the data being replaced.
     */
    getSubRows?: (row: TData) => TData[] | undefined;
    /**
     * Renders a panel under a row, opened by a toggle button in a leading column (accordion style). Cannot be
     * combined with `getSubRows` (the tree wins) and is ignored with `virtualize`, which needs rows of one height.
     */
    renderRowDetail?: (row: Row<GridFeatures, TData>) => ReactNode;
    /**
     * Ids of the columns to group rows by, outermost first. Rows with the same value are gathered under an expandable
     * group row showing the value and the number of rows (`Engineering (12)`); the grouped column stays visible.
     * Group rows cannot be selected, and pages count group rows. Changing `grouping` collapses every group.
     * Cannot be combined with `getSubRows` or `renderRowDetail`, which win over it. An empty array means no grouping.
     */
    grouping?: string[];
    /** Which rows are expanded, keyed by row id (`true` for all). Makes expansion controlled. */
    expanded?: ExpandedState;
    /** Called with the new expanded state when the user expands or collapses a row. */
    onExpandedChange?: (expanded: ExpandedState) => void;
    /** Expand every row on first render. Later changes are the user's, or the consumer's through `expanded`. */
    defaultExpanded?: boolean;
};

type ResizeHandleProps<TData extends RowData> = {
    header: Header<GridFeatures, TData>;
    table: TanStackTable<GridFeatures, TData>;
    label: string;
    columnSizing: ColumnSizingState;
};

/** Separator on a header's trailing edge: drag it with the pointer, or focus it and use the left/right arrow keys. */
const ColumnResizeHandle = <TData extends RowData>({header, table, label, columnSizing}: ResizeHandleProps<TData>): ReactElement => {
    const styles = useStyles();
    const {column} = header;

    // Until a column is resized its width is left to the browser, so pin the width it has on screen first.
    // Otherwise the column would jump to its default size on the first drag.
    const pinRenderedWidth = (target: HTMLElement) => {
        const rendered = target.closest('th')?.getBoundingClientRect().width;
        if (rendered && columnSizing[column.id] === undefined) {
            table.setColumnSizing((old) => ({...old, [column.id]: rendered}));
        }
    };

    const startDrag = header.getResizeHandler();

    return (
        <div
            role="separator"
            aria-orientation="vertical"
            aria-label={`Resize ${label} column`}
            aria-valuenow={Math.round(column.getSize())}
            aria-valuemin={column.columnDef.minSize}
            aria-valuemax={column.columnDef.maxSize}
            tabIndex={0}
            className={styles.resizeHandle}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => {
                pinRenderedWidth(e.currentTarget);
                startDrag(e);
            }}
            onTouchStart={(e) => {
                pinRenderedWidth(e.currentTarget);
                startDrag(e);
            }}
            onKeyDown={(e) => {
                const direction = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
                if (!direction) return;
                e.preventDefault();
                pinRenderedWidth(e.currentTarget);
                const size = Math.max(
                    column.columnDef.minSize ?? 0,
                    column.getSize() + direction * KEYBOARD_RESIZE_STEP_PX
                );
                table.setColumnSizing((old) => ({...old, [column.id]: size}));
            }}
        />
    );
};

type TableRowProps<TData extends RowData> = {
    row: Row<GridFeatures, TData>;
    onClick?: (row: Row<GridFeatures, TData>) => void;
    /** Position in the full row list, which with virtualisation is not the position in the DOM. */
    index: number;
    /** Fixed row height in pixels when virtualised, so the spacer rows add up to the right scroll height. */
    height?: number;
    /** `undefined` when rows are not selectable. Passed down so the memoized row re-renders when it changes. */
    selected?: boolean;
    /** Passed down so the memoized row re-renders when columns are shown or hidden. */
    cells: Cell<GridFeatures, TData>[];
    /** Passed down so the memoized row re-renders when a column is resized. */
    columnSizing: ColumnSizingState;
    /** Set in tree mode. `expanded` is `undefined` for rows without children. Passed down so the memoized row re-renders. */
    tree?: {expanded: boolean | undefined; locked: boolean; posInSet: number; setSize: number};
    /** Whether the row's detail panel is open. Passed down so the memoized row (and its toggle) re-renders. */
    detailExpanded?: boolean;
};

const NO_GROUPING: string[] = [];

/** Indent in pixels per level of a tree row. */
const TREE_INDENT_PX = 20;

type ExpanderCellProps<TData extends RowData> = {
    row: Row<GridFeatures, TData>;
    label: string;
    expanded: boolean | undefined;
    /** While a filter is active every match is shown expanded, so toggling would change nothing the user can see. */
    locked: boolean;
    children: React.ReactNode;
};

/** Chevron and indent in front of a tree row's first data cell. Rows without children get a spacer so text lines up. */
const ExpanderCell = <TData extends RowData>({row, label, expanded, locked, children}: ExpanderCellProps<TData>): ReactElement => {
    const styles = useStyles();
    return (
        <div className={styles.expanderCell} style={{paddingInlineStart: `${row.depth * TREE_INDENT_PX}px`}}>
            {expanded === undefined ? (
                <span className={styles.expanderSpacer}/>
            ) : (
                <Button
                    appearance="transparent"
                    size="small"
                    icon={expanded ? <ChevronDownRegular/> : <ChevronRightRegular/>}
                    aria-label={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
                    disabled={locked}
                    // Keeps a chevron click from also counting as a row click.
                    onClick={(e) => {
                        e.stopPropagation();
                        row.toggleExpanded();
                    }}
                />
            )}
            {children}
        </div>
    );
};

/** Empty row standing in for the rows that are not rendered, so the scroll height and thumb stay right. */
const SpacerRow = ({height, colSpan}: {height: number; colSpan: number}): ReactElement => (
    <tr aria-hidden="true" style={{height}}>
        <td colSpan={colSpan} style={{padding: 0, border: 'none'}}/>
    </tr>
);

const TableDataRow = <TData extends RowData>({row, onClick, index, height, selected, cells, columnSizing, tree}: TableRowProps<TData>): ReactElement => {
    const styles = useStyles();
    const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTableRowElement>) => {
        // Ignore keys pressed on controls inside the row (buttons, menus, ...).
        if (e.target !== e.currentTarget) return;
        if (tree && e.key === 'ArrowRight' && tree.expanded === false && !tree.locked) {
            e.preventDefault();
            row.toggleExpanded(true);
        } else if (tree && e.key === 'ArrowLeft') {
            e.preventDefault();
            if (tree.expanded && !tree.locked) {
                row.toggleExpanded(false);
            } else if (row.parentId !== undefined) {
                const parent = Array.from(e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('tr[data-row-id]') ?? [])
                    .find((el) => el.dataset.rowId === row.parentId);
                parent?.focus();
            }
        } else if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick(row);
        }
    }, [onClick, row, tree]);

    // Tree rows are focusable so they can be expanded from the keyboard.
    const interactive = Boolean(onClick || tree);
    const expanderCellId = tree ? cells.find((cell) => cell.column.id !== SELECT_COLUMN_ID)?.id : undefined;

    return (
        <TableRow
            style={{borderBottom: 'none', marginBottom: '10px', height}}
            onClick={onClick ? () => onClick(row) : undefined}
            onKeyDown={interactive ? handleKeyDown : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-rowindex={index + 1}
            aria-selected={selected}
            aria-level={tree ? row.depth + 1 : undefined}
            aria-expanded={tree?.expanded}
            aria-posinset={tree?.posInSet}
            aria-setsize={tree?.setSize}
            data-row-id={tree ? row.id : undefined}
            className={interactive ? styles.focusVisible : undefined}
        >
            {tree && row.getIsGrouped() ? (
                <>
                    {/* Group rows span every data column; the selection column is left empty. */}
                    {cells[0]?.column.id === SELECT_COLUMN_ID && <TableCell aria-colindex={1} style={selectColumnStyle}/>}
                    <TableCell colSpan={cells.length - (cells[0]?.column.id === SELECT_COLUMN_ID ? 1 : 0)}>
                        <ExpanderCell row={row} label={String(row.groupingValue)} expanded={tree.expanded} locked={tree.locked}>
                            {`${String(row.groupingValue)} (${row.getLeafRows().length})`}
                        </ExpanderCell>
                    </TableCell>
                </>
            ) : cells.map((cell, cellIndex) => {
                const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                return (
                    <TableCell
                        key={cell.id}
                        aria-colindex={cellIndex + 1}
                        style={columnStyle(cell.column.id, cell.column.getSize(), columnSizing)}
                    >
                        {tree && cell.id === expanderCellId ? (
                            <ExpanderCell row={row} label={String(cell.getValue() ?? 'row')} expanded={tree.expanded} locked={tree.locked}>
                                {content}
                            </ExpanderCell>
                        ) : content}
                    </TableCell>
                );
            })}
        </TableRow>
    );
};

// Default shallow comparison: TanStack creates a new row object when the data changes,
// so rows re-render when needed without serialising their contents.
const MemoizedTableRow = memo(TableDataRow) as typeof TableDataRow;

export const Table = <TData extends RowData>(props: TableProps<TData>): ReactElement => {
    const {
        columns,
        data,
        showPageCount,
        showPageLength = true,
        showPageSelector = true,
        showPagination = true,
        initialPageSize,
        loading,
        onRowClick,
        selectable = false,
        onSelectionChange,
        getRowId,
        showColumnMenu = false,
        rowCount,
        pagination: controlledPagination,
        onPaginationChange,
        sorting: controlledSorting,
        onSortingChange,
        virtualize = false,
        virtualHeight = DEFAULT_VIRTUAL_HEIGHT_PX,
        rowHeight = DEFAULT_ROW_HEIGHT_PX,
        getSubRows: requestedSubRows,
        renderRowDetail,
        grouping,
        expanded: controlledExpanded,
        onExpandedChange,
        defaultExpanded = false,
        ...others
    } = props;
    const serverSide = rowCount !== undefined;

    const [ownPagination, setOwnPagination] = useState<PaginationState>({
        pageIndex: 0,
        pageSize: initialPageSize ?? 10
    });
    const [ownSorting, setOwnSorting] = useState<SortingState>([]);
    const pagination = controlledPagination ?? ownPagination;
    const sorting = controlledSorting ?? ownSorting;
    const {pageIndex} = pagination;
    // Rows on later pages continue the numbering of the pages before them, so aria-rowindex agrees with aria-rowcount.
    // A client-side virtualised table has no pages: its rows are the whole list.
    const rowIndexOffset = virtualize && !serverSide ? 0 : pageIndex * pagination.pageSize;

    const setPagination = (updater: Updater<PaginationState>) => {
        const next = typeof updater === 'function' ? updater(pagination) : updater;
        setOwnPagination(next);
        onPaginationChange?.(next);
    };

    const handleSortingChange = (updater: Updater<SortingState>) => {
        const next = typeof updater === 'function' ? updater(sorting) : updater;
        setOwnSorting(next);
        onSortingChange?.(next);
        // The rows on page n of the old order are not those of page n of the new one.
        if (serverSide && pageIndex !== 0) setPagination((p) => ({...p, pageIndex: 0}));
    };

    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

    const mode = useExpansionMode({getSubRows: requestedSubRows, renderRowDetail, grouping});
    const treeMode = mode === 'tree';
    const groupMode = mode === 'group';
    // Both nest rows under rows that expand, so they share the treegrid role, levels and keyboard handling.
    const hierarchical = treeMode || groupMode;
    const groupedBy = groupMode ? grouping! : NO_GROUPING;
    const getSubRows = treeMode ? requestedSubRows : undefined;
    // Rows of a detail panel have to be one height for the virtualiser, so they are not offered with it.
    const detailMode = mode === 'detail' && !virtualize;
    const tableId = useId();
    const [ownExpanded, setOwnExpanded] = useState<ExpandedState>(defaultExpanded ? true : {});
    const expanded = controlledExpanded ?? ownExpanded;
    const handleExpandedChange = (updater: Updater<ExpandedState>) => {
        const next = typeof updater === 'function' ? updater(expanded) : updater;
        setOwnExpanded(next);
        onExpandedChange?.(next);
    };
    // Filters are held here, not inside the table, because a tree that is being filtered shows its matches expanded.
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const filteringTree = hierarchical && columnFilters.length > 0;

    // Groups that were open are not the groups of another grouping.
    const groupingKey = JSON.stringify(groupedBy);
    const [prevGroupingKey, setPrevGroupingKey] = useState(groupingKey);
    if (prevGroupingKey !== groupingKey) {
        setPrevGroupingKey(groupingKey);
        setOwnExpanded({});
    }
    // The consumer is told too, which matters when it controls `expanded`. Not on first render.
    const reportedGroupingKey = useRef(groupingKey);
    useEffect(() => {
        if (reportedGroupingKey.current === groupingKey) return;
        reportedGroupingKey.current = groupingKey;
        onExpandedChange?.({});
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of grouping matters
    }, [groupingKey]);

    // Go back to the first page when the data set changes (e.g. after searching),
    // otherwise the user can be left on a page that no longer exists.
    const [prevDataLength, setPrevDataLength] = useState(data.length);
    if (prevDataLength !== data.length) {
        setPrevDataLength(data.length);
        // In server-side mode the length of `data` is just the size of the page that arrived.
        if (!serverSide) {
            setPagination((p) => ({...p, pageIndex: 0}));
            // Without getRowId, row ids are positions in `data`, so a selection no longer points at the same rows.
            if (!getRowId) setRowSelection({});
            // Likewise for expansion, which is held here and so is not reset by the table itself.
            if (!getRowId && hierarchical) setOwnExpanded({});
        }
    }

    // Server-side without getRowId, row ids are positions within the page, so a selection made on one page or
    // sort order would point at different rows on the next.
    const pageSortKey = `${pageIndex}:${JSON.stringify(sorting)}`;
    const [prevPageSortKey, setPrevPageSortKey] = useState(pageSortKey);
    if (prevPageSortKey !== pageSortKey) {
        setPrevPageSortKey(pageSortKey);
        if (serverSide && !getRowId) setRowSelection({});
    }

    const onSelectionChangeRef = useRef(onSelectionChange);
    useEffect(() => {
        onSelectionChangeRef.current = onSelectionChange;
    });

    // Server-side mode only sees one page of rows at a time, so remember each row seen to report selected rows
    // that are on other pages.
    const knownRows = useRef(new Map<string, TData>());
    const selectedEntries = (selection: RowSelectionState): [string, TData][] => {
        // Every row, including the children of tree rows, which are not in `rows`.
        const coreRows = table.getCoreRowModel().flatRows;
        if (!serverSide) return coreRows.filter((row) => selection[row.id]).map((row) => [row.id, row.original]);
        coreRows.forEach((row) => knownRows.current.set(row.id, row.original));
        // Rows that are neither on this page nor selected can never be reported, so do not keep them.
        const onPage = new Set(coreRows.map((row) => row.id));
        knownRows.current.forEach((_row, id) => {
            if (!onPage.has(id) && !selection[id]) knownRows.current.delete(id);
        });
        return Object.keys(selection)
            .filter((id) => selection[id] && knownRows.current.has(id))
            .map((id) => [id, knownRows.current.get(id) as TData]);
    };

    const handleRowSelectionChange = (updater: Updater<RowSelectionState>) => {
        const next = typeof updater === 'function' ? updater(rowSelection) : updater;
        setRowSelection(next);
    };

    const allColumns = useMemo<GridColumnDef<TData>[]>(
        () => {
            // Every data column starts at, and may not shrink below, the minimum width, and has no filter unless it opts in.
            const sized = columns.map((column) => ({
                size: MIN_COLUMN_WIDTH_PX,
                minSize: MIN_COLUMN_WIDTH_PX,
                enableColumnFilter: false,
                filterFn: 'includesString' as const,
                ...column
            }));
            const leading: GridColumnDef<TData>[] = [
                ...(selectable ? [selectionColumn<TData>()] : []),
                ...(detailMode ? [detailToggleColumn<TData>(tableId)] : [])
            ];
            return [...leading, ...sized];
        },
        [selectable, detailMode, tableId, columns]
    );

    const regionRef = useRef<HTMLDivElement>(null);
    // Row (index in the full list) to focus once it has been scrolled into the rendered window.
    const pendingFocusIndex = useRef<number | null>(null);

    const table = useTable({
        features: gridFeatures,
        data,
        columns: allColumns,
        getRowId,
        onPaginationChange: setPagination,
        onSortingChange: handleSortingChange,
        onRowSelectionChange: handleRowSelectionChange,
        onExpandedChange: handleExpandedChange,
        onColumnFiltersChange: setColumnFilters,
        getSubRows,
        getRowCanExpand: detailMode ? () => true : undefined,
        // Expansion is reset here (on a grouping change, or a changed row count without getRowId) and nowhere else.
        // TanStack would also reset it, and tell the consumer, whenever `data` is a new array or a filter changes.
        autoResetExpanded: false,
        // Rows of a tree are selected one by one, and a group row is only a heading.
        enableSubRowSelection: false,
        enableRowSelection: (row) => !row.getIsGrouped(),
        // Leave the grouped column where the consumer put it, rather than moving it to the front.
        groupedColumnMode: false,
        // Pages count top-level rows, so a parent never ends up on a different page from its children.
        paginateExpandedRows: false,
        // Keep the parents of matching children, so a match is never shown without its context.
        filterFromLeafRows: true,
        // With client-side pagination the row count is calculated; the server provides it otherwise.
        // Virtualised client-side tables show every row, so there is no page to slice.
        manualPagination: serverSide || virtualize,
        manualSorting: serverSide,
        rowCount,
        state: {
            pagination,
            sorting,
            rowSelection,
            columnFilters,
            grouping: groupedBy,
            expanded: filteringTree ? true : expanded
        }
        // autoResetPageIndex: false, // turn off page index reset when sorting or filtering
    });

    // If the server total (or the page size) shrinks below the current page, ask for the last page that exists.
    const lastPageIndex = serverSide ? Math.max(Math.ceil(rowCount / pagination.pageSize) - 1, 0) : 0;
    useEffect(() => {
        if (serverSide && pagination.pageIndex > lastPageIndex) {
            setPagination((p) => ({...p, pageIndex: lastPageIndex}));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the page position and the last page matter
    }, [serverSide, pagination.pageIndex, lastPageIndex]);

    // Tell the consumer which rows are selected, but only when that has changed (a different set of rows, or a
    // row whose fields changed). Comparing by value, not by data reference, means a consumer that passes a new
    // array each render cannot trigger an update loop.
    const lastReported = useRef<[string, TData][]>([]);
    useEffect(() => {
        const entries = selectable ? selectedEntries(rowSelection) : [];
        const last = lastReported.current;
        const unchanged = entries.length === last.length
            && entries.every(([id, row], i) => id === last[i][0] && shallowEqual(row, last[i][1]));
        if (unchanged) return;
        lastReported.current = entries;
        onSelectionChangeRef.current?.(entries.map(([, row]) => row));
    });

    // v9 caches header groups and row models internally and re-renders on state change
    const headerGroups = table.getHeaderGroups();
    const rows = table.getRowModel().rows;

    const styles = useStyles();

    // Expanded children are rows too, so they count towards aria-rowcount. Virtualised, TanStack's row count already
    // includes them, so the top-level rows are counted from the list instead.
    const shownChildren = hierarchical ? rows.filter((row) => row.depth > 0).length : 0;
    const topLevelCount = hierarchical && virtualize && !serverSide ? rows.length - shownChildren : table.getRowCount();

    // aria-posinset / aria-setsize of each rendered row among its siblings.
    const siblingInfo = useMemo(() => {
        if (!hierarchical) return undefined;
        const seen = new Map<string | undefined, number>();
        const info = new Map<string, {posInSet: number; setSize: number}>();
        rows.forEach((row) => {
            const position = (seen.get(row.parentId) ?? 0) + 1;
            seen.set(row.parentId, position);
            info.set(row.id, row.depth === 0
                ? {posInSet: rowIndexOffset + position, setSize: topLevelCount}
                : {posInSet: position, setSize: row.getParentRow()?.subRows.length ?? position});
        });
        return info;
    }, [hierarchical, rows, topLevelCount, rowIndexOffset]);

    const scrollerRef = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line react-hooks/incompatible-library -- the component is not memoised by the compiler, which is what the virtualiser requires
    const virtualizer = useVirtualizer({
        count: rows.length,
        getScrollElement: () => scrollerRef.current,
        estimateSize: () => rowHeight,
        overscan: VIRTUAL_OVERSCAN_ROWS,
        enabled: virtualize
    });
    const virtualItems = virtualize ? virtualizer.getVirtualItems() : [];
    const renderedIndexes = virtualize ? virtualItems.map((item) => item.index) : rows.map((_, index) => index);
    const openDetailCount = detailMode ? renderedIndexes.filter((index) => rows[index].getIsExpanded()).length : 0;
    // Open detail panels among the rows rendered so far, while the rows are being rendered.
    let detailRowsBefore = 0;
    const spaceAbove = virtualItems[0]?.start ?? 0;
    const spaceBelow = virtualizer.getTotalSize() - (virtualItems[virtualItems.length - 1]?.end ?? 0);

    const showPager = serverSide || !virtualize;

    // With virtualisation the rows in the DOM are only a window onto the list, so Up/Down/Home/End work on
    // positions in the full list and scroll the target into the window before it is focused.
    const handleTableKeyDown = (e: React.KeyboardEvent) => {
        // Only react to keys pressed on one of this table's own rows, never on
        // controls such as the page size select or the "Go to page" spin button.
        const domRows = Array.from(regionRef.current?.querySelectorAll<HTMLElement>('tbody tr[tabindex="0"]') ?? []);
        const domIndex = domRows.indexOf(e.target as HTMLElement);
        if (domIndex === -1) return;

        const last = virtualize ? rows.length - 1 : domRows.length - 1;
        const current = virtualize ? Number((e.target as HTMLElement).getAttribute('aria-rowindex')) - 1 - rowIndexOffset : domIndex;
        let target: number;
        switch (e.key) {
            case 'ArrowDown':
                target = Math.min(current + 1, last);
                break;
            case 'ArrowUp':
                target = Math.max(current - 1, 0);
                break;
            case 'Home':
                target = 0;
                break;
            case 'End':
                target = last;
                break;
            default:
                return;
        }
        e.preventDefault();
        if (!virtualize) {
            domRows[target]?.focus();
            return;
        }
        pendingFocusIndex.current = target;
        virtualizer.scrollToIndex(target);
        focusPendingRow();
    };

    const focusPendingRow = () => {
        if (pendingFocusIndex.current === null) return;
        const row = regionRef.current?.querySelector<HTMLElement>(`tbody tr[aria-rowindex="${pendingFocusIndex.current + 1 + rowIndexOffset}"]`);
        if (!row) return;
        pendingFocusIndex.current = null;
        row.focus();
    };
    // Focus the row once the scroll has rendered it. If this pass did not render it, it is not coming, so forget
    // the request rather than focusing the row whenever it next happens to render.
    useLayoutEffect(() => {
        focusPendingRow();
        pendingFocusIndex.current = null;
    });
    const visibleColumnCount = table.getVisibleLeafColumns().length;
    const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide());
    const columnSizing = table.state.columnSizing;
    const minTableWidth = table.getVisibleLeafColumns()
        .reduce((sum, column) => sum + (column.id === SELECT_COLUMN_ID || column.id === DETAIL_COLUMN_ID ? SELECT_COLUMN_WIDTH_PX : column.getSize()), 0);

    // A server-side page can legitimately have no rows (for example while the next one loads).
    const isEmpty = serverSide ? rowCount === 0 : data.length === 0;
    if (isEmpty && !loading) {
        return <Empty aria-label="No data available"/>;
    }

    return (
        <div
            ref={regionRef}
            role="region"
            aria-label="Data table with pagination"
            onKeyDown={handleTableKeyDown}
        >
            {showColumnMenu && (
                <div className={styles.toolbar}>
                    <Menu
                        checkedValues={{visible: hideableColumns.filter((c) => c.getIsVisible()).map((c) => c.id)}}
                        onCheckedValueChange={(_e, {checkedItems}) => {
                            hideableColumns.forEach((column) => {
                                const visible = checkedItems.includes(column.id);
                                column.toggleVisibility(visible);
                                // A hidden column has no filter input, so its filter could not be changed or seen.
                                if (!visible) column.setFilterValue(undefined);
                            });
                        }}
                    >
                        <MenuTrigger disableButtonEnhancement>
                            <Button appearance="subtle" icon={<TableSettingsRegular/>}>Columns</Button>
                        </MenuTrigger>
                        <MenuPopover>
                            <MenuList>
                                {hideableColumns.map((column) => (
                                    <MenuItemCheckbox key={column.id} name="visible" value={column.id}>
                                        {typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id}
                                    </MenuItemCheckbox>
                                ))}
                            </MenuList>
                        </MenuPopover>
                    </Menu>
                </div>
            )}
            <div className={styles.body}>
                <div
                    ref={scrollerRef}
                    className={mergeClasses(styles.scroller, virtualize && styles.virtualScroller)}
                    style={virtualize ? {maxHeight: `${virtualHeight}px`} : undefined}
                    data-virtual-scroller={virtualize ? '' : undefined}
                >
                <FluentTable
                    {...others}
                    style={{minWidth: `${minTableWidth}px`, ...others.style}}
                    aria-rowcount={topLevelCount + headerGroups.length + openDetailCount + shownChildren}
                    aria-colcount={visibleColumnCount}
                    aria-busy={loading}
                    role={hierarchical ? 'treegrid' : others.role}
                >
                    <TableHeader className={virtualize ? styles.stickyHeader : undefined}>
                        {headerGroups.map((headerGroup) => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map((header) => (
                                    (
                                        <TableHeaderCell
                                            key={header.id}
                                            colSpan={header.colSpan}
                                            style={columnStyle(header.column.id, header.column.getSize(), columnSizing)}
                                            className={mergeClasses(styles.headerCell, header.column.getCanSort() && 'table-header-button')}
                                            aria-sort={header.column.getIsSorted() ?
                                                header.column.getIsSorted() === 'asc' ? 'ascending' : 'descending'
                                                : 'none'
                                            }
                                        >
                                            <div className={styles.headerContent}>
                                            {header.column.getCanSort() ? (
                                                <Button
                                                    appearance="transparent"
                                                    size="small"
                                                    onClick={header.column.getToggleSortingHandler()}
                                                    style={{width: '100%', justifyContent: 'flex-start', fontWeight: 600}}
                                                >
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                </Button>
                                            ) : (
                                                <Text weight="semibold" style={{width: '100%'}}>
                                                    {flexRender(header.column.columnDef.header, header.getContext())}
                                                </Text>
                                            )}
                                            {header.column.getCanFilter() && (
                                                <Input
                                                    size="small"
                                                    aria-label={`Filter ${columnLabel(header.column)}`}
                                                    placeholder="Filter"
                                                    value={String(header.column.getFilterValue() ?? '')}
                                                    onChange={(_e, d) => header.column.setFilterValue(d.value || undefined)}
                                                />
                                            )}
                                            </div>
                                            {header.column.getCanResize() && (
                                                <ColumnResizeHandle
                                                    header={header}
                                                    table={table}
                                                    columnSizing={columnSizing}
                                                    label={columnLabel(header.column)}
                                                />
                                            )}
                                        </TableHeaderCell>
                                    )
                                ))}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {virtualize && spaceAbove > 0 && <SpacerRow height={spaceAbove} colSpan={visibleColumnCount}/>}
                        {renderedIndexes.map((index) => {
                            const row = rows[index];
                            const detailOpen = detailMode && row.getIsExpanded();
                            // Detail rows are rows too, so every row after one is pushed down in aria-rowindex.
                            const rowIndex = index + detailRowsBefore + rowIndexOffset;
                            if (detailOpen) detailRowsBefore += 1;
                            return (
                                <Fragment key={row.id}>
                                <MemoizedTableRow
                                    row={row}
                                    index={rowIndex}
                                    detailExpanded={detailMode ? detailOpen : undefined}
                                    height={virtualize ? rowHeight : undefined}
                                    onClick={onRowClick}
                                    selected={selectable ? row.getIsSelected() : undefined}
                                    tree={hierarchical ? {
                                        expanded: row.getCanExpand() ? row.getIsExpanded() : undefined,
                                        locked: filteringTree,
                                        ...siblingInfo!.get(row.id)!
                                    } : undefined}
                                    cells={row.getVisibleCells()}
                                    columnSizing={columnSizing}
                                />
                                {detailOpen && (
                                    <TableRow id={detailRowId(tableId, row.id)} aria-rowindex={rowIndex + 2}>
                                        <TableCell colSpan={visibleColumnCount}>{renderRowDetail?.(row)}</TableCell>
                                    </TableRow>
                                )}
                                </Fragment>
                            );
                        })}
                        {virtualize && spaceBelow > 0 && <SpacerRow height={spaceBelow} colSpan={visibleColumnCount}/>}
                        {rows.length === 0 && !loading && table.state.columnFilters.length > 0 && (
                            <TableRow>
                                <TableCell colSpan={visibleColumnCount} className={styles.noMatches}>
                                    <Text>No matching rows.</Text>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </FluentTable>
                </div>
                {loading && (
                    <div className={styles.loadingOverlay}>
                        <Spinner label="Loading table data"/>
                    </div>
                )}
            </div>
            <br/>
            {!isEmpty && showPager && (
                <div
                    role="complementary"
                    aria-label="Table information and controls"
                >
                    <nav
                        role="navigation"
                        aria-label="Pagination"
                    >
                        <div className={styles.bar}>
                            {showPageCount && (
                                <Tag>
                                    Showing {rows.filter((row) => row.depth === 0).length.toLocaleString()} of{' '}
                                    {table.getRowCount().toLocaleString()} rows
                                </Tag>
                            )}
                            {showPageSelector && (
                                <div className={styles.group}>
                                    <Flex>
                                        <div>Page</div>
                                        <Text weight="semibold">
                                            {table.state.pagination.pageIndex + 1} of{' '}
                                            {table.getPageCount().toLocaleString()}
                                        </Text>
                                    </Flex>
                                    <Flex wrap="nowrap">
                                        Go to page:
                                        <SpinButton
                                            aria-label="Go to page"
                                            min={1}
                                            max={table.getPageCount()}
                                            value={table.state.pagination.pageIndex + 1}
                                            onChange={(_ev, data) => {
                                                // Empty or non-numeric input is ignored; out of range values are clamped.
                                                // While typing Fluent only reports `displayValue`.
                                                const requested = data.value ?? (data.displayValue ? Number(data.displayValue) : NaN);
                                                if (Number.isNaN(requested)) return;
                                                const lastPage = Math.max(table.getPageCount(), 1);
                                                table.setPageIndex(Math.min(Math.max(Math.trunc(requested), 1), lastPage) - 1);
                                            }}
                                            className={styles.pageInput}
                                        />
                                    </Flex>
                                </div>
                            )}
                            <div className={styles.group}>
                                {showPageLength && (
                                    <Flex>
                                        <Select
                                            aria-label="Rows per page"
                                            value={table.state.pagination.pageSize}
                                            onChange={(e) => {
                                                table.setPageSize(Number(e.target.value));
                                            }}
                                        >
                                            {[5, 10, 20, 50].map((pageSize) => (
                                                <option key={pageSize} value={pageSize}>
                                                    Show {pageSize}
                                                </option>
                                            ))}
                                        </Select>
                                    </Flex>
                                )}
                                {showPagination && (
                                    <Flex>
                                        <Button
                                            onClick={() => table.firstPage()}
                                            disabled={!table.getCanPreviousPage()}
                                            icon={<ArrowPreviousFilled/>}
                                            aria-label="First page"
                                            appearance="subtle"
                                        />
                                        <Button
                                            onClick={() => table.previousPage()}
                                            disabled={!table.getCanPreviousPage()}
                                            icon={<ChevronLeftFilled/>}
                                            aria-label="Previous page"
                                            appearance="subtle"
                                        />
                                        <Button
                                            onClick={() => table.nextPage()}
                                            disabled={!table.getCanNextPage()}
                                            icon={<ChevronRightFilled/>}
                                            aria-label="Next page"
                                            appearance="subtle"
                                        />
                                        <Button
                                            onClick={() => table.lastPage()}
                                            disabled={!table.getCanNextPage()}
                                            icon={<ArrowNextFilled/>}
                                            aria-label="Last page"
                                            appearance="subtle"
                                        />
                                    </Flex>
                                )}
                            </div>
                        </div>
                    </nav>
                </div>
            )}
        </div>
    );
};
