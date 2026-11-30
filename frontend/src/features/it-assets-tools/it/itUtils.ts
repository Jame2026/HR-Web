export const initials = (first?: string, last?: string): string =>
    `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase();

/** Person name as shown across HR (Leave form): display name first, then "Last First". */
export { personName } from "./components/assignments/assignmentRecords";
