import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {axe} from 'vitest-axe';
import {useState} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import type {GridColumnDef} from './gridFeatures';

type Row = { name: string; age: number };

const data: Row[] = [
    {name: 'Bob', age: 30},
    {name: 'Alice', age: 25},
    {name: 'Carol', age: 35}
];

const columns: GridColumnDef<Row>[] = [
    {accessorKey: 'name', header: 'Name'},
    {accessorKey: 'age', header: 'Age'}
];

const renderTable = (props: Partial<Parameters<typeof Table<Row>>[0]> = {}) =>
    render(
        <FluentProvider theme={webLightTheme}>
            <Table data={data} columns={columns} {...props}/>
        </FluentProvider>
    );

const names = (cellIndex = 0) =>
    screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[cellIndex].textContent);

describe('Table', () => {
    it('renders rows', () => {
        renderTable();
        expect(names()).toEqual(['Bob', 'Alice', 'Carol']);
    });

    describe('sortable headers', () => {
        it('renders a real button inside the header', () => {
            renderTable();
            const header = screen.getByRole('columnheader', {name: /Name/});
            expect(within(header).getByRole('button', {name: /Name/}).tagName).toBe('BUTTON');
        });

        it('sorts with Enter and Space from the keyboard', async () => {
            const user = userEvent.setup();
            renderTable();
            const header = screen.getByRole('columnheader', {name: /Name/});
            const button = within(header).getByRole('button');

            await user.tab();
            expect(button).toHaveFocus();
            await user.keyboard('{Enter}');
            expect(header).toHaveAttribute('aria-sort', 'ascending');
            expect(names()).toEqual(['Alice', 'Bob', 'Carol']);

            await user.keyboard(' ');
            expect(header).toHaveAttribute('aria-sort', 'descending');
            expect(names()).toEqual(['Carol', 'Bob', 'Alice']);
        });

        it('announces the sort state once', async () => {
            const user = userEvent.setup();
            renderTable();
            const header = screen.getByRole('columnheader', {name: /Name/});
            await user.click(within(header).getByRole('button'));
            expect(header.textContent).toBe('Name');
            expect(within(header).getByRole('button')).not.toHaveAttribute('aria-label');
        });

        it('has no axe violations in the header row', async () => {
            renderTable();
            const headerRow = screen.getAllByRole('row')[0];
            expect(await axe(headerRow)).toHaveNoViolations();
        });
    });

    describe('row keyboard activation', () => {
        it('lets Enter and Space activate a button inside a row', async () => {
            const user = userEvent.setup();
            const onView = vi.fn();
            const withButton: GridColumnDef<Row>[] = [
                ...columns,
                {id: 'actions', header: 'Actions', cell: () => <button onClick={onView}>View</button>}
            ];
            renderTable({columns: withButton, onRowClick: vi.fn()});

            screen.getAllByRole('button', {name: 'View'})[0].focus();
            await user.keyboard('{Enter}');
            expect(onView).toHaveBeenCalledTimes(1);
            await user.keyboard(' ');
            expect(onView).toHaveBeenCalledTimes(2);
        });

        it('activates the row itself with Enter and Space', async () => {
            const user = userEvent.setup();
            const onRowClick = vi.fn();
            renderTable({onRowClick});

            await user.tab(); // sort button Name
            await user.tab(); // resize handle Name
            await user.tab(); // sort button Age
            await user.tab(); // resize handle Age
            await user.tab(); // first row
            expect(screen.getAllByRole('row')[1]).toHaveFocus();
            await user.keyboard('{Enter}');
            await user.keyboard(' ');
            expect(onRowClick).toHaveBeenCalledTimes(2);
        });

        it('only makes rows focusable when onRowClick is provided', () => {
            const {unmount} = renderTable();
            expect(screen.getAllByRole('row')[1]).not.toHaveAttribute('tabindex');
            unmount();
            renderTable({onRowClick: vi.fn()});
            expect(screen.getAllByRole('row')[1]).toHaveAttribute('tabindex', '0');
        });
    });

    describe('onRowClick', () => {
        it('calls onRowClick with the clicked row', async () => {
            const user = userEvent.setup();
            const onRowClick = vi.fn();
            renderTable({onRowClick});
            await user.click(within(screen.getAllByRole('row')[2]).getAllByRole('cell')[0]);
            expect(onRowClick).toHaveBeenCalledTimes(1);
            expect(onRowClick.mock.calls[0][0].original).toEqual(data[1]);
        });

        it('does nothing on click when onRowClick is not set', async () => {
            const user = userEvent.setup();
            renderTable();
            await user.click(screen.getAllByRole('row')[1]);
            expect(screen.getAllByRole('row')[1]).not.toHaveAttribute('tabindex');
        });
    });

    describe('initialPageSize', () => {
        const many: Row[] = Array.from({length: 25}, (_, i) => ({name: `User ${i + 1}`, age: i}));

        it('defaults to 10 rows per page', () => {
            renderTable({data: many});
            expect(screen.getAllByRole('row')).toHaveLength(11);
        });

        it('sets the initial number of rows per page', () => {
            renderTable({data: many, initialPageSize: 5});
            expect(screen.getAllByRole('row')).toHaveLength(6);
            expect(screen.getByRole('combobox')).toHaveValue('5');
        });
    });

    describe('loading', () => {
        const many: Row[] = Array.from({length: 25}, (_, i) => ({name: `User ${i + 1}`, age: i}));
        const ui = (loading: boolean) => (
            <FluentProvider theme={webLightTheme}>
                <Table data={many} columns={columns} initialPageSize={5} loading={loading}/>
            </FluentProvider>
        );

        it('shows a spinner over the table instead of replacing it', () => {
            const {container} = render(ui(true));
            expect(screen.getByRole('progressbar', {name: 'Loading table data'})).toBeInTheDocument();
            expect(container.querySelector('table')).toHaveAttribute('aria-busy', 'true');
            expect(container.querySelectorAll('tbody tr')).toHaveLength(5);
        });

        it('keeps the current page and page size while loading', async () => {
            const user = userEvent.setup();
            const {rerender} = render(ui(false));
            await user.click(screen.getByRole('button', {name: 'Next page'}));
            expect(screen.getByRole('spinbutton')).toHaveValue('2');

            rerender(ui(true));
            expect(screen.getByRole('spinbutton')).toHaveValue('2');

            rerender(ui(false));
            expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
            expect(screen.getByRole('spinbutton')).toHaveValue('2');
            expect(screen.getByText('User 6')).toBeInTheDocument();
        });

        it('shows the spinner, not the empty state, while loading without data', () => {
            renderTable({data: [], loading: true});
            expect(screen.getByRole('progressbar', {name: 'Loading table data'})).toBeInTheDocument();
            expect(screen.queryByLabelText('No data available')).not.toBeInTheDocument();
        });
    });

    describe('arrow key navigation', () => {
        it('does not hijack ArrowDown in the page size select', () => {
            renderTable({onRowClick: vi.fn()});
            const select = screen.getByRole('combobox');
            select.focus();
            const notPrevented = fireEvent.keyDown(select, {key: 'ArrowDown'});
            expect(notPrevented).toBe(true);
            expect(select).toHaveFocus();
        });

        it('does not hijack ArrowUp/Down in the Go to page spin button', () => {
            renderTable({onRowClick: vi.fn()});
            const spin = screen.getByRole('spinbutton');
            spin.focus();
            expect(fireEvent.keyDown(spin, {key: 'ArrowDown'})).toBe(true);
            expect(fireEvent.keyDown(spin, {key: 'ArrowUp'})).toBe(true);
            expect(spin).toHaveFocus();
        });

        it('only navigates between rows of its own table', async () => {
            const user = userEvent.setup();
            render(
                <FluentProvider theme={webLightTheme}>
                    <div data-testid="a"><Table data={data} columns={columns} onRowClick={vi.fn()}/></div>
                    <div data-testid="b"><Table data={data} columns={columns} onRowClick={vi.fn()}/></div>
                </FluentProvider>
            );
            const aRows = within(screen.getByTestId('a')).getAllByRole('row').slice(1);
            aRows[aRows.length - 1].focus();
            await user.keyboard('{ArrowDown}');
            expect(aRows[aRows.length - 1]).toHaveFocus();
            await user.keyboard('{End}');
            expect(aRows[aRows.length - 1]).toHaveFocus();
            await user.keyboard('{Home}');
            expect(aRows[0]).toHaveFocus();
        });

        it('does not throw on Home/End when there are no focusable rows', () => {
            const errors: unknown[] = [];
            const onError = (e: ErrorEvent) => {
                errors.push(e.error);
                e.preventDefault();
            };
            window.addEventListener('error', onError);
            renderTable();
            const button = screen.getAllByRole('button')[0];
            fireEvent.keyDown(button, {key: 'Home'});
            fireEvent.keyDown(button, {key: 'End'});
            window.removeEventListener('error', onError);
            expect(errors).toEqual([]);
        });
    });

    describe('pagination', () => {
        const many: Row[] = Array.from({length: 25}, (_, i) => ({name: `User ${String(i + 1).padStart(2, '0')}`, age: i}));
        const nextButton = () => screen.getAllByRole('button').filter((b) => !b.hasAttribute('disabled')).at(-2)!;

        it('keeps the Go to page spin button in sync with next/previous/first/last', async () => {
            const user = userEvent.setup();
            renderTable({data: many, initialPageSize: 5});
            const spin = screen.getByRole('spinbutton');
            expect(spin).toHaveValue('1');
            await user.click(nextButton());
            expect(spin).toHaveValue('2');
            await user.click(screen.getAllByRole('button').filter((b) => !b.hasAttribute('disabled')).at(-1)!);
            expect(spin).toHaveValue('5');
        });

        it('ignores an empty Go to page value instead of jumping to page 1', async () => {
            const user = userEvent.setup();
            renderTable({data: many, initialPageSize: 5});
            await user.click(nextButton());
            await user.click(nextButton());
            const spin = screen.getByRole('spinbutton');
            await user.clear(spin);
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Pages*3 of 5/);
        });

        it('clamps an out of range Go to page value', async () => {
            const user = userEvent.setup();
            renderTable({data: many, initialPageSize: 5});
            const spin = screen.getByRole('spinbutton');
            await user.clear(spin);
            await user.type(spin, '99{Tab}');
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Pages*5 of 5/);
        });

        it('does not leave the user on an empty page when the data shrinks', async () => {
            const user = userEvent.setup();
            const ui = (d: Row[]) => (
                <FluentProvider theme={webLightTheme}>
                    <Table data={d} columns={columns} initialPageSize={5}/>
                </FluentProvider>
            );
            const {rerender} = render(ui(many));
            await user.click(nextButton());
            await user.click(nextButton());
            rerender(ui(many.slice(0, 3)));
            expect(names()).toEqual(['User 01', 'User 02', 'User 03']);
            expect(screen.getByRole('spinbutton')).toHaveValue('1');
        });
    });

    describe('narrow screens', () => {
        it('does not squeeze the go to page input to a percentage of the bar', () => {
            const {container} = renderTable();
            expect(screen.getByRole('spinbutton', {name: 'Go to page'})).toBeInTheDocument();
            expect(container.querySelector('[style*="25%"]')).toBeNull();
        });

        it('lets the table scroll horizontally instead of overflowing the page', () => {
            renderTable();
            const scroller = screen.getByRole('table').parentElement as HTMLElement;
            expect(getComputedStyle(scroller).overflowX).toBe('auto');
        });

        it('reserves a minimum width per column so narrow screens scroll instead of squeezing cells', () => {
            renderTable();
            const table = screen.getByRole('table');
            const columns = Number(table.getAttribute('aria-colcount'));
            expect(table.style.minWidth).toBe(`${columns * 180}px`);
        });
    });

    describe('console and ARIA', () => {
        it('does not log to the console by default', () => {
            const spies = (['log', 'info', 'debug', 'warn'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
            renderTable();
            spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
            spies.forEach((spy) => spy.mockRestore());
        });

        it('reports the real row and column counts', () => {
            const {container} = renderTable({data: data.slice(0, 2)});
            const table = container.querySelector('table')!;
            // 2 data rows + 1 header row
            expect(table).toHaveAttribute('aria-rowcount', '3');
            expect(table).toHaveAttribute('aria-colcount', '2');
        });

        it('does not add roles that Fluent already renders', () => {
            const {container} = renderTable();
            const explicit = Array.from(container.querySelectorAll('table, thead, tbody, tr, th, td'))
                .filter((el) => el.hasAttribute('role'));
            expect(explicit).toEqual([]);
        });

        it('has no axe violations', async () => {
            const {container} = renderTable();
            expect(await axe(container)).toHaveNoViolations();
        });
    });

    describe('row selection', () => {
        it('has no checkbox column unless selectable', () => {
            renderTable();
            expect(screen.queryAllByRole('checkbox')).toEqual([]);
        });

        it('selects a row with its checkbox and reports the selected data', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            renderTable({selectable: true, onSelectionChange});

            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

            const rows = screen.getAllByRole('row');
            expect(rows[2]).toHaveAttribute('aria-selected', 'true');
            expect(rows[1]).toHaveAttribute('aria-selected', 'false');
            expect(onSelectionChange).toHaveBeenLastCalledWith([data[1]]);
        });

        it('selects every row on the page with select-all, showing a mixed state for partial selection', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            renderTable({selectable: true, onSelectionChange});
            const all = screen.getByRole('checkbox', {name: 'Select all rows'});

            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            expect(all).toBePartiallyChecked();

            await user.click(all);
            expect(all).toBeChecked();
            expect(onSelectionChange).toHaveBeenLastCalledWith(data);

            await user.click(all);
            expect(all).not.toBeChecked();
            expect(onSelectionChange).toHaveBeenLastCalledWith([]);
        });

        it('does not trigger onRowClick when using the checkbox', async () => {
            const user = userEvent.setup();
            const onRowClick = vi.fn();
            renderTable({selectable: true, onRowClick});
            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            await user.keyboard(' ');
            expect(onRowClick).not.toHaveBeenCalled();
        });

        it('has no axe violations', async () => {
            const {container} = renderTable({selectable: true});
            expect(await axe(container)).toHaveNoViolations();
        });

        it('does not set aria-selected when not selectable', () => {
            renderTable();
            for (const row of screen.getAllByRole('row').slice(1)) {
                expect(row).not.toHaveAttribute('aria-selected');
            }
        });

        it('labels checkboxes by visible position and reports the right rows after sorting', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            renderTable({selectable: true, onSelectionChange});

            await user.click(within(screen.getByRole('columnheader', {name: /Name/})).getByRole('button'));
            expect(names(1)).toEqual(['Alice', 'Bob', 'Carol']);

            // Visible row 1 is Alice (data[1]).
            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            expect(onSelectionChange).toHaveBeenLastCalledWith([data[1]]);
            expect(screen.getAllByRole('row')[1]).toHaveAttribute('aria-selected', 'true');
        });

        it('keeps the selection across pages', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            renderTable({selectable: true, onSelectionChange, initialPageSize: 2});

            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            await user.click(screen.getByRole('button', {name: 'Next page'}));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            expect(onSelectionChange).toHaveBeenLastCalledWith([data[0], data[2]]);
        });

        it('clears the selection and reports it when the data set changes', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            const ui = (rows: Row[]) => (
                <FluentProvider theme={webLightTheme}>
                    <Table data={rows} columns={columns} selectable onSelectionChange={onSelectionChange}/>
                </FluentProvider>
            );
            const {rerender} = render(ui(data));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

            rerender(ui(data.slice(0, 2)));

            expect(screen.getAllByRole('checkbox').every((c) => !(c as HTMLInputElement).checked)).toBe(true);
            expect(onSelectionChange).toHaveBeenLastCalledWith([]);
        });

        describe('with getRowId', () => {
            const getRowId = (row: Row) => row.name;
            const ui = (rows: Row[], onSelectionChange = vi.fn()) => (
                <FluentProvider theme={webLightTheme}>
                    <Table data={rows} columns={columns} selectable getRowId={getRowId} onSelectionChange={onSelectionChange}/>
                </FluentProvider>
            );
            const checked = () =>
                screen.getAllByRole('row').slice(1).map((r) => (within(r).getByRole('checkbox') as HTMLInputElement).checked);

            it('keeps the same rows selected when the data is reordered', async () => {
                const user = userEvent.setup();
                const onSelectionChange = vi.fn();
                const {rerender} = render(ui(data, onSelectionChange));
                await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

                const reordered = [data[1], data[2], data[0]];
                rerender(ui(reordered, onSelectionChange));

                expect(names(1)).toEqual(['Alice', 'Carol', 'Bob']);
                expect(checked()).toEqual([true, false, false]);
                expect(onSelectionChange).toHaveBeenLastCalledWith([data[1]]);
            });

            it('keeps the selection when the data is refetched with a different row count', async () => {
                const user = userEvent.setup();
                const onSelectionChange = vi.fn();
                const {rerender} = render(ui(data, onSelectionChange));
                await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

                const refetched = [{name: 'Alice', age: 26}, {name: 'Dave', age: 40}];
                rerender(ui(refetched, onSelectionChange));

                expect(checked()).toEqual([true, false]);
                expect(onSelectionChange).toHaveBeenLastCalledWith([refetched[0]]);
            });

            it('drops selected rows that are no longer in the data', async () => {
                const user = userEvent.setup();
                const onSelectionChange = vi.fn();
                const {rerender} = render(ui(data, onSelectionChange));
                await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

                rerender(ui([data[0], data[2]], onSelectionChange));

                expect(checked()).toEqual([false, false]);
                expect(onSelectionChange).toHaveBeenLastCalledWith([]);
            });
        });

        it('keeps selection by position when the data is reordered without getRowId', async () => {
            const user = userEvent.setup();
            const ui = (rows: Row[]) => (
                <FluentProvider theme={webLightTheme}>
                    <Table data={rows} columns={columns} selectable/>
                </FluentProvider>
            );
            const {rerender} = render(ui(data));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

            rerender(ui([data[1], data[2], data[0]]));

            expect(screen.getAllByRole('row')[2]).toHaveAttribute('aria-selected', 'true');
            expect(names(1)[1]).toBe('Carol');
        });
    });
    describe('column visibility menu', () => {
        const openMenu = async (user: ReturnType<typeof userEvent.setup>) => {
            await user.click(screen.getByRole('button', {name: 'Columns'}));
            return screen.findByRole('menu');
        };

        it('is not shown by default', () => {
            renderTable();
            expect(screen.queryByRole('button', {name: 'Columns'})).not.toBeInTheDocument();
        });

        it('lists one checked checkbox per column', async () => {
            const user = userEvent.setup();
            renderTable({showColumnMenu: true});
            const menu = await openMenu(user);
            const items = within(menu).getAllByRole('menuitemcheckbox');
            expect(items.map((i) => i.textContent)).toEqual(['Name', 'Age']);
            items.forEach((i) => expect(i).toHaveAttribute('aria-checked', 'true'));
        });

        it('hides and shows a column in the header and body', async () => {
            const user = userEvent.setup();
            renderTable({showColumnMenu: true});
            const menu = await openMenu(user);

            await user.click(within(menu).getByRole('menuitemcheckbox', {name: 'Age'}));
            expect(screen.queryByRole('columnheader', {name: /Age/})).not.toBeInTheDocument();
            expect(screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').length)).toEqual([1, 1, 1]);

            await user.click(screen.getByRole('menuitemcheckbox', {name: 'Age'}));
            expect(screen.getByRole('columnheader', {name: /Age/})).toBeInTheDocument();
            expect(names(1)).toEqual(['30', '25', '35']);
        });

        it('drops the filter of a column when it is hidden', async () => {
            const user = userEvent.setup();
            renderTable({
                showColumnMenu: true,
                columns: [{accessorKey: 'name', header: 'Name', enableColumnFilter: true}, {accessorKey: 'age', header: 'Age'}]
            });
            await user.type(screen.getByRole('textbox', {name: 'Filter Name'}), 'alice');
            expect(names()).toEqual(['Alice']);

            await user.click(screen.getByRole('button', {name: 'Columns'}));
            await user.click(within(await screen.findByRole('menu')).getByRole('menuitemcheckbox', {name: 'Name'}));

            // The age column remains, and every row is back: nothing is filtering invisibly.
            expect(names()).toEqual(['30', '25', '35']);
        });

        it('keeps aria-colcount and aria-colindex in step with the visible columns', async () => {
            const user = userEvent.setup();
            renderTable({showColumnMenu: true});
            const menu = await openMenu(user);

            await user.click(within(menu).getByRole('menuitemcheckbox', {name: 'Name'}));

            expect(screen.getByRole('table')).toHaveAttribute('aria-colcount', '1');
            const cells = within(screen.getAllByRole('row')[1]).getAllByRole('cell');
            expect(cells).toHaveLength(1);
            expect(cells[0]).toHaveAttribute('aria-colindex', '1');
            expect(cells[0].textContent).toBe('30');
        });

        it('does not offer the selection column and counts it in aria-colcount', async () => {
            const user = userEvent.setup();
            renderTable({showColumnMenu: true, selectable: true});
            const menu = await openMenu(user);

            expect(within(menu).getAllByRole('menuitemcheckbox').map((i) => i.textContent)).toEqual(['Name', 'Age']);
            await user.click(within(menu).getByRole('menuitemcheckbox', {name: 'Age'}));
            expect(screen.getByRole('table')).toHaveAttribute('aria-colcount', '2');
            expect(screen.getByRole('checkbox', {name: 'Select all rows'})).toBeInTheDocument();
        });

        it('can be used from the keyboard', async () => {
            const user = userEvent.setup();
            renderTable({showColumnMenu: true});
            screen.getByRole('button', {name: 'Columns'}).focus();

            await user.keyboard('{Enter}');
            expect(await screen.findByRole('menu')).toBeInTheDocument();
            // jsdom does not run Fluent's focus management, so move focus to the item the way arrow keys would.
            act(() => screen.getByRole('menuitemcheckbox', {name: 'Age'}).focus());
            await user.keyboard('{Enter}');

            expect(screen.queryByRole('columnheader', {name: /Age/})).not.toBeInTheDocument();
            expect(screen.getByRole('columnheader', {name: /Name/})).toBeInTheDocument();
        });

        it('has no axe violations with the menu open', async () => {
            const user = userEvent.setup();
            const {baseElement} = renderTable({showColumnMenu: true});
            await openMenu(user);
            // The popover is portalled outside the table's landmark region, so the page-level region rule does not apply.
            expect(await axe(baseElement, {rules: {region: {enabled: false}}})).toHaveNoViolations();
        });
    });
    describe('column resizing', () => {
        const handle = (name: string) => screen.getByRole('separator', {name: `Resize ${name} column`});
        const headerWidth = (name: string) => screen.getByRole('columnheader', {name: new RegExp(name)}).style.width;

        const drag = (el: HTMLElement, from: number, to: number) => {
            fireEvent.mouseDown(el, {clientX: from});
            fireEvent.mouseMove(document, {clientX: to});
            fireEvent.mouseUp(document, {clientX: to});
        };

        it('puts a resize handle on every data column', () => {
            renderTable();
            expect(screen.getAllByRole('separator')).toHaveLength(2);
            expect(handle('Name')).toHaveAttribute('aria-orientation', 'vertical');
        });

        it('does not put a handle on the selection column', () => {
            renderTable({selectable: true});
            expect(screen.getAllByRole('separator')).toHaveLength(2);
            expect(screen.queryByRole('separator', {name: /Select/})).toBeNull();
        });

        it('hides the handle for a column that opts out', () => {
            renderTable({columns: [{accessorKey: 'name', header: 'Name', enableResizing: false}, columns[1]]});
            expect(screen.getAllByRole('separator')).toHaveLength(1);
            expect(handle('Age')).toBeInTheDocument();
        });

        it('resizes a column by dragging its handle', () => {
            renderTable();
            drag(handle('Name'), 100, 150);
            expect(headerWidth('Name')).toBe('230px');
            expect(headerWidth('Age')).toBe('');
        });

        describe('when the browser renders a column wider than its default size', () => {
            const RENDERED_PX = 300;
            beforeEach(() => {
                // jsdom has no layout: report the width an auto-sized "Name" header would have in a browser.
                vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
                    const width = this.tagName === 'TH' && this.textContent?.includes('Name') ? RENDERED_PX : 0;
                    return {width, height: 0, top: 0, left: 0, right: width, bottom: 0, x: 0, y: 0, toJSON: () => ({})};
                });
            });
            afterEach(() => vi.restoreAllMocks());

            it('starts a drag from the rendered width, not the default size', () => {
                renderTable();
                drag(handle('Name'), 100, 150);
                expect(headerWidth('Name')).toBe('350px');
            });

            it('starts a keyboard resize from the rendered width', async () => {
                const user = userEvent.setup();
                renderTable();
                handle('Name').focus();
                await user.keyboard('{ArrowRight}');
                expect(headerWidth('Name')).toBe('310px');
            });
        });

        it('does not shrink a column below the minimum width when dragging', () => {
            renderTable();
            drag(handle('Name'), 100, 0);
            expect(headerWidth('Name')).toBe('180px');
        });

        it('applies the resized width to the cells and keeps the table scrollable', () => {
            renderTable();
            drag(handle('Name'), 100, 200);
            const firstCell = within(screen.getAllByRole('row')[1]).getAllByRole('cell')[0];
            expect(firstCell.style.width).toBe('280px');
            expect(screen.getByRole('table').style.minWidth).toBe('460px');
        });

        it('keeps the selection column at its fixed width while others resize', () => {
            renderTable({selectable: true});
            drag(handle('Name'), 100, 150);
            const selectHeader = screen.getAllByRole('columnheader')[0];
            expect(selectHeader.style.width).toBe('48px');
            expect(screen.getByRole('table').style.minWidth).toBe(`${230 + 180 + 48}px`);
        });

        it('resizes from the keyboard, respecting the minimum width', async () => {
            const user = userEvent.setup();
            renderTable();
            const name = handle('Name');
            expect(name).toHaveAttribute('tabindex', '0');
            name.focus();
            await user.keyboard('{ArrowRight}');
            expect(headerWidth('Name')).toBe('190px');
            expect(name).toHaveAttribute('aria-valuenow', '190');
            await user.keyboard('{ArrowLeft}{ArrowLeft}');
            expect(headerWidth('Name')).toBe('180px');
            expect(name).toHaveAttribute('aria-valuemin', '180');
        });

        it('does not sort when the handle is clicked', async () => {
            const user = userEvent.setup();
            renderTable();
            await user.click(handle('Name'));
            expect(screen.getByRole('columnheader', {name: /Name/})).toHaveAttribute('aria-sort', 'none');
        });

        it('has no axe violations with handles', async () => {
            const {container} = renderTable({selectable: true});
            expect(await axe(container)).toHaveNoViolations();
        });
    });

    describe('column filters', () => {
        const filterColumns: GridColumnDef<Row>[] = [
            {accessorKey: 'name', header: 'Name', enableColumnFilter: true},
            {accessorKey: 'age', header: 'Age'}
        ];
        const many: Row[] = Array.from({length: 25}, (_, i) => ({name: i < 3 ? `Zed ${i}` : `Person ${i}`, age: i}));
        const filterBox = (name = 'Name') => screen.getByRole('textbox', {name: `Filter ${name}`});

        it('shows no filter for columns that have not opted in', () => {
            renderTable();
            expect(screen.queryByRole('textbox')).toBeNull();
        });

        it('shows a labelled filter only for opted-in columns', () => {
            renderTable({columns: filterColumns});
            expect(screen.getAllByRole('textbox')).toHaveLength(1);
            expect(filterBox()).toBeInTheDocument();
        });

        it('narrows the rows as you type, ignoring case', async () => {
            const user = userEvent.setup();
            renderTable({columns: filterColumns});
            await user.type(filterBox(), 'AL');
            expect(names()).toEqual(['Alice']);
            await user.clear(filterBox());
            expect(names()).toEqual(['Bob', 'Alice', 'Carol']);
        });

        it('updates the row counts and returns to page 1', async () => {
            const user = userEvent.setup();
            renderTable({columns: filterColumns, data: many, initialPageSize: 5, showPageCount: true});
            await user.click(screen.getByRole('button', {name: 'Next page'}));
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Page\s*2 of 5/);
            await user.type(filterBox(), 'Zed');
            expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 3 of 3 rows');
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Page\s*1 of 1/);
        });

        it('shows an empty state, keeping the filter, when nothing matches', async () => {
            const user = userEvent.setup();
            renderTable({columns: filterColumns});
            await user.type(filterBox(), 'nobody');
            expect(screen.getByText('No matching rows.')).toBeInTheDocument();
            expect(filterBox()).toHaveValue('nobody');
            await user.clear(filterBox());
            expect(screen.queryByText('No matching rows.')).toBeNull();
        });

        it('does not claim "No matching rows." while loading with no data', () => {
            renderTable({columns: filterColumns, data: [], loading: true});
            expect(screen.queryByText('No matching rows.')).toBeNull();
        });

        it('does not claim "No matching rows." when no filter is active', () => {
            renderTable({columns: filterColumns, data: [], rowCount: 50, pagination: {pageIndex: 1, pageSize: 10}});
            expect(screen.queryByText('No matching rows.')).toBeNull();
        });

        it('does not sort when the filter is used', async () => {
            const user = userEvent.setup();
            renderTable({columns: filterColumns});
            await user.type(filterBox(), 'a ');
            expect(screen.getByRole('columnheader', {name: /Name/})).toHaveAttribute('aria-sort', 'none');
        });

        it('has no axe violations', async () => {
            const {container} = renderTable({columns: filterColumns});
            expect(await axe(container)).toHaveNoViolations();
        });

        it('has no axe violations with no matches', async () => {
            const user = userEvent.setup();
            const {container} = renderTable({columns: filterColumns});
            await user.type(filterBox(), 'nobody');
            expect(await axe(container)).toHaveNoViolations();
        });
    });

    describe('server-side mode', () => {
        // The consumer owns the rows: `data` is what the server returned for the current page.
        const server: Row[] = Array.from({length: 95}, (_, i) => ({name: `User ${String(i + 1).padStart(2, '0')}`, age: 90 - i}));
        const serverProps = (pageIndex: number, pageSize = 10) => ({
            data: server.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize),
            rowCount: server.length,
            pagination: {pageIndex, pageSize},
            showPageCount: true
        });
        const button = (name: string) => screen.getByRole('button', {name});

        it('shows the rows it is given and paginates from the server total', () => {
            renderTable(serverProps(2));
            expect(names()).toEqual(server.slice(20, 30).map((r) => r.name));
            expect(screen.getByText(/Showing 10 of 95 rows/)).toBeInTheDocument();
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Pages*3 of 10/);
            expect(button('Last page')).toBeEnabled();
        });

        it('reports page changes instead of changing the page itself', async () => {
            const user = userEvent.setup();
            const onPaginationChange = vi.fn();
            renderTable({...serverProps(0), onPaginationChange});

            await user.click(button('Next page'));
            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 1, pageSize: 10});
            await user.click(button('Last page'));
            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 9, pageSize: 10});
            // Still the controlled page until the consumer passes a new one.
            expect(names()[0]).toBe('User 01');
        });

        it('reports a new page size, keeping the first visible row on screen', async () => {
            const user = userEvent.setup();
            const onPaginationChange = vi.fn();
            renderTable({...serverProps(3), onPaginationChange});
            await user.selectOptions(screen.getByRole('combobox', {name: 'Rows per page'}), '20');
            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 1, pageSize: 20});
        });

        it('does not sort the rows itself and reports the sort', async () => {
            const user = userEvent.setup();
            const onSortingChange = vi.fn();
            renderTable({...serverProps(0), onSortingChange});
            await user.click(within(screen.getByRole('columnheader', {name: /Name/})).getByRole('button'));
            expect(onSortingChange).toHaveBeenLastCalledWith([{id: 'name', desc: false}]);
            expect(names()[0]).toBe('User 01');
        });

        it('shows the controlled sorting on the header', () => {
            renderTable({...serverProps(0), sorting: [{id: 'age', desc: true}]});
            expect(screen.getByRole('columnheader', {name: /Age/})).toHaveAttribute('aria-sort', 'descending');
            expect(names()[0]).toBe('User 01');
        });

        it('returns to the first page when the sort changes', async () => {
            const user = userEvent.setup();
            const onPaginationChange = vi.fn();
            renderTable({...serverProps(4), onPaginationChange});
            await user.click(within(screen.getByRole('columnheader', {name: /Name/})).getByRole('button'));
            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 0, pageSize: 10});
        });

        it('keeps the page when a shorter page of rows arrives', () => {
            const ui = (d: Row[]) => (
                <FluentProvider theme={webLightTheme}>
                    <Table data={d} columns={columns} rowCount={95} pagination={{pageIndex: 9, pageSize: 10}}/>
                </FluentProvider>
            );
            const {rerender} = render(ui(server.slice(80, 90)));
            rerender(ui(server.slice(90)));
            expect(names()).toHaveLength(5);
            expect(screen.getByText(/Page/).parentElement).toHaveTextContent(/Pages*10 of 10/);
        });

        it('keeps the table, its controls and the overlay while a page is loading', () => {
            renderTable({...serverProps(1), data: [], loading: true});
            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.getByRole('spinbutton')).toHaveValue('2');
        });

        it('works uncontrolled: owns the page and reports it', async () => {
            const user = userEvent.setup();
            const onPaginationChange = vi.fn();
            renderTable({data: server.slice(0, 10), rowCount: 95, onPaginationChange});
            await user.click(button('Next page'));
            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 1, pageSize: 10});
            expect(screen.getByRole('spinbutton')).toHaveValue('2');
        });

        it('keeps rows selected on other pages and reports all of them', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            const ui = (pageIndex: number) => (
                <FluentProvider theme={webLightTheme}>
                    <Table
                        {...serverProps(pageIndex)}
                        columns={columns}
                        selectable
                        getRowId={(r) => r.name}
                        onSelectionChange={onSelectionChange}
                    />
                </FluentProvider>
            );
            const {rerender} = render(ui(0));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
            rerender(ui(1));
            // The new page's rows are not selected, and the data change does not drop the old selection.
            expect(screen.getAllByRole('row')[1]).toHaveAttribute('aria-selected', 'false');
            expect(onSelectionChange).toHaveBeenLastCalledWith([server[1]]);

            await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
            expect(onSelectionChange).toHaveBeenLastCalledWith([server[1], server[10]]);

            rerender(ui(0));
            expect(screen.getAllByRole('row')[2]).toHaveAttribute('aria-selected', 'true');
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
            expect(onSelectionChange).toHaveBeenLastCalledWith([server[10]]);
        });
    });

    describe('selection reporting', () => {
        it('does not loop when the consumer passes a new data array and stores the selection on every render', async () => {
            const user = userEvent.setup();
            const onReport = vi.fn();
            const Consumer = () => {
                const [, setSelected] = useState<Row[]>([]);
                return (
                    <FluentProvider theme={webLightTheme}>
                        <Table
                            data={[...data]}
                            columns={columns}
                            selectable
                            getRowId={(r) => r.name}
                            onSelectionChange={(rows) => {
                                onReport(rows);
                                setSelected(rows);
                            }}
                        />
                    </FluentProvider>
                );
            };
            render(<Consumer/>);
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

            expect(onReport).toHaveBeenCalledTimes(1);
            expect(onReport).toHaveBeenLastCalledWith([data[1]]);
        });
    });

    describe('server-side selection without getRowId', () => {
        const server: Row[] = Array.from({length: 30}, (_, i) => ({name: `User ${i + 1}`, age: i}));
        const ui = (pageIndex: number, onSelectionChange = vi.fn(), sorting: {id: string; desc: boolean}[] = []) => (
            <FluentProvider theme={webLightTheme}>
                <Table
                    data={server.slice(pageIndex * 10, pageIndex * 10 + 10)}
                    columns={columns}
                    rowCount={server.length}
                    pagination={{pageIndex, pageSize: 10}}
                    sorting={sorting}
                    selectable
                    onSelectionChange={onSelectionChange}
                />
            </FluentProvider>
        );

        it('clears the selection when the page changes, as row ids are page-local', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            const {rerender} = render(ui(0, onSelectionChange));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
            expect(onSelectionChange).toHaveBeenLastCalledWith([server[1]]);

            rerender(ui(1, onSelectionChange));

            expect(screen.getAllByRole('row')[2]).toHaveAttribute('aria-selected', 'false');
            expect(onSelectionChange).toHaveBeenLastCalledWith([]);
        });

        it('clears the selection when the sort changes', async () => {
            const user = userEvent.setup();
            const onSelectionChange = vi.fn();
            const {rerender} = render(ui(0, onSelectionChange));
            await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));

            rerender(ui(0, onSelectionChange, [{id: 'name', desc: true}]));

            expect(screen.getAllByRole('row')[2]).toHaveAttribute('aria-selected', 'false');
            expect(onSelectionChange).toHaveBeenLastCalledWith([]);
        });
    });

    describe('server-side mode paging', () => {
        const rowsFor = (n: number) => Array.from({length: n}, (_, i) => ({name: `User ${i}`, age: i}));
        const ui = (rowCount: number, pageIndex: number, onPaginationChange = vi.fn()) => (
            <FluentProvider theme={webLightTheme}>
                <Table
                    data={rowsFor(10)}
                    columns={columns}
                    rowCount={rowCount}
                    pagination={{pageIndex, pageSize: 10}}
                    onPaginationChange={onPaginationChange}
                />
            </FluentProvider>
        );

        it('moves to the last page when the total shrinks below the current page', () => {
            const onPaginationChange = vi.fn();
            const {rerender} = render(ui(95, 9, onPaginationChange));
            expect(onPaginationChange).not.toHaveBeenCalled();

            rerender(ui(50, 9, onPaginationChange));

            expect(onPaginationChange).toHaveBeenLastCalledWith({pageIndex: 4, pageSize: 10});
        });

        it('does not touch the page when the total is zero', () => {
            const onPaginationChange = vi.fn();
            render(ui(0, 0, onPaginationChange));
            expect(onPaginationChange).not.toHaveBeenCalled();
        });
    });

    describe('virtualisation', () => {
        const VIEWPORT_PX = 400;
        const ROW_PX = 40;
        const TOTAL = 20000;
        const big = Array.from({length: TOTAL}, (_, i) => ({name: `Person ${i + 1}`, age: i % 90}));

        // jsdom has no layout, so give the scroll container the size a browser would measure.
        beforeEach(() => {
            vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEWPORT_PX);
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
            // The virtualiser clamps scroll offsets to scrollHeight - clientHeight.
            vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue((TOTAL + 1) * ROW_PX);
            // jsdom does not scroll: do what a browser does when asked to, set the offset and fire a scroll event.
            HTMLElement.prototype.scrollTo = function scrollTo(this: HTMLElement, options?: ScrollToOptions | number) {
                this.scrollTop = typeof options === 'object' ? options.top ?? 0 : 0;
                this.dispatchEvent(new Event('scroll'));
            };
        });
        afterEach(() => {
            vi.restoreAllMocks();
            Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
        });

        const renderVirtual = (props: Partial<Parameters<typeof Table<Row>>[0]> = {}) =>
            renderTable({data: big, virtualize: true, virtualHeight: VIEWPORT_PX, rowHeight: ROW_PX, ...props});

        const bodyRows = () => screen.queryAllByRole('row').filter((r) => r.hasAttribute('aria-rowindex'));
        const scroller = () => screen.getByRole('region').querySelector<HTMLElement>('[data-virtual-scroller]')!;
        const scrollTo = (top: number) => {
            const el = scroller();
            act(() => {
                el.scrollTop = top;
                fireEvent.scroll(el);
            });
        };

        it('renders only the visible rows of a very large data set', () => {
            renderVirtual();
            const rows = bodyRows();
            expect(rows.length).toBeGreaterThan(0);
            expect(rows.length).toBeLessThan(40);
            expect(rows[0]).toHaveTextContent('Person 1');
            // The window is a viewport of rows plus overscan, which is more than a default page of 10.
            expect(rows.length).toBeGreaterThan(10);
            expect(scroller()).toBeInTheDocument();
        });

        it('replaces client-side pagination with scrolling', () => {
            renderVirtual();
            expect(screen.queryByRole('navigation', {name: 'Pagination'})).not.toBeInTheDocument();
        });

        it('reports the full data set in aria-rowcount and aria-rowindex while scrolled', () => {
            renderVirtual();
            expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', String(TOTAL + 1));

            scrollTo(10000 * ROW_PX);
            const rows = bodyRows();
            const first = rows[0];
            const index = Number(first.getAttribute('aria-rowindex'));
            expect(index).toBeGreaterThan(9000);
            expect(first).toHaveTextContent(`Person ${index}`);
            expect(rows.length).toBeLessThan(40);
        });

        it('keeps the header in the DOM while scrolled', () => {
            renderVirtual();
            scrollTo(5000 * ROW_PX);
            expect(screen.getByRole('columnheader', {name: /Name/})).toBeInTheDocument();
        });

        it('keeps the pager in server-side mode and virtualises the current page', () => {
            renderVirtual({data: big.slice(0, 500), rowCount: 5000});
            expect(screen.getByRole('navigation', {name: 'Pagination'})).toBeInTheDocument();
            expect(bodyRows().length).toBeLessThan(40);
            expect(screen.getByRole('table')).toHaveAttribute('aria-rowcount', '5001');
        });

        describe('keyboard navigation', () => {
            const focusedIndex = () => Number(document.activeElement?.getAttribute('aria-rowindex'));

            it('End and Home reach rows that are not rendered', async () => {
                const user = userEvent.setup();
                renderVirtual({onRowClick: vi.fn()});
                bodyRows()[0].focus();

                await user.keyboard('{End}');
                await waitFor(() => expect(focusedIndex()).toBe(TOTAL));
                expect(document.activeElement).toHaveTextContent(`Person ${TOTAL}`);

                await user.keyboard('{Home}');
                await waitFor(() => expect(focusedIndex()).toBe(1));
            });

            it('does not steal focus later when the requested row never rendered', async () => {
                const user = userEvent.setup();
                const {rerender} = renderVirtual({onRowClick: vi.fn()});
                const first = bodyRows()[0];
                first.focus();
                // The scroll does nothing, so the End target row is never rendered.
                HTMLElement.prototype.scrollTo = () => undefined;

                await user.keyboard('{End}');
                rerender(
                    <FluentProvider theme={webLightTheme}>
                        <Table data={big} columns={columns} virtualize virtualHeight={VIEWPORT_PX} rowHeight={ROW_PX} onRowClick={vi.fn()}/>
                    </FluentProvider>
                );
                first.focus();

                scrollTo((TOTAL - 5) * ROW_PX);

                // The last row is now rendered, but the old request must not move focus to it.
                expect(screen.getByText(`Person ${TOTAL}`)).toBeInTheDocument();
                expect(document.activeElement?.getAttribute('aria-rowindex')).not.toBe(String(TOTAL));
            });

            it('ArrowDown and ArrowUp move past the rendered window', async () => {
                const user = userEvent.setup();
                renderVirtual({onRowClick: vi.fn()});
                bodyRows()[0].focus();

                // Far more presses than rows rendered, so the window has to follow focus.
                for (let i = 0; i < 40; i++) {
                    await user.keyboard('{ArrowDown}');
                    await waitFor(() => expect(focusedIndex()).toBe(i + 2));
                }

                await user.keyboard('{ArrowUp}');
                await waitFor(() => expect(focusedIndex()).toBe(40));
            });
        });

        describe('selection', () => {
            it('keeps rows selected when they scroll out of the rendered window', async () => {
                const user = userEvent.setup();
                const onSelectionChange = vi.fn();
                renderVirtual({selectable: true, getRowId: (r) => r.name, onSelectionChange});

                await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
                scrollTo(10000 * ROW_PX);
                expect(screen.queryByText('Person 2')).not.toBeInTheDocument();
                const row = bodyRows()[3];
                await user.click(within(row).getByRole('checkbox'));

                const selected = onSelectionChange.mock.lastCall![0] as Row[];
                expect(selected.map((r) => r.name)).toEqual(['Person 2', within(row).getAllByRole('cell')[1].textContent]);

                scrollTo(0);
                expect(bodyRows()[1]).toHaveAttribute('aria-selected', 'true');
            });

            it('selects every row, rendered or not, with the header checkbox', async () => {
                const user = userEvent.setup();
                const onSelectionChange = vi.fn();
                renderVirtual({selectable: true, onSelectionChange});

                await user.click(screen.getByRole('checkbox', {name: 'Select all rows'}));
                expect(onSelectionChange.mock.lastCall![0]).toHaveLength(TOTAL);
            });
        });

        it('keeps arrow-key navigation working on a later server-side page', async () => {
            const user = userEvent.setup();
            renderVirtual({data: big.slice(0, 50), rowCount: 5000, pagination: {pageIndex: 2, pageSize: 50}, onRowClick: vi.fn()});
            const rows = bodyRows();
            expect(rows[0]).toHaveAttribute('aria-rowindex', '101');
            rows[0].focus();
            await user.keyboard('{ArrowDown}');
            expect(bodyRows()[1]).toHaveFocus();
            await user.keyboard('{ArrowUp}');
            expect(bodyRows()[0]).toHaveFocus();
        });

        it('leaves tables without virtualize unchanged', () => {
            renderTable({data: big});
            expect(bodyRows()).toHaveLength(10);
            expect(screen.getByRole('navigation', {name: 'Pagination'})).toBeInTheDocument();
        });
    });
    describe('aria-rowindex on later pages', () => {
        const rowIndexes = () => screen.getAllByRole('row').slice(1).map((r) => r.getAttribute('aria-rowindex'));

        it('continues from the previous pages in server-side mode', () => {
            renderTable({data: data.slice(0, 2), rowCount: 30, pagination: {pageIndex: 3, pageSize: 2}});
            expect(rowIndexes()).toEqual(['7', '8']);
        });

        it('continues from the previous pages with client-side pagination', async () => {
            const user = userEvent.setup();
            renderTable({initialPageSize: 2});
            expect(rowIndexes()).toEqual(['1', '2']);
            await user.click(screen.getByRole('button', {name: 'Next page'}));
            expect(rowIndexes()).toEqual(['3']);
        });
    });
});
