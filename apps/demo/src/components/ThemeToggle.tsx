import {Button, Menu, MenuItemRadio, MenuList, MenuPopover, MenuTrigger} from '@fluentui/react-components';
import {DesktopRegular, WeatherMoonRegular, WeatherSunnyRegular} from '@fluentui/react-icons';
import type {ThemeMode} from '../useThemeMode';

const labels: Record<ThemeMode, string> = {light: 'Light', dark: 'Dark', system: 'System'};
const icons: Record<ThemeMode, React.ReactElement> = {
    light: <WeatherSunnyRegular/>,
    dark: <WeatherMoonRegular/>,
    system: <DesktopRegular/>
};

type Props = {
    mode: ThemeMode;
    onChange: (mode: ThemeMode) => void;
};

export const ThemeToggle = ({mode, onChange}: Props): React.ReactElement => (
    <Menu
        checkedValues={{theme: [mode]}}
        onCheckedValueChange={(_e, data) => {
            const next = data.checkedItems[0] as ThemeMode | undefined;
            if (next) onChange(next);
        }}
    >
        <MenuTrigger disableButtonEnhancement>
            <Button appearance="subtle" icon={icons[mode]} aria-label={`Theme: ${labels[mode]}`}/>
        </MenuTrigger>
        <MenuPopover>
            <MenuList>
                {(Object.keys(labels) as ThemeMode[]).map((value) => (
                    <MenuItemRadio key={value} name="theme" value={value} icon={icons[value]}>
                        {labels[value]}
                    </MenuItemRadio>
                ))}
            </MenuList>
        </MenuPopover>
    </Menu>
);
