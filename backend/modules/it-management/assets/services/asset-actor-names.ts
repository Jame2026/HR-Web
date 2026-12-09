import type { PrismaClient } from '@prisma/client';
import { phoneLoginVariants } from '../../../auth/services/auth-identifiers.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';

export interface ActorEmployee {
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
}

type EmployeeReader = Pick<PrismaClient, 'employees'>;

/**
 * Login identifiers an audit `actor_name` can match: an email, or a phone login's numbers.
 */
export function actorIdentifiers(actor: string): { email: string; phones: string[] } | null {
    const email = actor.trim().toLowerCase();
    if (!email.includes('@')) return null;
    if (!email.endsWith(PHONE_EMAIL_DOMAIN)) return { email, phones: [] };
    const variants = phoneLoginVariants(email.slice(0, -PHONE_EMAIL_DOMAIN.length));
    return { email, phones: variants?.phones ?? [] };
}

/**
 * Formats an employee display name using the same surname-first fallback as asset handovers.
 */
function fullName(employee: ActorEmployee): string | null {
    return (
        [employee.first_name, employee.last_name]
            .map((part) => part?.trim())
            .filter(Boolean)
            .join(' ') || null
    );
}

/**
 * The employee's name for an audit actor, or null when no single employee matches.
 */
export function matchActorName(actor: string, employees: ActorEmployee[]): string | null {
    const ids = actorIdentifiers(actor);
    if (!ids) return null;
    const byEmail = employees.filter((employee) => employee.email?.trim().toLowerCase() === ids.email);
    const matches = byEmail.length
        ? byEmail
        : employees.filter((employee) => employee.phone && ids.phones.includes(employee.phone.trim()));
    /**
     * Never guess between two people who share a login identifier.
     */
    return matches.length === 1 ? fullName(matches[0]) : null;
}

/**
 * Audit logs store the actor's login email (a phone login stores a synthetic
 * `<phone>@phone.hrmsystem.local` address). Resolve those to employee names for
 * display. Unmatched actors are kept as they are.
 */
export async function resolveActorNames(
    db: EmployeeReader,
    actors: (string | null | undefined)[]
): Promise<Map<string, string>> {
    const unique = [...new Set(actors.filter((actor): actor is string => !!actor?.includes('@')))];
    const lookups = unique.map((actor) => ({ actor, ids: actorIdentifiers(actor)! }));
    const names = new Map<string, string>();
    if (!lookups.length) return names;

    const employees = await db.employees.findMany({
        where: {
            deleted_at: null,
            OR: [
                ...lookups.map(({ ids }) => ({ email: { equals: ids.email, mode: 'insensitive' as const } })),
                ...(lookups.some(({ ids }) => ids.phones.length)
                    ? [{ phone: { in: [...new Set(lookups.flatMap(({ ids }) => ids.phones))] } }]
                    : []),
            ],
        },
        select: { first_name: true, last_name: true, email: true, phone: true },
    });
    for (const { actor } of lookups) {
        const name = matchActorName(actor, employees);
        if (name) names.set(actor, name);
    }
    return names;
}
