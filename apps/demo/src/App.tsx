import {Button, FluentProvider, webDarkTheme, webLightTheme} from '@fluentui/react-components';
import {ArrowLeftRegular} from '@fluentui/react-icons';
import {Flex} from './components/Flex';
import {Landing} from './pages/Landing';
import Demo from './pages/Demo';
import {ThemeToggle} from './components/ThemeToggle';
import {useRoute} from './useRoute';
import {useThemeMode} from './useThemeMode';

import './App.css';

function App() {
    const route = useRoute();
    const {mode, resolved, setMode} = useThemeMode();

    return (
        <FluentProvider
            theme={resolved === 'dark' ? webDarkTheme : webLightTheme}
            data-theme={resolved}
            style={{minHeight: '100vh'}}
        >
            <header>
                <Flex justify="space-between" style={{padding: '12px 16px'}}>
                    {route === 'demo'
                        ? <Button as="a" href="#/" appearance="subtle" icon={<ArrowLeftRegular/>}>Back to home</Button>
                        : <span/>}
                    <ThemeToggle mode={mode} onChange={setMode}/>
                </Flex>
            </header>
            {route === 'demo' ? <Demo/> : <Landing/>}
        </FluentProvider>
    );
}

export default App;
