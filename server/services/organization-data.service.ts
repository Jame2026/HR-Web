import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

type Delegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, Delegate>)[name];

/** Persistence boundary for organization configuration APIs. */
export class OrganizationDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  groupBy(name: string, args: unknown): Promise<any[]> { return model(name).groupBy(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { maxWait?: number; timeout?: number; isolationLevel?: Prisma.TransactionIsolationLevel }): Promise<T> { return prisma.$transaction(work, options); }
}

export const organizationDataService = new OrganizationDataService();
