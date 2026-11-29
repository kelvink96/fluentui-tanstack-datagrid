import {render, screen, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import App from './App';
import {sampleUsers} from './constants';

const first = sampleUsers[0];

const renderDemo = () => {
    window.location.hash = '#/demo';
    return render(<App/>);
};

const rowFor = (name: string) => screen.getByRole('row', {name: new RegExp(name)});

afterEach(() => {
    window.location.hash = '';
    vi.restoreAllMocks();
});

describe('Demo row actions', () => {
    it('opens a labelled details drawer from the View button', async () => {
        const user = userEvent.setup();
        const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
        renderDemo();
        await user.click(within(rowFor(first.User.Title)).getByRole('button', {name: `View ${first.User.Title}`}));

        const drawer = await screen.findByRole('dialog', {name: `Details for ${first.User.Title}`});
        expect(within(drawer).getByText(first.User.EMail)).toBeInTheDocument();
        expect(alertSpy).not.toHaveBeenCalled();
    });

    it('closes the drawer and returns focus to the View button', async () => {
        const user = userEvent.setup();
        renderDemo();
        const viewButton = within(rowFor(first.User.Title)).getByRole('button', {name: `View ${first.User.Title}`});
        await user.click(viewButton);
        const drawer = await screen.findByRole('dialog', {name: `Details for ${first.User.Title}`});
        await user.click(within(drawer).getByRole('button', {name: /close/i}));
        await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect(viewButton).toHaveFocus();
    });

    it('has no leftover documentation menu items', async () => {
        const user = userEvent.setup();
        renderDemo();
        await user.click(within(rowFor(first.User.Title)).getByRole('button', {name: `More actions for ${first.User.Title}`}));
        const items = (await screen.findAllByRole('menuitem')).map((i) => i.textContent);
        expect(items).toEqual(['Copy email', 'Delete']);
    });

    it('asks for confirmation before deleting and removes the row on confirm', async () => {
        const user = userEvent.setup();
        renderDemo();
        await user.click(within(rowFor(first.User.Title)).getByRole('button', {name: `More actions for ${first.User.Title}`}));
        await user.click(await screen.findByRole('menuitem', {name: 'Delete'}));

        const dialog = await screen.findByRole('alertdialog', {name: /delete/i});
        expect(within(dialog).getByText(new RegExp(first.User.Title))).toBeInTheDocument();
        expect(screen.getByText(first.User.Title)).toBeInTheDocument();

        await user.click(within(dialog).getByRole('button', {name: 'Delete'}));
        await vi.waitFor(() => expect(screen.queryByText(first.User.Title)).not.toBeInTheDocument());
    });

    it('keeps the row when the delete is cancelled', async () => {
        const user = userEvent.setup();
        renderDemo();
        await user.click(within(rowFor(first.User.Title)).getByRole('button', {name: `More actions for ${first.User.Title}`}));
        await user.click(await screen.findByRole('menuitem', {name: 'Delete'}));
        const dialog = await screen.findByRole('alertdialog');
        await user.click(within(dialog).getByRole('button', {name: 'Cancel'}));
        await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
        expect(screen.getByText(first.User.Title)).toBeInTheDocument();
    });

    it('copies the email from the menu', async () => {
        const user = userEvent.setup();
        renderDemo();
        const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
        await user.click(within(rowFor(first.User.Title)).getByRole('button', {name: `More actions for ${first.User.Title}`}));
        await user.click(await screen.findByRole('menuitem', {name: 'Copy email'}));
        expect(writeText).toHaveBeenCalledWith(first.User.EMail);
    });
});
