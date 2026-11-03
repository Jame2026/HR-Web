import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

type ModelDelegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, ModelDelegate>)[name];

/** Task persistence boundary for the task HTTP handlers. Multi-row mutations use transaction(). */
export class TasksDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findFirstOrThrow(name: string, args: unknown): Promise<any> { return model(name).findFirstOrThrow(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> { return prisma.$transaction(work); }
}

export const tasksDataService = new TasksDataService();
