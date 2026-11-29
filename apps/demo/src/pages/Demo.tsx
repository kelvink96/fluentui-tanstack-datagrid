import {
    Button,
    Card,
    CardHeader,
    Dialog,
    DialogActions,
    DialogBody,
    DialogContent,
    DialogSurface,
    DialogTitle,
    DrawerBody,
    DrawerHeader,
    DrawerHeaderTitle,
    Menu,
    MenuItem,
    MenuList,
    MenuPopover,
    MenuTrigger,
    OverlayDrawer,
    SearchBox,
    Text,
    Title3,
    tokens,
    useRestoreFocusTarget
} from "@fluentui/react-components"
import {
    bundleIcon,
    CopyFilled,
    CopyRegular,
    DeleteFilled,
    DeleteRegular,
    EyeFilled,
    EyeRegular,
    Dismiss24Regular,
    MoreHorizontalFilled,
    MoreHorizontalRegular
} from "@fluentui/react-icons";

import {GridColumnDef, Table} from 'fluentui-tanstack-datagrid';
import {Flex} from '../components/Flex';
import {UserAvatar} from '../components/UserAvatar';

import {dateFormatter} from "../utils";

import {sampleUsers, UserData} from "../constants";

import {useMemo, useState} from "react";

const ViewIcon = bundleIcon(EyeFilled, EyeRegular)
const CopyIcon = bundleIcon(CopyFilled, CopyRegular)
const DeleteIcon = bundleIcon(DeleteFilled, DeleteRegular)
const MenuIcon = bundleIcon(MoreHorizontalFilled, MoreHorizontalRegular)

type ColumnActions = {
    onView: (user: UserData) => void;
    onDelete: (user: UserData) => void;
};

const copyEmail = async (email: string) => {
    try {
        await navigator.clipboard.writeText(email);
    } catch {
        // Clipboard access can be denied; there is nothing useful to show in a demo.
    }
};

// A component (not inline in the cell) so it can use hooks. The dialog and drawer
// below are controlled and have no trigger, so Fluent needs this attribute on the
// opening elements to return focus to them when they close.
const RowActions = ({user, onView, onDelete}: ColumnActions & {user: UserData}) => {
    const restoreFocusTarget = useRestoreFocusTarget();
    const name = user.User.Title;
    return (
        <Flex wrap="nowrap">
            <Button
                {...restoreFocusTarget}
                icon={<ViewIcon color={tokens.colorPaletteBlueForeground2}/>}
                aria-label={`View ${name}`}
                onClick={() => onView(user)}
            >
                View
            </Button>
            <Menu>
                <MenuTrigger disableButtonEnhancement>
                    <Button {...restoreFocusTarget} icon={<MenuIcon/>} aria-label={`More actions for ${name}`}/>
                </MenuTrigger>
                <MenuPopover>
                    <MenuList>
                        <MenuItem icon={<CopyIcon/>} onClick={() => copyEmail(user.User.EMail)}>
                            Copy email
                        </MenuItem>
                        <MenuItem
                            icon={<DeleteIcon color={tokens.colorPaletteRedForeground1}/>}
                            onClick={() => onDelete(user)}
                        >
                            Delete
                        </MenuItem>
                    </MenuList>
                </MenuPopover>
            </Menu>
        </Flex>
    );
};

const createColumns = ({onView, onDelete}: ColumnActions): GridColumnDef<UserData>[] => [
    {
        id: 'name',
        header: 'Name',
        accessorFn: (row) => row.User.Title,
        cell: ({row}) => {
            return (
                <UserAvatar
                    name={row.original?.User?.Title ?? 'undefined'}
                    email={row.original?.User?.EMail}
                />
            );
        }
    },
    {
        id: 'email',
        header: 'Email',
        accessorFn: (row) => row.User.EMail,
        cell: ({row}) => {
            return <Text className="text-lowercase">{row.original?.User?.EMail}</Text>;
        }
    },
    {
        accessorKey: 'Modified',
        header: 'Modified',
        cell: ({row}) => {
            return <Text>{dateFormatter(row.original.Modified)}</Text>;
        }
    },
    {
        id: 'actions',
        header: 'Actions',
        cell: ({row}) => <RowActions user={row.original} onView={onView} onDelete={onDelete}/>
    }
];

function Demo() {
    const [searchQuery, setSearchQuery] = useState('');
    const [users, setUsers] = useState<UserData[]>(sampleUsers);
    const [viewing, setViewing] = useState<UserData | null>(null);
    const [deleting, setDeleting] = useState<UserData | null>(null);

    const columns = useMemo(() => createColumns({onView: setViewing, onDelete: setDeleting}), []);

    // Filter data based on search query
    const filteredData = useMemo(() => {
        return users.filter(user => {
            const searchTerm = searchQuery.toLowerCase();
            const userName = user.User.Title.toLowerCase();
            const userEmail = user.User.EMail.toLowerCase();

            return userName.includes(searchTerm) || userEmail.includes(searchTerm);
        });
    }, [users, searchQuery]);

    return (
        <main>
            <Card>
                <CardHeader
                    header={<Title3>Fluentui x Tanstack DataGrid</Title3>}
                    action={<SearchBox
                        placeholder="Search users..."
                        value={searchQuery}
                        onChange={(_e, data) => setSearchQuery(data.value)}
                    />}
                />
                <Table data={filteredData} columns={columns} showPagination showPageCount/>
            </Card>
            <Flex justify="center" style={{marginTop: "3rem"}}>
                <Text>
                    Built with 💖 by Kelvin - </Text>
                <a href="https://github.com/kelvink96" target="_blank">kelvink96</a>
            </Flex>
            <OverlayDrawer
                open={viewing !== null}
                position="end"
                onOpenChange={(_e, data) => !data.open && setViewing(null)}
                aria-label={viewing ? `Details for ${viewing.User.Title}` : undefined}
            >
                <DrawerHeader>
                    <DrawerHeaderTitle
                        action={
                            <Button
                                appearance="subtle"
                                aria-label="Close"
                                icon={<Dismiss24Regular/>}
                                onClick={() => setViewing(null)}
                            />
                        }
                    >
                        {viewing?.User.Title}
                    </DrawerHeaderTitle>
                </DrawerHeader>
                <DrawerBody>
                    {viewing && (
                        <Flex direction="column" align="flex-start" gap="12px">
                            <UserAvatar name={viewing.User.Title} size={48}/>
                            <Text>{viewing.User.EMail}</Text>
                            <Text>Last modified {dateFormatter(viewing.Modified)}</Text>
                        </Flex>
                    )}
                </DrawerBody>
            </OverlayDrawer>
            <Dialog
                modalType="alert"
                open={deleting !== null}
                onOpenChange={(_e, data) => !data.open && setDeleting(null)}
            >
                <DialogSurface>
                    <DialogBody>
                        <DialogTitle>Delete {deleting?.User.Title}?</DialogTitle>
                        <DialogContent>
                            This removes {deleting?.User.Title} from the demo list. Reload the page to restore it.
                        </DialogContent>
                        <DialogActions>
                            <Button appearance="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
                            <Button
                                appearance="primary"
                                onClick={() => {
                                    const id = deleting?.Id;
                                    setUsers((all) => all.filter((u) => u.Id !== id));
                                    setDeleting(null);
                                }}
                            >
                                Delete
                            </Button>
                        </DialogActions>
                    </DialogBody>
                </DialogSurface>
            </Dialog>
        </main>
    )
}

export default Demo
