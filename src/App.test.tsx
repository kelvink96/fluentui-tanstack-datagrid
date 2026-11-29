import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it} from 'vitest';
import App from './App';
import {sampleUsers} from './constants';

const allNames = sampleUsers.map((u) => u.User.Title).sort((a, b) => a.localeCompare(b));
const nameCells = () =>
    screen.getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].querySelector('.fui-Text:last-child')?.textContent);

afterEach(() => {
    window.location.hash = '';
});

describe('App demo columns', () => {
    it('has distinct Name, Email and Modified headers', () => {
        window.location.hash = '#/demo';
        render(<App/>);
        const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
        expect(headers.slice(0, 3)).toEqual(expect.arrayContaining([
            expect.stringContaining('Name'),
            expect.stringContaining('Email'),
            expect.stringContaining('Modified')
        ]));
        expect(new Set(headers).size).toBe(headers.length);
    });

    it('cycles Name sorting asc -> desc -> none with aria-sort', async () => {
        const user = userEvent.setup();
        window.location.hash = '#/demo';
        render(<App/>);
        const header = screen.getByRole('columnheader', {name: /Name/});
        const original = nameCells();
        expect(header).toHaveAttribute('aria-sort', 'none');

        await user.click(within(header).getByText('Name'));
        expect(header).toHaveAttribute('aria-sort', 'ascending');
        const asc = nameCells();
        expect(asc).toEqual(allNames.slice(0, 10));

        await user.click(within(header).getByText('Name'));
        expect(header).toHaveAttribute('aria-sort', 'descending');
        expect(nameCells()).toEqual([...allNames].reverse().slice(0, 10));

        await user.click(within(header).getByText('Name'));
        expect(header).toHaveAttribute('aria-sort', 'none');
        expect(nameCells()).toEqual(original);
    });
});
