import type {GridColumnDef} from './gridFeatures'

// Sample data and columns shared by the stories. Not part of the library build.
export type Person = {
    id: number
    name: string
    email: string
    role: string
    modified: string
}

const roles = ['Designer', 'Engineer', 'Product manager', 'Analyst']
const names = [
    'Ada Lovelace', 'Grace Hopper', 'Alan Turing', 'Katherine Johnson', 'Linus Torvalds',
    'Margaret Hamilton', 'Dennis Ritchie', 'Barbara Liskov', 'Tim Berners-Lee', 'Radia Perlman',
    'Edsger Dijkstra', 'Hedy Lamarr', 'Donald Knuth', 'Frances Allen', 'John McCarthy',
    'Sophie Wilson', 'Ken Thompson', 'Annie Easley', 'Guido van Rossum', 'Shafi Goldwasser',
    'Brian Kernighan', 'Lynn Conway', 'Bjarne Stroustrup', 'Jean Sammet', 'Niklaus Wirth',
]

export const people: Person[] = names.map((name, i) => ({
    id: i + 1,
    name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
    role: roles[i % roles.length],
    modified: new Date(Date.UTC(2026, i % 12, (i % 27) + 1)).toISOString(),
}))

/** `count` people, for stories about large data sets. Names repeat with a number so every row stays distinct. */
export const makePeople = (count: number): Person[] =>
    Array.from({length: count}, (_, i) => {
        const base = people[i % people.length]
        return {...base, id: i + 1, name: `${base.name} ${i + 1}`, email: `person${i + 1}@example.com`}
    })

export const columns: GridColumnDef<Person>[] = [
    {accessorKey: 'name', header: 'Name'},
    {accessorKey: 'email', header: 'Email'},
    {accessorKey: 'role', header: 'Role'},
]

/** A node in the org chart used by the tree grid stories. */
export type OrgNode = {
    id: string
    name: string
    title: string
    reports?: OrgNode[]
}

export const orgChart: OrgNode[] = [
    {
        id: 'ceo', name: 'Grace Hopper', title: 'Chief executive', reports: [
            {
                id: 'eng', name: 'Dennis Ritchie', title: 'VP Engineering', reports: [
                    {id: 'eng-1', name: 'Ken Thompson', title: 'Staff engineer'},
                    {id: 'eng-2', name: 'Barbara Liskov', title: 'Engineering manager', reports: [
                        {id: 'eng-2a', name: 'Sophie Wilson', title: 'Engineer'},
                        {id: 'eng-2b', name: 'Linus Torvalds', title: 'Engineer'},
                    ]},
                ],
            },
            {
                id: 'design', name: 'Lynn Conway', title: 'VP Design', reports: [
                    {id: 'design-1', name: 'Hedy Lamarr', title: 'Principal designer'},
                    {id: 'design-2', name: 'Jean Sammet', title: 'Designer'},
                ],
            },
            {id: 'ops', name: 'Annie Easley', title: 'Head of Operations'},
        ],
    },
    {
        id: 'research', name: 'Alan Turing', title: 'Chief scientist', reports: [
            {id: 'research-1', name: 'Shafi Goldwasser', title: 'Research lead'},
            {id: 'research-2', name: 'Frances Allen', title: 'Researcher'},
        ],
    },
]

export const orgColumns: GridColumnDef<OrgNode>[] = [
    {accessorKey: 'name', header: 'Name', enableColumnFilter: true},
    {accessorKey: 'title', header: 'Title'},
]
