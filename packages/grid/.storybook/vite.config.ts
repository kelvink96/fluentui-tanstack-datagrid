import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'

// Storybook-only Vite config, kept apart from the library build in ../vite.config.ts.
export default defineConfig({
    plugins: [react()],
})
