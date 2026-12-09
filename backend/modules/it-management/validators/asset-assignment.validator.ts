import { z } from 'zod';
import { assetAttachmentsSchema } from './it-asset.validator.js';

export const verificationNotesSchema = z.string().trim().max(2000);

export const assignmentFields = {
    date: z.iso.date(),
    remark: z.string().trim().min(1).max(2000),
    assign_note: verificationNotesSchema.optional(),
    attachments: assetAttachmentsSchema.optional(),
    assign_for: z.enum(['Full Day', 'Half Day', 'Hourly']),
    to_date_never: z.boolean(),
    to_date: z.iso.date().nullable(),
};

export const batchAssignmentSchema = z
    .object({
        employee_id: z.uuid(),
        assignments: z
            .array(
                z
                    .object({ asset_id: z.uuid(), ...assignmentFields })
                    .strict()
                    .refine(
                        (value) =>
                            value.to_date_never
                                ? value.to_date === null
                                : !!value.to_date && value.to_date >= value.date,
                        {
                            message: 'End date must be on or after the assignment date, or choose Never',
                            path: ['to_date'],
                        },
                    ),
            )
            .min(1)
            .max(100),
    })
    .strict()
    .refine((value) => new Set(value.assignments.map((item) => item.asset_id)).size === value.assignments.length, {
        message: 'Select each asset only once',
        path: ['assignments'],
    });

export const batchReturnSchema = z
    .object({
        employee_id: z.uuid(),
        date: z.iso.date(),
        remark: assignmentFields.remark,
        attachments: assetAttachmentsSchema.optional(),
        assets: z
            .array(z.object({
                asset_id: z.uuid(),
                expected_assignment_id: z.uuid().nullable(),
                return_note: verificationNotesSchema.optional(),
            }).strict())
            .min(1)
            .max(100),
    })
    .strict()
    .refine((value) => new Set(value.assets.map((item) => item.asset_id)).size === value.assets.length, {
        message: 'Select each asset only once',
        path: ['assets'],
    });


export const assignmentByTagsSchema = z.object({
    employee_id: z.uuid(),
    asset_tags: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
}).strict();

export const returnAssignmentSchema = z.object({
    date: z.iso.date(),
    remark: assignmentFields.remark,
    return_note: verificationNotesSchema.optional(),
    attachments: assetAttachmentsSchema.optional(),
}).strict();
