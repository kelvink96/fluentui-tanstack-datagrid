import {Body1, Button, Card, Subtitle1, Title1, Title3, tokens} from '@fluentui/react-components';
import {ArrowRightRegular, BookRegular, CodeRegular} from '@fluentui/react-icons';
import {Flex} from '../components/Flex';

export const REPO_URL = 'https://github.com/kelvink96/fluentui-tanstack-datagrid';
export const STORYBOOK_URL = 'https://kelvink96.github.io/fluentui-tanstack-datagrid/';

const features = [
    'Fluent UI styling on top of headless TanStack Table',
    'Column sorting with correct aria-sort state',
    'Pagination with page size and go-to-page controls',
    'Keyboard-operable rows and an accessibility test suite (axe)',
    'Custom cell rendering, e.g. avatars and action menus',
];

const notYet = [
    'Row selection and column visibility menu',
    'Column resize handles',
    'Per-column filters',
    'Server-side pagination and sorting',
    'Virtualisation for large datasets',
    'Publishing to npm (the package is built and ready, not yet released)',
];

const usage = `import {Table, GridColumnDef} from 'fluentui-tanstack-datagrid';

const columns: GridColumnDef<User>[] = [
  {accessorKey: 'name', header: 'Name'},
  {accessorKey: 'email', header: 'Email'},
];

<Table data={users} columns={columns} showPagination />`;

export function Landing() {
    return (
        <main style={{maxWidth: 960, margin: '0 auto', padding: '2rem 16px'}}>
            <section aria-labelledby="hero">
                <Flex direction="column" align="flex-start" wrap="nowrap" gap="16px">
                    <Title1 as="h1" id="hero">Fluent UI x TanStack DataGrid</Title1>
                    <Subtitle1 as="p">
                        An accessible data grid that pairs the Fluent 2 design language with the flexibility of TanStack Table.
                    </Subtitle1>
                    <Flex gap="12px">
                        <Button as="a" href="#/demo" appearance="primary" icon={<ArrowRightRegular/>} iconPosition="after">
                            Live demo
                        </Button>
                        <Button as="a" href={STORYBOOK_URL} target="_blank" rel="noreferrer" icon={<BookRegular/>}>
                            Storybook
                        </Button>
                        <Button as="a" href={REPO_URL} target="_blank" rel="noreferrer" icon={<CodeRegular/>}>
                            GitHub
                        </Button>
                    </Flex>
                    <img
                        src="/showcase.png"
                        alt="Screenshot of the data grid showing a sortable, paginated user table"
                        style={{
                            width: '100%',
                            height: 'auto',
                            borderRadius: tokens.borderRadiusXLarge,
                            border: `1px solid ${tokens.colorNeutralStroke2}`,
                        }}
                    />
                </Flex>
            </section>

            <section aria-labelledby="features" style={{marginTop: '3rem'}}>
                <Flex direction="column" align="stretch" wrap="nowrap" gap="16px">
                    <Title3 as="h2" id="features">Features</Title3>
                    <Card>
                        <ul style={{margin: 0, paddingLeft: '1.25rem'}}>
                            {features.map((f) => <li key={f}><Body1>{f}</Body1></li>)}
                        </ul>
                    </Card>
                    <Title3 as="h2">Not yet</Title3>
                    <Card>
                        <ul style={{margin: 0, paddingLeft: '1.25rem'}}>
                            {notYet.map((f) => <li key={f}><Body1>{f}</Body1></li>)}
                        </ul>
                    </Card>
                </Flex>
            </section>

            <section aria-labelledby="usage" style={{marginTop: '3rem'}}>
                <Flex direction="column" align="stretch" wrap="nowrap" gap="16px">
                    <Title3 as="h2" id="usage">Usage</Title3>
                    <Body1>
                        The grid is the <code>fluentui-tanstack-datagrid</code> package in <code>packages/grid</code>, not yet on npm. Peer dependencies:{' '}
                        <code>@fluentui/react-components</code> and <code>@tanstack/react-table</code>.
                    </Body1>
                    <pre
                        tabIndex={0}
                        aria-label="Usage example"
                        style={{
                            margin: 0,
                            padding: '16px',
                            overflowX: 'auto',
                            borderRadius: tokens.borderRadiusMedium,
                            background: tokens.colorNeutralBackground3,
                        }}
                    >
                        <code>{usage}</code>
                    </pre>
                </Flex>
            </section>
        </main>
    );
}
