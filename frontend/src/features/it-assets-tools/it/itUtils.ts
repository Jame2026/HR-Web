export const initials = (first?: string, last?: string): string =>
    `${first?.[0] || ''}${last?.[0] || ''}`.toUpperCase();

/** Person name as shown across HR (Leave form): display name first, then "Last First". */
export function personName(person?: { first_name?: string | null; last_name?: string | null; display_name?: string | null } | null): string {
    if (!person) return "";
    const display = person.display_name?.replace(/\s+/g, " ").trim();
    return display || `${person.last_name ?? ""} ${person.first_name ?? ""}`.replace(/\s+/g, " ").trim();
}
