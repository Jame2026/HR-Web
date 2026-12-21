import type { Prisma } from '@prisma/client';

export type Tx = Prisma.TransactionClient;

export type Actor = { userId: string; employeeId: string | null };

export type ApprovalSummary = { title: string; fields: { label: string; value: string }[]; attachments?: { name: string; url: string }[] };
