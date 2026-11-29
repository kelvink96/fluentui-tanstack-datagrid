import {useState} from 'react';
import {Button, FluentProvider, webDarkTheme, webLightTheme} from '@fluentui/react-components';
import {ArrowLeftRegular, WeatherMoonRegular, WeatherSunnyRegular} from '@fluentui/react-icons';
import {Flex} from './components/Flex';
import {Landing} from './pages/Landing';
import Demo from './pages/Demo';
import {useRoute} from './useRoute';

import './App.css';

const prefersDark = () =>
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;

function App() {
    const route = useRoute();
    const [dark, setDark] = useState(prefersDark);

    return (
        <FluentProvider theme={dark ? webDarkTheme : webLightTheme} style={{minHeight: '100vh'}}>
            <header>
                <Flex justify="space-between" style={{padding: '12px 16px'}}>
                    {route === 'demo'
                        ? <Button as="a" href="#/" appearance="subtle" icon={<ArrowLeftRegular/>}>Back to home</Button>
                        : <span/>}
                    <Button
                        appearance="subtle"
                        icon={dark ? <WeatherSunnyRegular/> : <WeatherMoonRegular/>}
                        aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                        onClick={() => setDark((d) => !d)}
                    />
                </Flex>
            </header>
            {route === 'demo' ? <Demo/> : <Landing/>}
        </FluentProvider>
    );
}

export default App;
