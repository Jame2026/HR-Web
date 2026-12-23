import { getStoredSession } from "@/lib/session";
import { approvalApi, type ApprovalModule, type ApprovalPreviewData } from "./api";

const MAX_AGE_MS = 5 * 60_000;
const MAX_ENTRIES = 200;
const previews = new Map<string, { at: number; flow: ApprovalPreviewData | null }>();

const pending = new Map<string, Promise<ApprovalPreviewData | null>>();

function currentUserId(): string {
  const token = getStoredSession()?.accessToken ?? "";
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(payload)).sub);
  } catch {
    return token;
  }
}

const cacheKey = (module: ApprovalModule, employeeId: string) => `${currentUserId()}:${module}:${employeeId}`;

export function readCachedPreview(module: ApprovalModule, employeeId: string): ApprovalPreviewData | null | undefined {
  const entry = previews.get(cacheKey(module, employeeId));
  return entry && Date.now() - entry.at < MAX_AGE_MS ? entry.flow : undefined;
}

export async function loadPreview(module: ApprovalModule, employeeId: string, leaveDays?: number, signal?: AbortSignal) {
  const key = cacheKey(module, employeeId);
  try {
    const flow = await approvalApi.getPreview(module, employeeId, leaveDays, signal);
    previews.delete(key);
    previews.set(key, { at: Date.now(), flow });
    if (previews.size > MAX_ENTRIES) previews.delete(previews.keys().next().value!);
    return flow;
  } catch (error) {
    previews.delete(key);
    throw error;
  }
}

export function pendingPreview(module: ApprovalModule, employeeId: string) {
  return pending.get(cacheKey(module, employeeId));
}

export function prefetchPreview(module: ApprovalModule, employeeId: string) {
  const key = cacheKey(module, employeeId);
  if (!employeeId || pending.has(key) || readCachedPreview(module, employeeId) !== undefined) return;
  const request = loadPreview(module, employeeId);
  pending.set(key, request);
  request.catch(() => undefined).finally(() => pending.delete(key));
}
