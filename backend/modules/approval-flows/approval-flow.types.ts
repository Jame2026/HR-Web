import type { Prisma } from '@prisma/client';

/** Prisma transaction client passed to every approval helper. */
export type Tx = Prisma.TransactionClient;

/** The signed-in user acting on an approval: their login account and, when linked, their employee record. */
export type Actor = { userId: string; employeeId: string | null };

/** What reviewers see about the request: a title, label/value fields and optional attachments. */
export type ApprovalSummary = { title: string; fields: { label: string; value: string }[]; attachments?: { name: string; url: string }[] };
