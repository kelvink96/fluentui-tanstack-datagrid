import {useSyncExternalStore} from 'react';

export type Route = 'landing' | 'demo';

const subscribe = (cb: () => void) => {
    window.addEventListener('hashchange', cb);
    return () => window.removeEventListener('hashchange', cb);
};

const getHash = () => window.location.hash;

/** Minimal hash router: `#/demo` shows the demo, anything else the landing page. Works on any static host. */
export function useRoute(): Route {
    const hash = useSyncExternalStore(subscribe, getHash);
    return hash === '#/demo' ? 'demo' : 'landing';
}
