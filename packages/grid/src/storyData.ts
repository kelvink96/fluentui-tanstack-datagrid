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
