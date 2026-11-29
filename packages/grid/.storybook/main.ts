import type {StorybookConfig} from '@storybook/react-vite'

const config: StorybookConfig = {
    stories: ['../src/**/*.stories.@(ts|tsx)'],
    addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
    framework: {
        name: '@storybook/react-vite',
        options: {
            // The package vite.config.ts is a library build; use a plain app config here.
            builder: {viteConfigPath: '.storybook/vite.config.ts'},
        },
    },
}

export default config
