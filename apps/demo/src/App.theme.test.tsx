import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from './App';

const STORAGE_KEY = 'theme-mode';

type Listener = (e: { matches: boolean }) => void;

/** Installs a controllable `matchMedia` and returns a function to flip the OS preference. */
const mockSystemTheme = (initialDark: boolean) => {
    let dark = initialDark;
    const listeners = new Set<Listener>();
    vi.stubGlobal('matchMedia', (query: string) => ({
        get matches() {
            return query.includes('dark') ? dark : !dark;
        },
        media: query,
        addEventListener: (_: string, l: Listener) => listeners.add(l),
        removeEventListener: (_: string, l: Listener) => listeners.delete(l)
    }));
    return (next: boolean) => {
        dark = next;
        listeners.forEach((l) => l({matches: next}));
    };
};

const activeTheme = () => document.querySelector('[data-theme]')?.getAttribute('data-theme');

const choose = async (name: RegExp) => {
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', {name: /theme/i}));
    await user.click(await screen.findByRole('menuitemradio', {name}));
};

beforeEach(() => {
    window.localStorage.clear();
});

afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
});

describe('theme switch', () => {
    it('follows the system preference by default', () => {
        mockSystemTheme(true);
        render(<App/>);
        expect(activeTheme()).toBe('dark');
    });

    it('offers Light, Dark and System and applies the choice', async () => {
        mockSystemTheme(true);
        render(<App/>);
        const user = userEvent.setup();
        await user.click(screen.getByRole('button', {name: /theme/i}));
        expect(await screen.findAllByRole('menuitemradio')).toHaveLength(3);
        await user.click(screen.getByRole('menuitemradio', {name: /light/i}));
        expect(activeTheme()).toBe('light');
    });

    it('updates live when the system preference changes in System mode', () => {
        const setSystemDark = mockSystemTheme(false);
        render(<App/>);
        expect(activeTheme()).toBe('light');
        setSystemDark(true);
        return vi.waitFor(() => expect(activeTheme()).toBe('dark'));
    });

    it('ignores system changes once an explicit theme is chosen', async () => {
        const setSystemDark = mockSystemTheme(false);
        render(<App/>);
        await choose(/light/i);
        setSystemDark(true);
        expect(activeTheme()).toBe('light');
    });

    it('persists the choice and restores it on the next load', async () => {
        mockSystemTheme(false);
        const {unmount} = render(<App/>);
        await choose(/dark/i);
        expect(window.localStorage.getItem(STORAGE_KEY)).toBe('dark');
        unmount();
        render(<App/>);
        expect(activeTheme()).toBe('dark');
    });

    it('still works when storage throws', async () => {
        mockSystemTheme(false);
        vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
            throw new Error('blocked');
        });
        render(<App/>);
        expect(activeTheme()).toBe('light');
        await choose(/dark/i);
        expect(activeTheme()).toBe('dark');
        vi.restoreAllMocks();
    });
});
