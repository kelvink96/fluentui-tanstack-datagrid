import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {axe} from 'vitest-axe';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import type {GridColumnDef} from './gridFeatures';

type Person = { id: string; name: string; team: string; age: number };

const people: Person[] = [
    {id: 'ada', name: 'Ada', team: 'eng', age: 36},
    {id: 'bob', name: 'Bob', team: 'eng', age: 30},
    {id: 'cyd', name: 'Cyd', team: 'design', age: 28},
    {id: 'dee', name: 'Dee', team: 'ops', age: 41},
    {id: 'eli', name: 'Eli', team: 'eng', age: 25}
];

const columns: GridColumnDef<Person>[] = [
    {accessorKey: 'name', header: 'Name'},
    {accessorKey: 'team', header: 'Team'},
    {accessorKey: 'age', header: 'Age'}
];

type Props = Partial<Parameters<typeof Table<Person>>[0]>;

const wrap = (props: Props) => (
    <FluentProvider theme={webLightTheme}>
        <Table<Person> data={people} columns={columns} getRowId={(p) => p.id} grouping={['team']} {...props}/>
    </FluentProvider>
);
const renderGrouped = (props: Props = {}) => render(wrap(props));

const bodyRows = () => screen.getAllByRole('row').slice(1);
const firstCells = () => bodyRows().map((r) => {
    const cells = within(r).getAllByRole('cell');
    return (cells.find((c) => c.textContent?.trim()) ?? cells[0]).textContent?.trim();
});

afterEach(() => vi.restoreAllMocks());

describe('grouping', () => {
    it('renders one collapsed group row per distinct value, with its count', () => {
        renderGrouped();
        expect(screen.getByRole('treegrid')).toBeInTheDocument();
        expect(firstCells()).toEqual(['eng (3)', 'design (1)', 'ops (1)']);
        expect(bodyRows()[0]).toHaveAttribute('aria-expanded', 'false');
        expect(bodyRows()[0]).toHaveAttribute('aria-level', '1');
    });

    it('shows a group\'s rows when expanded, with the grouped column still visible', async () => {
        const user = userEvent.setup();
        renderGrouped();
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));
        expect(firstCells()).toEqual(['eng (3)', 'Ada', 'Bob', 'Eli', 'design (1)', 'ops (1)']);
        const ada = bodyRows()[1];
        expect(ada).toHaveAttribute('aria-level', '2');
        expect(within(ada).getAllByRole('cell')[1]).toHaveTextContent('eng');
    });

    it('expands a group with ArrowRight', async () => {
        const user = userEvent.setup();
        renderGrouped();
        bodyRows()[0].focus();
        await user.keyboard('{ArrowRight}');
        expect(bodyRows()[0]).toHaveAttribute('aria-expanded', 'true');
    });

    it('gives group rows no checkbox, and select-all covers the rows shown', async () => {
        const user = userEvent.setup();
        const onSelectionChange = vi.fn();
        renderGrouped({selectable: true, onSelectionChange});
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));
        // The select-all checkbox plus one per leaf row; none on the group rows.
        expect(screen.getAllByRole('checkbox')).toHaveLength(1 + 3);

        await user.click(screen.getByRole('checkbox', {name: 'Select all rows'}));
        expect(onSelectionChange.mock.lastCall![0].map((p: Person) => p.name)).toEqual(['Ada', 'Bob', 'Eli']);
    });

    it('resets expansion when the grouping changes, and is a flat table without grouping', async () => {
        const user = userEvent.setup();
        const {rerender} = renderGrouped();
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));

        rerender(wrap({grouping: []}));
        expect(screen.getByRole('table')).toBeInTheDocument();
        expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
        expect(firstCells()).toEqual(['Ada', 'Bob', 'Cyd', 'Dee', 'Eli']);

        rerender(wrap({grouping: ['team']}));
        expect(firstCells()).toEqual(['eng (3)', 'design (1)', 'ops (1)']);
    });

    it('ignores grouping and warns when combined with renderRowDetail', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        renderGrouped({renderRowDetail: () => <div>detail</div>});
        expect(warn).toHaveBeenCalledWith(expect.stringMatching(/mutually exclusive/));
        expect(screen.getByRole('table')).toBeInTheDocument();
        expect(firstCells()).toEqual(['Ada', 'Bob', 'Cyd', 'Dee', 'Eli']);
    });

    it('has no axe violations with a group expanded', async () => {
        const user = userEvent.setup();
        const {container} = renderGrouped();
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));
        expect(await axe(container)).toHaveNoViolations();
    });
    it('lets select-all be cleared again, with the header showing the real state', async () => {
        const user = userEvent.setup();
        const onSelectionChange = vi.fn();
        renderGrouped({selectable: true, onSelectionChange});
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));
        const header = screen.getByRole('checkbox', {name: 'Select all rows'});

        await user.click(header);
        expect(header).toBeChecked();
        await user.click(header);
        expect(header).not.toBeChecked();
        expect(onSelectionChange).toHaveBeenLastCalledWith([]);
    });

    it('keeps groups open when the data is replaced and getRowId is set', async () => {
        const user = userEvent.setup();
        const {rerender} = renderGrouped();
        await user.click(screen.getByRole('button', {name: 'Expand eng'}));
        rerender(wrap({data: [...people]}));
        await act(async () => {});
        expect(firstCells()).toEqual(['eng (3)', 'Ada', 'Bob', 'Eli', 'design (1)', 'ops (1)']);
    });

    it('tells a controlling consumer when a grouping change collapses the groups', async () => {
        const onExpandedChange = vi.fn();
        const {rerender} = renderGrouped({expanded: {'team:eng': true}, onExpandedChange});
        rerender(wrap({expanded: {'team:eng': true}, onExpandedChange, grouping: ['age']}));
        await act(async () => {});
        expect(onExpandedChange).toHaveBeenCalledWith({});
    });
});
