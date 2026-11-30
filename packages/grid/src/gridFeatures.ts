import {
    ColumnDef,
    columnFilteringFeature,
    columnResizingFeature,
    columnSizingFeature,
    columnVisibilityFeature,
    createExpandedRowModel,
    createFilteredRowModel,
    createPaginatedRowModel,
    createSortedRowModel,
    filterFn_includesString,
    RowData,
    rowExpandingFeature,
    rowPaginationFeature,
    rowSelectionFeature,
    rowSortingFeature,
    sortFn_alphanumeric,
    sortFn_basic,
    sortFn_datetime,
    sortFn_text,
    tableFeatures
} from '@tanstack/react-table';

// TanStack Table v9 is opt-in per feature: only what the grid uses is registered.
export const gridFeatures = tableFeatures({
    columnSizingFeature,
    columnResizingFeature,
    columnVisibilityFeature,
    columnFilteringFeature,
    rowSortingFeature,
    rowPaginationFeature,
    rowSelectionFeature,
    rowExpandingFeature,
    expandedRowModel: createExpandedRowModel(),
    filteredRowModel: createFilteredRowModel(),
    sortedRowModel: createSortedRowModel(),
    paginatedRowModel: createPaginatedRowModel(),
    filterFns: {
        includesString: filterFn_includesString
    },
    sortFns: {
        basic: sortFn_basic,
        alphanumeric: sortFn_alphanumeric,
        datetime: sortFn_datetime,
        text: sortFn_text
    }
});

export type GridFeatures = typeof gridFeatures;

/** Column definition for the grid. Use this instead of TanStack's `ColumnDef` directly. */
export type GridColumnDef<TData extends RowData> = ColumnDef<GridFeatures, TData>;
