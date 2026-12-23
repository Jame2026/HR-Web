const RECENT_MS = 24 * 60 * 60 * 1000;
const storageKey = (userId: string) => `hrm-popup-notifications:${userId}`;

interface AlertableRow {
  id: string;
  title: string;
  created_at: string;
  recipient_user_id: string | null;
}

export function isApprovalRequired(row: Pick<AlertableRow, "title">) {
  return row.title.startsWith("Approval Flow: ") && row.title.endsWith("Approval required");
}

export function selectNewAlerts<T extends AlertableRow>(rows: T[], userId: string, alertedIds: ReadonlySet<string>, now: number): T[] {
  return rows.filter((row) =>
    row.recipient_user_id === userId &&
    !alertedIds.has(row.id) &&
    row.title !== "New Leave Request Submitted" &&
    now - new Date(row.created_at).getTime() < RECENT_MS,
  );
}

export function readAlertedIds(userId: string): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey(userId)) || "[]");
    return new Set(Array.isArray(stored) ? stored.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

export function saveAlertedIds(userId: string, ids: Iterable<string>) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify([...ids].slice(-300)));
  } catch {
    return;
  }
}
