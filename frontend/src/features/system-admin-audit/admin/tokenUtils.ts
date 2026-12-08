import { getStoredSession, refreshSession } from "@/lib/session";

export async function readFunctionJson(res: Response) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

export function getInviteError(result: any) {
  const base = result?.error || result?.message || "Failed to send invite";
  const emailErr = result?.email_error;
  return emailErr ? `${base} — ${emailErr}` : base;
}


