import { Prisma } from '@prisma/client';

export interface ReasonColumns {
  late_reason: string | null;
  is_late: boolean | null;
  is_early_checkout: boolean | null;
  early_minutes: number | null;
}

type RawDb = {
  $executeRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<number>;
  $queryRaw: (query: TemplateStringsArray, ...values: unknown[]) => Promise<unknown>;
};

let columnsPresent: boolean | null = null;

async function reasonColumnsExist(db: RawDb): Promise<boolean> {
  if (columnsPresent !== null) return columnsPresent;
  const rows = await db.$queryRaw`
    SELECT 1 AS ok FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'attendance_records' AND column_name = 'late_reason'
    LIMIT 1
  ` as unknown[];
  columnsPresent = rows.length > 0;
  return columnsPresent;
}

export async function saveReasonColumns(
  tx: RawDb,
  recordId: string,
  late: { reason: string | null; isLate: boolean } | null,
  early: { minutes: number; isEarly: boolean; reason: string | null } | null,
): Promise<void> {
  if (!(await reasonColumnsExist(tx))) {
    if (!late?.reason) return;
    const line = `Late check-in reason: ${late.reason}`;
    await tx.$executeRaw`
      UPDATE public.attendance_records
      SET notes = CASE WHEN notes IS NULL OR btrim(notes) = '' THEN ${line} ELSE notes || E'\n' || ${line} END
      WHERE id = ${recordId}::uuid
    `;
    return;
  }

  if (late) {
    await tx.$executeRaw`
      UPDATE public.attendance_records
      SET late_reason = ${late.reason}, is_late = ${late.isLate}
      WHERE id = ${recordId}::uuid
    `;
  }
  if (early) {
    await tx.$executeRaw`
      UPDATE public.attendance_records
      SET early_minutes = ${early.minutes}, is_early_checkout = ${early.isEarly},
          early_checkout_reason = COALESCE(${early.reason}, early_checkout_reason)
      WHERE id = ${recordId}::uuid
    `;
  }
}

export async function readReasonColumns(db: RawDb, ids: string[]): Promise<Map<string, ReasonColumns>> {
  const byId = new Map<string, ReasonColumns>();
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0 || !(await reasonColumnsExist(db))) return byId;
  const rows = await db.$queryRaw`
    SELECT id::text AS id, late_reason, is_late, is_early_checkout, early_minutes
    FROM public.attendance_records
    WHERE id = ANY(ARRAY[${Prisma.join(unique.map((id) => Prisma.sql`${id}::uuid`))}]::uuid[])
  ` as Array<ReasonColumns & { id: string }>;
  for (const row of rows) byId.set(row.id, row);
  return byId;
}
