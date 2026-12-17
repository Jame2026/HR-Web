import { z } from 'zod';

export const itAssetSchema = z
    .object({
        quantity: z.number().int().min(1).max(100).optional(),
        brand: z.string().trim().min(1).max(255).nullable().optional(),
        branch_model: z.string().trim().min(1).max(255).nullable().optional(),
        specs: z.string().trim().max(2000).nullable().optional(),
        use_for: z.string().trim().max(255).nullable().optional(),
        lifecycle_years: z.number().int().min(0).max(200).nullable().optional(),
        vendor_supplier: z.string().trim().max(255).nullable().optional(),
        vendor_phone: z
            .string()
            .trim()
            .max(40)
            .regex(/^[0-9+()\-\s]*$/, 'Vendor phone may contain only digits, spaces, +, - and brackets')
            .transform((value) => value || null)
            .nullable()
            .optional(),
        // Accepts "@name", "name" or a t.me link and stores the bare username.
        vendor_telegram: z.preprocess(
            (value) =>
                typeof value === 'string'
                    ? value.trim().replace(/^(https?:\/\/)?(t\.me|telegram\.me)\//i, '').replace(/^@/, '') || null
                    : value,
            z
                .string()
                .regex(/^[A-Za-z0-9_]{5,32}$/, 'Telegram username must be 5-32 letters, numbers or underscores')
                .nullable()
                .optional(),
        ),
        warranty_years: z.number().int().min(0).max(100).nullable().optional(),
        warranty_from: z.iso.date().nullable().optional(),
        warranty_to: z.iso.date().nullable().optional(),
        name: z.string().trim().min(1).max(255),
        asset_tag: z.string().max(100).nullable().optional(),
        type: z.string().max(255).nullable().optional(),
        category: z.string().max(100).nullable().optional(),
        purchase_date: z.iso.date().nullable().optional(),
        description: z.string().nullable().optional(),
        condition: z.string().max(100).nullable().optional(),
        condition_notes: z.string().trim().max(2000).nullable().optional(),
        price: z.number().min(0).nullable().optional(),
        price_currency: z.string().max(10).nullable().optional(),
        site: z.string().max(255).nullable().optional(),
        serial_number: z.string().max(255).nullable().optional(),
        imei: z.string().trim().max(32).nullable().optional(),
        phone_number: z.string().trim().max(40).nullable().optional(),
        branch_id: z.uuid().nullable().optional(),
        employee_id: z.uuid().nullable().optional(),
        status: z.enum(['inventory', 'active', 'maintenance', 'retired']).optional(),
        asset_status_id: z.uuid().nullable().optional(),
        photo_url: z.string().max(4000).nullable().optional(),
        attachments: z.array(z.object({
            name: z.string().trim().min(1).max(255),
            url: z.string().trim().min(1).max(4000),
            size: z.number().int().nonnegative().optional(),
            type: z.string().max(255).optional(),
            key: z.string().min(1).max(1024).optional(),
        }).strict()).max(100).optional(),
    })
    .strict();

export const assetImportSchema = z
    .object({
        branch_id: z.uuid(),
        assets: z
            .array(
                itAssetSchema.omit({ branch_id: true, employee_id: true }).extend({
                    status: z.enum(['inventory', 'maintenance', 'retired']).default('inventory'),
                    price: z.number().min(0).max(9999999999.99).nullable().optional(),
                }),
            )
            .min(1)
            .max(100),
    })
    .strict()
    .refine(
        input => input.assets.reduce((count, row) => count + (row.attachments?.length ?? 0), 0) <= 100,
        { message: 'Import up to 100 attachments per batch', path: ['assets'] },
    )
    .refine(
        (input) => {
            const tags = input.assets.map((asset) => asset.asset_tag?.trim().toLowerCase()).filter(Boolean);
            return new Set(tags).size === tags.length;
        },
        { message: 'Asset tags must be unique within the import', path: ['assets'] },
    );

export const assetAttachmentsSchema = z
    .array(
        z
            .object({
                name: z.string().trim().min(1).max(255),
                url: z.url().refine((url) => /^https?:\/\//i.test(url), 'Use an HTTP or HTTPS attachment URL'),
            })
            .strict(),
    )
    .max(10);

export const assetChangeStatusSchema = z.object({
    type_id: z.string().min(1).max(100),
    effective_date: z.iso.date(),
    branch_id: z.uuid(),
    site: z.string().trim().min(1).max(255),
    remark: z.string().trim().max(2000).optional(),
    expected_branch_id: z.uuid().nullable(),
    attachments: assetAttachmentsSchema.optional(),
}).strict();

export const assetTransferEditSchema = assetChangeStatusSchema.omit({ expected_branch_id: true }).extend({
    expected_revision: z.uuid(),
}).strict();


export const createAssetTransferSchema = assetChangeStatusSchema.extend({ asset_id: z.uuid() });
export const patchAssetTransferSchema = assetTransferEditSchema.partial().required({ expected_revision: true });
