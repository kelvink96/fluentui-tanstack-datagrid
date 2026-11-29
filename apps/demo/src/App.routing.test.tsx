import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it} from 'vitest';
import {axe} from 'vitest-axe';
import App from './App';

afterEach(() => {
    window.location.hash = '';
});

describe('App routing', () => {
    it('shows the landing page at the root with a link to the demo', () => {
        render(<App/>);
        expect(screen.getByRole('heading', {level: 1})).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
        expect(screen.getAllByRole('link', {name: /live demo/i})[0]).toHaveAttribute('href', '#/demo');
    });

    it('shows the demo table at #/demo with a way back', () => {
        window.location.hash = '#/demo';
        render(<App/>);
        expect(screen.getByRole('table')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /back to home/i})).toHaveAttribute('href', '#/');
    });

    it('navigates to the demo when the demo link is followed', async () => {
        const user = userEvent.setup();
        render(<App/>);
        await user.click(screen.getAllByRole('link', {name: /live demo/i})[0]);
        expect(await screen.findByRole('table')).toBeInTheDocument();
    });

    it('lists honest features and a "not yet" section', () => {
        render(<App/>);
        expect(screen.getByRole('heading', {name: /features/i})).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: /not yet/i})).toBeInTheDocument();
    });

    it('shows a usage snippet and GitHub link', () => {
        render(<App/>);
        expect(screen.getByText(/<Table/)).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /github/i})).toHaveAttribute('href', expect.stringContaining('github.com/kelvink96/fluentui-tanstack-datagrid'));
    });

    it('links to the hosted Storybook', () => {
        render(<App/>);
        expect(screen.getByRole('link', {name: /storybook/i})).toHaveAttribute('href', 'https://kelvink96.github.io/fluentui-tanstack-datagrid/');
    });

    it('toggles between light and dark theme', async () => {
        const user = userEvent.setup();
        render(<App/>);
        const toggle = screen.getByRole('button', {name: /dark theme|light theme/i});
        const before = toggle.getAttribute('aria-label');
        await user.click(toggle);
        expect(screen.getByRole('button', {name: /dark theme|light theme/i}).getAttribute('aria-label')).not.toBe(before);
    });

    it('has no axe violations on the landing page', async () => {
        const {container} = render(<App/>);
        expect(await axe(container)).toHaveNoViolations();
    });
});
