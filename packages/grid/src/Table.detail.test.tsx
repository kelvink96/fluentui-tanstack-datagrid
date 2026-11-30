import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {axe} from 'vitest-axe';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import type {GridColumnDef} from './gridFeatures';

type Person = { id: string; name: string; age: number; children?: Person[] };

const people: Person[] = [
    {id: 'bob', name: 'Bob', age: 30},
    {id: 'alice', name: 'Alice', age: 25},
    {id: 'carol', name: 'Carol', age: 35}
];

const columns: GridColumnDef<Person>[] = [
    {accessorKey: 'name', header: 'Name'},
    {accessorKey: 'age', header: 'Age'}
];

type Props = Partial<Parameters<typeof Table<Person>>[0]>;

const renderRows = (props: Props = {}) =>
    render(
        <FluentProvider theme={webLightTheme}>
            <Table<Person>
                data={people}
                columns={columns}
                getRowId={(p) => p.id}
                renderRowDetail={(row) => <div>Details for {row.original.name}</div>}
                {...props}
            />
        </FluentProvider>
    );

afterEach(() => vi.restoreAllMocks());

describe('expandable rows', () => {
    it('gives each toggle aria-expanded and aria-controls pointing at its detail row', async () => {
        const user = userEvent.setup();
        renderRows();
        const toggle = screen.getByRole('button', {name: 'Expand details for Bob'});
        expect(toggle).toHaveAttribute('aria-expanded', 'false');

        await user.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const detail = document.getElementById(toggle.getAttribute('aria-controls')!);
        expect(detail).toHaveTextContent('Details for Bob');
    });

    it('renders a detail row only while its row is expanded', async () => {
        const user = userEvent.setup();
        renderRows();
        expect(screen.queryByText('Details for Bob')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', {name: 'Expand details for Bob'}));
        expect(screen.getByText('Details for Bob')).toBeInTheDocument();
        expect(screen.queryByText('Details for Alice')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', {name: 'Collapse details for Bob'}));
        expect(screen.queryByText('Details for Bob')).not.toBeInTheDocument();
    });

    it('keeps the plain table role', () => {
        renderRows();
        expect(screen.getByRole('table')).toBeInTheDocument();
        expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    });

    it('counts detail rows in aria-rowindex', async () => {
        const user = userEvent.setup();
        renderRows();
        await user.click(screen.getByRole('button', {name: 'Expand details for Bob'}));
        const rows = screen.getAllByRole('row').slice(1);
        expect(rows.map((r) => r.getAttribute('aria-rowindex'))).toEqual(['1', '2', '3', '4']);
        expect(rows[1]).toHaveTextContent('Details for Bob');
    });

    it('counts open detail rows in aria-rowcount, so no row index exceeds it', async () => {
        const user = userEvent.setup();
        renderRows();
        const table = screen.getByRole('table');
        expect(table).toHaveAttribute('aria-rowcount', '4');
        await user.click(screen.getByRole('button', {name: 'Expand details for Bob'}));
        expect(table).toHaveAttribute('aria-rowcount', '5');
    });

    it('uses the tree and warns when renderRowDetail is combined with getSubRows', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        renderRows({getSubRows: (p) => p.children});
        expect(warn).toHaveBeenCalledWith(expect.stringMatching(/mutually exclusive/));
        expect(screen.getByRole('treegrid')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /details for/})).not.toBeInTheDocument();
    });

    it('does not offer the toggle column in the columns menu', async () => {
        const user = userEvent.setup();
        renderRows({showColumnMenu: true});
        await user.click(screen.getByRole('button', {name: 'Columns'}));
        const items = within(screen.getByRole('menu')).getAllByRole('menuitemcheckbox');
        expect(items.map((i) => i.textContent)).toEqual(['Name', 'Age']);
    });

    it('has no axe violations with a row expanded', async () => {
        const user = userEvent.setup();
        const {container} = renderRows();
        await user.click(screen.getByRole('button', {name: 'Expand details for Bob'}));
        expect(await axe(container)).toHaveNoViolations();
    });

    it('leaves onRowClick alone: Enter activates the row, the toggle does not', async () => {
        const user = userEvent.setup();
        const onRowClick = vi.fn();
        renderRows({onRowClick});
        await user.click(screen.getByRole('button', {name: 'Expand details for Bob'}));
        expect(onRowClick).not.toHaveBeenCalled();

        screen.getAllByRole('row')[1].focus();
        await user.keyboard('{Enter}');
        expect(onRowClick).toHaveBeenCalledTimes(1);
    });
});
