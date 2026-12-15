import type { Prisma } from '@prisma/client';
import { prisma } from '../../../config/database.js';

export interface RbacActor {
  id: string;
  email?: string | null;
  role?: string | null;
}

export function withRbacCaller<T>(actor: RbacActor, fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const claims = JSON.stringify({ sub: actor.id, email: actor.email ?? null, role: 'rbac_api' });
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('request.jwt.claims', ${claims}, true), set_config('request.jwt.claim.sub', ${actor.id}, true)`;
    await tx.$executeRawUnsafe('SET LOCAL ROLE rbac_api');
    return fn(tx);
  });
}
