import {act, render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {axe} from 'vitest-axe';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import type {GridColumnDef} from './gridFeatures';

type TreeNode = { id: string; name: string; kind: string; children?: TreeNode[] };

const tree: TreeNode[] = [
    {
        id: 'a', name: 'Alpha', kind: 'team', children: [
            {id: 'a1', name: 'Alpha one', kind: 'person'},
            {id: 'a2', name: 'Alpha two', kind: 'team', children: [{id: 'a2x', name: 'Alpha deep', kind: 'person'}]}
        ]
    },
    {id: 'b', name: 'Beta', kind: 'team', children: [{id: 'b1', name: 'Beta one', kind: 'person'}]},
    {id: 'c', name: 'Gamma', kind: 'team'}
];

const treeColumns: GridColumnDef<TreeNode>[] = [
    {accessorKey: 'name', header: 'Name', enableColumnFilter: true},
    {accessorKey: 'kind', header: 'Kind'}
];

type Props = Partial<Parameters<typeof Table<TreeNode>>[0]>;

const wrap = (props: Props) => (
    <FluentProvider theme={webLightTheme}>
        <Table<TreeNode> data={tree} columns={treeColumns} getSubRows={(n) => n.children} getRowId={(n) => n.id} {...props}/>
    </FluentProvider>
);
const renderTree = (props: Props = {}) => render(wrap(props));

const treeNames = () => screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[0].textContent?.trim());
const rowNamed = (name: string) =>
    screen.getAllByRole('row').slice(1).find((r) => within(r).getAllByRole('cell')[0].textContent?.trim() === name)!;

