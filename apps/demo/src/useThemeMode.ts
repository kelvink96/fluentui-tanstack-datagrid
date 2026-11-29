import {useCallback, useEffect, useState} from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'theme-mode';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const isMode = (value: unknown): value is ThemeMode =>
    value === 'light' || value === 'dark' || value === 'system';

const darkQuery = () =>
    typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : undefined;

const readStoredMode = (): ThemeMode => {
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (isMode(stored)) return stored;
    } catch {
        // Storage can be blocked (private windows, site settings); fall back to the default.
    }
    return 'system';
};

/** Theme preference (light, dark or follow the OS) and the theme it resolves to. */
export const useThemeMode = () => {
    const [mode, setModeState] = useState<ThemeMode>(readStoredMode);
    const [systemDark, setSystemDark] = useState(() => darkQuery()?.matches ?? false);

    useEffect(() => {
        const query = darkQuery();
        if (!query) return;
        const onChange = (e: { matches: boolean }) => setSystemDark(e.matches);
        query.addEventListener('change', onChange);
        return () => query.removeEventListener('change', onChange);
    }, []);

    const setMode = useCallback((next: ThemeMode) => {
        setModeState(next);
        try {
            window.localStorage.setItem(STORAGE_KEY, next);
        } catch {
            // Not persisted; the choice still applies for this visit.
        }
    }, []);

    const resolved: ResolvedTheme = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
    return {mode, resolved, setMode};
};
