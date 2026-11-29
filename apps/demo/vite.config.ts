/// <reference types="vitest/config" />
import {defaultClientConditions, defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

// Node 25+ ships its own `localStorage` that, without --localstorage-file, shadows
// jsdom's and is unusable. Turn it off for tests there; older Node rejects the flag.
declare const process: {versions: {node: string}};
const nodeMajor = Number(process.versions.node.split('.')[0]);
const execArgv = nodeMajor >= 25 ? ['--no-experimental-webstorage'] : [];

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    resolve: {
        // Resolve the workspace grid package from source so dev, test and
        // typecheck don't need a prior build of packages/grid.
        conditions: ['source', ...defaultClientConditions],
    },
    test: {
        environment: 'jsdom',
        setupFiles: ['../../test/setup.ts'],
        globals: true,
        execArgv,
    },
})
