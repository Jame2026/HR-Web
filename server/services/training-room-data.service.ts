import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

type Delegate = Record<string, (...args: any[]) => Promise<any>>;
const model = (name: string) => (prisma as unknown as Record<string, Delegate>)[name];

/** Persistence boundary for meeting-room bookings, room configuration, and training schedules. */
export class TrainingRoomDataService {
  findFirst(name: string, args: unknown): Promise<any> { return model(name).findFirst(args); }
  findUnique(name: string, args: unknown): Promise<any> { return model(name).findUnique(args); }
  findMany(name: string, args: unknown): Promise<any[]> { return model(name).findMany(args); }
  transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>, options?: { maxWait?: number; timeout?: number; isolationLevel?: Prisma.TransactionIsolationLevel }): Promise<T> { return prisma.$transaction(work, options); }
  queryRaw<T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T> { return prisma.$queryRaw<T>(strings, ...values); }
}

export const trainingRoomDataService = new TrainingRoomDataService();
