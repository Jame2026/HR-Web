import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { itAssetSchema } from '../../validators/it-asset.validator.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { storageService } from '../../../../shared/storage/storage.service.js';
import { parseLayoutKey, PENDING_OWNER } from '../../../../utils/storage-layout.js';
import { env } from '../../../../config/env.js';
import { assertAssetFile } from '../../../documents-storage/services/storage-layout-access.js';

function assetFileKey(url: string, key?: string) {
    const origins = [env.APP_URL, env.FRONTEND_URL, ...env.CORS_ORIGIN.split(',')]
        .map(value => value.trim()).filter(value => value.startsWith('https://'));
    if (!URL.canParse(url)) throw new ValidationError('Invalid asset URL');
    const { origin, username, password } = new URL(url);
    if (username || password) throw new ValidationError('Invalid asset URL');
    const proxy = origins.includes(origin) && env.S3_PUBLIC_ENDPOINT.startsWith('http://') ? origin : undefined;
    const storedKey = storageService.keyFromPublicUrl(url, proxy);
    if (!storedKey || (key !== undefined && key !== storedKey)) {
        throw new ValidationError('Select an uploaded asset file');
    }
    return storedKey;
}

export async function validateInventoryFiles(
    req: Request,
    input: Partial<z.infer<typeof itAssetSchema>>,
    existing?: { id: string; photo_url: string | null; attachments: Prisma.JsonValue }
) {
    if (!input.photo_url && !input.attachments?.length) return;
    const checked = new Set<string>();
    async function check(url: string, key?: string, photoOnly = false) {
        const storedKey = assetFileKey(url, key);
        if (!checked.has(storedKey)) await assertAssetFile(req, storedKey, existing?.id, photoOnly ? 'photo' : 'inventory');
        checked.add(storedKey);
    }
    if (input.photo_url && input.photo_url !== existing?.photo_url) {
        await check(input.photo_url, undefined, true);
    }
    const previous = Array.isArray(existing?.attachments) ? existing.attachments : [];
    for (const file of input.attachments ?? []) {
        // Retain legacy links already saved on this asset during ordinary edits.
        if (previous.some(item => item && typeof item === 'object' && !Array.isArray(item) &&
            item.url === file.url && item.key === file.key)) continue;
        await check(file.url, file.key);
    }
}

export async function validateRecordFiles(
    req: Request,
    topic: 'assignments' | 'movements' | 'purchases' | 'repairs',
    assetId: string | undefined,
    files?: Array<{ url: string }>,
    previous: unknown = [],
    checked = new Set<string>()
) {
    for (const file of files ?? []) {
        if (Array.isArray(previous) && previous.some(item => item?.url === file.url)) continue;
        const key = assetFileKey(file.url);
        const parsed = parseLayoutKey(key);
        const pending = parsed?.kind === 'asset' && parsed.owner === PENDING_OWNER;
        const checkId = pending ? key : assetId + '/' + key;
        if (checked.has(checkId)) continue;
        await assertAssetFile(req, key, assetId, topic);
        checked.add(checkId);
    }
}