describe('tree grid', () => {
    it('shows children only after expanding a parent', async () => {
        const user = userEvent.setup();
        renderTree();
        expect(treeNames()).toEqual(['Alpha', 'Beta', 'Gamma']);

        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
        expect(rowNamed('Alpha')).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('button', {name: 'Collapse Alpha'})).toBeInTheDocument();
    });

    it('uses the treegrid role with aria-level, and aria-expanded only on rows that can expand', async () => {
        const user = userEvent.setup();
        renderTree();
        expect(screen.getByRole('treegrid')).toBeInTheDocument();
        expect(rowNamed('Alpha')).toHaveAttribute('aria-level', '1');
        expect(rowNamed('Alpha')).toHaveAttribute('aria-expanded', 'false');
        expect(rowNamed('Gamma')).not.toHaveAttribute('aria-expanded');

        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        expect(rowNamed('Alpha one')).toHaveAttribute('aria-level', '2');
        expect(rowNamed('Alpha one')).not.toHaveAttribute('aria-expanded');
    });

    it('expands with ArrowRight, collapses with ArrowLeft, and moves to the parent with ArrowLeft on a child', async () => {
        const user = userEvent.setup();
        renderTree();
        rowNamed('Alpha').focus();
        await user.keyboard('{ArrowRight}');
        expect(rowNamed('Alpha')).toHaveAttribute('aria-expanded', 'true');

        rowNamed('Alpha one').focus();
        await user.keyboard('{ArrowLeft}');
        expect(rowNamed('Alpha')).toHaveFocus();

        await user.keyboard('{ArrowLeft}');
        expect(rowNamed('Alpha')).toHaveAttribute('aria-expanded', 'false');
        expect(treeNames()).toEqual(['Alpha', 'Beta', 'Gamma']);
    });

    it('lets a controlled expanded state win over defaultExpanded', () => {
        renderTree({expanded: {a: true}, defaultExpanded: true});
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
    });

    it('expands every row on first render with defaultExpanded', () => {
        renderTree({defaultExpanded: true});
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Alpha deep', 'Beta', 'Beta one', 'Gamma']);
    });

    it('tells the consumer when expansion changes', async () => {
        const user = userEvent.setup();
        const onExpandedChange = vi.fn();
        renderTree({onExpandedChange});
        await user.click(screen.getByRole('button', {name: 'Expand Beta'}));
        expect(onExpandedChange).toHaveBeenLastCalledWith({b: true});
    });

    it('counts top-level rows per page, keeping children with their parent', async () => {
        const user = userEvent.setup();
        renderTree({initialPageSize: 2, showPageCount: true});
        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta']);
        expect(screen.getByText(/of 3 rows/)).toBeInTheDocument();
    });

    it('has no axe violations with a row expanded', async () => {
        const user = userEvent.setup();
        const {container} = renderTree();
        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        expect(await axe(container)).toHaveNoViolations();
    });

    it('shows no chevron for a lone top-level row without children', () => {
        renderTree({data: [tree[2]]});
        expect(screen.queryByRole('button', {name: /Expand|Collapse/})).not.toBeInTheDocument();
    });

    it('keeps the parent visible, expanded, when a filter matches only its child', async () => {
        const user = userEvent.setup();
        renderTree();
        await user.type(screen.getByRole('textbox', {name: 'Filter Name'}), 'Beta one');
        expect(treeNames()).toEqual(['Beta', 'Beta one']);
    });

    it('keeps expansion when data is replaced and getRowId is set', async () => {
        const user = userEvent.setup();
        const {rerender} = renderTree();
        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        rerender(wrap({data: [...tree]}));
        // TanStack resets expansion in a microtask after the data changes, so look after it has run.
        await act(async () => {});
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
    });

    it('resets expansion when the number of rows changes and there is no getRowId', async () => {
        const user = userEvent.setup();
        const {rerender} = renderTree({getRowId: undefined});
        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        rerender(wrap({data: tree.slice(0, 2), getRowId: undefined}));
        expect(treeNames()).toEqual(['Alpha', 'Beta']);
    });

    it('moves the chevron to the next visible data column when the first is hidden', async () => {
        const user = userEvent.setup();
        renderTree({showColumnMenu: true});
        await user.click(screen.getByRole('button', {name: 'Columns'}));
        await user.click(screen.getByRole('menuitemcheckbox', {name: 'Name'}));
        const firstRow = screen.getAllByRole('row')[1];
        expect(within(within(firstRow).getAllByRole('cell')[0]).getByRole('button', {name: /Expand/})).toBeInTheDocument();
    });
    it('selects tree rows independently and reports selected children', async () => {
        const user = userEvent.setup();
        const onSelectionChange = vi.fn();
        renderTree({selectable: true, defaultExpanded: true, onSelectionChange});
        const child = tree[0].children![0];

        await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
        expect(onSelectionChange).toHaveBeenLastCalledWith([child]);

        await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
        expect(onSelectionChange).toHaveBeenLastCalledWith([tree[0], child]);
    });
    it('keeps expansion after a filter is typed and cleared', async () => {
        const user = userEvent.setup();
        renderTree();
        await user.click(screen.getByRole('button', {name: 'Expand Alpha'}));
        const filter = screen.getByRole('textbox', {name: 'Filter Name'});
        await user.type(filter, 'Beta one');
        await user.clear(filter);
        await act(async () => {});
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
    });

    it('does not tell a controlling consumer to reset when the data is replaced', async () => {
        const onExpandedChange = vi.fn();
        const {rerender} = renderTree({expanded: {a: true}, onExpandedChange});
        rerender(wrap({expanded: {a: true}, onExpandedChange, data: [...tree]}));
        await act(async () => {});
        expect(onExpandedChange).not.toHaveBeenCalled();
        expect(treeNames()).toEqual(['Alpha', 'Alpha one', 'Alpha two', 'Beta', 'Gamma']);
    });

    it('disables the chevrons while a filter shows every match expanded, and ArrowLeft goes to the parent', async () => {
        const user = userEvent.setup();
        renderTree();
        await user.type(screen.getByRole('textbox', {name: 'Filter Name'}), 'Beta one');
        const chevron = screen.getByRole('button', {name: 'Collapse Beta'});
        expect(chevron).toBeDisabled();
        expect(treeNames()).toEqual(['Beta', 'Beta one']);

        rowNamed('Beta').focus();
        await user.keyboard('{ArrowLeft}');
        expect(treeNames()).toEqual(['Beta', 'Beta one']);

        rowNamed('Beta one').focus();
        await user.keyboard('{ArrowLeft}');
        expect(rowNamed('Beta')).toHaveFocus();
    });

    it('selects only the top-level rows with select-all, and the header agrees with the rows', async () => {
        const user = userEvent.setup();
        const onSelectionChange = vi.fn();
        renderTree({selectable: true, defaultExpanded: true, onSelectionChange});
        const header = screen.getByRole('checkbox', {name: 'Select all rows'});

        await user.click(header);
        expect(onSelectionChange).toHaveBeenLastCalledWith([tree[0], tree[1], tree[2]]);
        expect(header).toBeChecked();

        // A child was never part of select-all, so selecting one does not change the header.
        await user.click(screen.getByRole('checkbox', {name: 'Select row 2'}));
        expect(header).toBeChecked();

        // Unselecting a top-level row makes the header mixed, and clicking it selects the rest again.
        await user.click(screen.getByRole('checkbox', {name: 'Select row 1'}));
        expect(header).toBePartiallyChecked();
        await user.click(header);
        expect(header).toBeChecked();
        await user.click(header);
        expect(header).not.toBeChecked();
        expect(onSelectionChange.mock.lastCall![0].map((n: TreeNode) => n.id)).toEqual(['a1']);
    });

    it('keeps aria-rowindex within aria-rowcount when children are shown', () => {
        renderTree({defaultExpanded: true});
        const count = Number(screen.getByRole('treegrid').getAttribute('aria-rowcount'));
        const last = Math.max(...screen.getAllByRole('row').slice(1).map((r) => Number(r.getAttribute('aria-rowindex'))));
        expect(last).toBeLessThanOrEqual(count);
        // Three top-level rows, four children and the header row.
        expect(count).toBe(8);
    });

    describe('with virtualize', () => {
        afterEach(() => vi.restoreAllMocks());

        it('counts top-level rows, not expanded ones, for aria-setsize', () => {
            vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
            renderTree({virtualize: true, virtualHeight: 400, rowHeight: 40, defaultExpanded: true});
            const first = screen.getAllByRole('row').filter((r) => r.hasAttribute('aria-level'))[0];
            expect(first).toHaveAttribute('aria-level', '1');
            expect(first).toHaveAttribute('aria-setsize', '3');
            expect(screen.getByRole('treegrid')).toHaveAttribute('aria-rowcount', '8');
        });
    });
});
