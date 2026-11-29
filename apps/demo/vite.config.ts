/// <reference types="vitest/config" />
import {defaultClientConditions, defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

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
    },
})
