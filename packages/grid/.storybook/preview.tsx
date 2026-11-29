import type {Decorator, Preview} from '@storybook/react-vite'
import {FluentProvider, webDarkTheme, webLightTheme} from '@fluentui/react-components'

const withFluentProvider: Decorator = (Story, context) => {
    const dark = context.globals.theme === 'dark'
    return (
        <FluentProvider
            theme={dark ? webDarkTheme : webLightTheme}
            style={{padding: 16, minHeight: '100vh', boxSizing: 'border-box'}}
        >
            <Story/>
        </FluentProvider>
    )
}

const preview: Preview = {
    decorators: [withFluentProvider],
    globalTypes: {
        theme: {
            description: 'Fluent theme',
            toolbar: {
                title: 'Theme',
                icon: 'mirror',
                items: [
                    {value: 'light', title: 'Light'},
                    {value: 'dark', title: 'Dark'},
                ],
                dynamicTitle: true,
            },
        },
    },
    initialGlobals: {theme: 'light'},
    parameters: {
        layout: 'fullscreen',
        controls: {expanded: true},
        a11y: {test: 'todo'},
    },
    tags: ['autodocs'],
}

export default preview
