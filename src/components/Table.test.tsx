import {render, screen} from '@testing-library/react';
import {FluentProvider, webLightTheme} from '@fluentui/react-components';
import {describe, expect, it} from 'vitest';
import {Table} from './Table';

describe('Table', () => {
    it('renders rows', () => {
        render(
            <FluentProvider theme={webLightTheme}>
                <Table data={[{name: 'A'}]} columns={[{accessorKey: 'name', header: 'Name'}]}/>
            </FluentProvider>
        );
        expect(screen.getByText('A')).toBeInTheDocument();
    });
});
