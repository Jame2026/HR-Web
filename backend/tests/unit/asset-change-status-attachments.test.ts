import assert from 'node:assert/strict';
import test from 'node:test';
import { assetChangeStatusSchema } from '../../modules/it-management/validators/it-asset.validator.js';

const input = {
    type_id: 'transfer', effective_date: '2026-12-04',
    branch_id: '00000000-0000-4000-8000-000000000001',
    site: 'Office', expected_branch_id: null,
};

test('change status accepts image and document attachments and remains compatible with older requests', () => {
    assert.equal(assetChangeStatusSchema.safeParse(input).success, true);
    const attachments = [
        { name: 'Handover.jpg', url: 'https://storage.example.com/photo.jpg' },
        { name: 'Receipt.pdf', url: 'https://storage.example.com/receipt.pdf' },
    ];
    assert.deepEqual(assetChangeStatusSchema.parse({ ...input, attachments }).attachments, attachments);
});

test('change status rejects unsafe attachment URLs, unnamed files and excessive attachments', () => {
    for (const attachment of [
        { name: 'File', url: 'javascript:alert(1)' },
        { name: 'Image', url: 'data:image/png;base64,AAAA' },
        { name: '', url: 'https://storage.example.com/file.pdf' },
    ]) assert.equal(assetChangeStatusSchema.safeParse({ ...input, attachments: [attachment] }).success, false);
    const files = Array.from({ length: 11 }, () => ({ name: 'File.pdf', url: 'https://storage.example.com/file.pdf' }));
    assert.equal(assetChangeStatusSchema.safeParse({ ...input, attachments: files }).success, false);
});

test('change status stores attachments on its movement event without replacing asset attachments', async () => {
    const { prisma } = await import('../../config/database.js');
    const { AssetTransferService } = await import('../../modules/it-management/assets/services/asset-transfer.service.js');
    const asset = { id: 'asset', name: 'Laptop', branch_id: input.branch_id, site: 'Old Site',
        deleted_at: null, employee_id: null, status: 'inventory', asset_status_id: null, specs: 'Original specs',
        condition: 'Good', condition_notes: 'Original condition', description: 'Charger', brand: 'Dell', branch_model: 'Latitude' };
    const attachments = [{ name: 'Receipt.pdf', url: 'https://storage.example.com/receipt.pdf' }];
    const events: any[] = [];
    const updates: any[] = [];
    const tx = {
        system_settings: { findUnique: async () => ({ key: 'it_asset_status_types', value: JSON.stringify({
            statusTypes: [{ id: input.type_id, name: 'Relocate', status: 'Active' }],
        }) }) },
        branches: { findMany: async () => [{ id: input.branch_id, name: 'Business Unit' }] },
        it_assets: {
            findFirst: async () => asset,
            updateMany: async ({ data }: any) => { updates.push(data); return { count: 1 }; },
            findUniqueOrThrow: async () => ({ ...asset, site: input.site }),
        },
        audit_logs: { create: async ({ data }: any) => { events.push(data); return data; } },
    };
    const original = prisma.$transaction;
    prisma.$transaction = (async (callback: any) => callback(tx)) as typeof prisma.$transaction;
    try {
        await new AssetTransferService().create(asset.id, { ...input, expected_branch_id: asset.branch_id, attachments }, 'Manager');
    } finally {
        prisma.$transaction = original;
    }
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'Status Change');
    assert.equal(events[0].metadata.specs, 'Original specs');
    assert.equal(events[0].metadata.condition_notes, 'Original condition');
    assert.equal(events[0].metadata.accessory, 'Charger');
    assert.equal(events[0].metadata.from_site, 'Old Site');
    assert.equal(events[0].metadata.to_site, 'Office');
    assert.deepEqual(events[0].metadata.attachments, attachments);
    assert.equal(updates.length, 1);
    assert.equal(Object.hasOwn(updates[0], 'attachments'), false);
});

/**
 * Transfer creation must keep stale-source and destination-conflict guards before writes.
 */
test('transfer creation rejects stale branches and preserves tag and serial conflict messages', async () => {
    const { prisma } = await import('../../config/database.js');
    const { AssetTransferService } = await import('../../modules/it-management/assets/services/asset-transfer.service.js');
    const originalTransaction = prisma.$transaction;
    const asset = { id: 'asset', branch_id: 'source', site: 'Source Site', asset_tag: 'TAG-1', serial_number: 'SERIAL-1' };
    let duplicate: any = null;
    let writes = 0;
    const tx = {
        it_assets: {
            findFirst: async ({ where }: any) => where.id?.not ? duplicate : asset,
            updateMany: async () => { writes++; return { count: 1 }; },
        },
        system_settings: { findUnique: async () => ({ key: 'it_asset_status_types', value: JSON.stringify({
            statusTypes: [{ id: input.type_id, name: 'Transfer', status: 'Active' }],
        }) }) },
    };
    prisma.$transaction = (async (callback: any) => callback(tx)) as any;
    try {
        const service = new AssetTransferService();
        await assert.rejects(service.create(asset.id, { ...input, expected_branch_id: 'stale' }, 'Manager'), /Asset changed/);
        duplicate = { asset_tag: 'TAG-1', serial_number: null };
        await assert.rejects(service.create(asset.id, { ...input, expected_branch_id: 'source' }, 'Manager'), /Asset Tag ID already exists/);
        duplicate = { asset_tag: null, serial_number: 'SERIAL-1' };
        await assert.rejects(service.create(asset.id, { ...input, expected_branch_id: 'source' }, 'Manager'), /Serial Number already exists/);
        assert.equal(writes, 0);
    } finally {
        prisma.$transaction = originalTransaction;
    }
});
