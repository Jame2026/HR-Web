import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { ConflictError } from '../../../../utils/http-error.js';

type SettingClient = Pick<Prisma.TransactionClient, 'system_settings'>;

export const SHARED_ASSET_SETTING_KEYS = {
    conditions: 'it_asset_conditions',
    purposes: 'it_asset_purposes',
    brands: 'it_asset_brands',
    categories: 'it_asset_categories',
    categoryTypes: 'it_asset_category_types',
    statusTypes: 'it_asset_status_types',
} as const;

/**
 * Built-in Change Status Types until a business unit saves its own list.
 */
export const DEFAULT_ASSET_STATUS_TYPES = [
    {
        id: 'transfer-bu',
        name: 'Transfer BU',
        remark: 'Asset moves to another business unit',
        status: 'Active' as const,
    },
    {
        id: 'relocate',
        name: 'Relocate',
        remark: 'Asset moves to another site in the same business unit',
        status: 'Active' as const,
    },
];

export interface SharedSettingSnapshot<TItem extends { id?: unknown; name?: unknown }> {
    key: string;
    version: string | null;
    items: TItem[] | null;
    globalRow: { key: string; value: string } | null;
}

/**
 * Builds a stable version token from the legacy settings rows used to assemble a shared catalog.
 */
function legacyVersion(rows: Array<{ key: string; version: string | null }>) {
    if (rows.length === 1) return rows[0].version;
    return `legacy:${createHash('sha256')
        .update(rows.map((row) => `${row.key}:${row.version ?? ''}`).join('|'))
        .digest('hex')
        .slice(0, 24)}`;
}

/**
 * Merges legacy catalog entries by stable identity while preserving configured values.
 */
function mergeItems<TItem extends { id?: unknown; name?: unknown }>(groups: TItem[][]): TItem[] {
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    const merged: TItem[] = [];
    for (const items of groups) {
        for (const item of items) {
            const id = typeof item?.id === 'string' ? item.id.trim() : '';
            const name = typeof item?.name === 'string' ? item.name.trim().toLowerCase() : '';
            if ((id && seenIds.has(id)) || (name && seenNames.has(name))) continue;
            if (id) seenIds.add(id);
            if (name) seenNames.add(name);
            merged.push(item);
        }
    }
    return merged;
}

/**
 * Reads a globally shared IT asset setting, falling back to merged legacy branch-scoped entries before first save.
 */
export async function readSharedAssetSetting<TItem extends { id?: unknown; name?: unknown }>(
    client: SettingClient,
    baseKey: string,
    listKey: string,
    preferredBranchId?: string | null
): Promise<SharedSettingSnapshot<TItem>> {
    const globalRow = await client.system_settings.findUnique({ where: { key: baseKey } });
    if (globalRow?.value) {
        const parsed = JSON.parse(globalRow.value) as Record<string, unknown>;
        return {
            key: baseKey,
            version: typeof parsed.version === 'string' ? parsed.version : null,
            items: Array.isArray(parsed[listKey]) ? (parsed[listKey] as TItem[]) : null,
            globalRow: { key: globalRow.key, value: globalRow.value },
        };
    }

    const legacyPrefix = `${baseKey}:`;
    const legacyCandidates = (
        await client.system_settings.findMany({
            where: { key: { contains: legacyPrefix } },
            orderBy: { key: 'asc' },
        })
    )
        .filter((row) => row.key.startsWith(legacyPrefix) && row.value)
        .sort((a, b) => {
            if (preferredBranchId) {
                const aPref = a.key === `${legacyPrefix}${preferredBranchId}` ? 0 : 1;
                const bPref = b.key === `${legacyPrefix}${preferredBranchId}` ? 0 : 1;
                if (aPref !== bPref) return aPref - bPref;
            }
            return a.key.localeCompare(b.key);
        });

    if (!legacyCandidates.length) {
        return { key: baseKey, version: null, items: null, globalRow: null };
    }

    const parsedRows = legacyCandidates.map((row) => {
        const parsed = JSON.parse(row.value!) as Record<string, unknown>;
        return {
            key: row.key,
            version: typeof parsed.version === 'string' ? parsed.version : null,
            items: Array.isArray(parsed[listKey]) ? (parsed[listKey] as TItem[]) : null,
        };
    });
    const itemGroups = parsedRows.flatMap((row) => (row.items ? [row.items] : []));
    return {
        key: baseKey,
        version: legacyVersion(parsedRows),
        items: itemGroups.length ? mergeItems(itemGroups) : null,
        globalRow: null,
    };
}

/**
 * Saves a globally shared IT asset setting using optimistic version checks.
 */
export async function writeSharedAssetSetting<TItem extends { id?: unknown; name?: unknown }>(
    tx: Prisma.TransactionClient,
    options: {
        baseKey: string;
        listKey: string;
        expectedVersion: string | null;
        items: TItem[];
        conflictMessage: string;
        current: SharedSettingSnapshot<TItem>;
    }
) {
    const { baseKey, listKey, expectedVersion, items, conflictMessage, current } = options;
    if (current.version !== expectedVersion) throw new ConflictError(conflictMessage);
    const updated = { version: randomUUID(), [listKey]: items };
    const serialized = JSON.stringify(updated);
    if (!current.globalRow) {
        await tx.system_settings.create({
            data: { key: baseKey, value: serialized, type: 'json' },
        });
        return updated;
    }
    const saved = await tx.system_settings.updateMany({
        where: { key: baseKey, value: current.globalRow.value },
        data: { value: serialized, updated_at: new Date() },
    });
    if (saved.count !== 1) throw new ConflictError(conflictMessage);
    return updated;
}
