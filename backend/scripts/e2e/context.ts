import { randomBytes } from 'node:crypto';

export function randomSuffix(): string {
  return randomBytes(4).toString('hex');
}

export interface E2EContext {
  step: (module: string, name: string, fn: () => Promise<void>) => Promise<void>;
  baseUrl: string;
  authHeaders: Record<string, string>;
  adminAssignment: any;
  adminUserId: string;
  adminEmail?: string;
  adminToken: string;
  createdMissionId: string;
  createdMissionBranchId: string | null;
  createdTypeId: string;
  createdLevelId: string;
}
