import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {axe} from 'vitest-axe';
import {describe, expect, it} from 'vitest';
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

const names = () => screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[0].textContent);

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
});
