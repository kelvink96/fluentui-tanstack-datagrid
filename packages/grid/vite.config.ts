import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

// Library build: ESM only. Peer dependencies stay external; type declarations
// are emitted separately by `tsc -p tsconfig.build.json` (see the build script).
export default defineConfig({
    plugins: [react()],
    build: {
        lib: {
            entry: 'src/index.ts',
            formats: ['es'],
            fileName: 'index',
        },
        rolldownOptions: {
            external: [
                /^react(\/.*)?$/,
                /^react-dom(\/.*)?$/,
                /^@fluentui\/.*/,
                /^@tanstack\/.*/,
            ],
        },
    },
})
