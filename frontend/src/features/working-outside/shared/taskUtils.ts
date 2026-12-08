import { uiText as appUiText } from "@/i18n/ui-text";
import { getUiLocale } from "@/i18n/locale";
import { notify } from "@/lib/notify";
import type { Task, TaskActivity, Employee } from "@/features/missions";

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const isOverdue = (t: Task) => Boolean(t.due_date && t.due_date < today() && t.status !== "done");

export const prettyValue = (v: string | null) =>
  v ? v.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "";

export const formatRelative = (ts: string) => {
  const diff = Date.now() - new Date(ts).getTime();
  if (diff < 60000) return appUiText("just now");
  if (diff < 3600000) return appUiText("{{value0}}m ago", {value0: (Math.floor(diff / 60000))});
  if (diff < 86400000) return appUiText("{{value0}}h ago", {value0: (Math.floor(diff / 3600000))});
  return new Date(ts).toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
};

export const formatExact = (ts: string) =>
  new Date(ts).toLocaleString(getUiLocale("en-US"), {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

const AVATAR_PALETTES = [
  { bg: "bg-sky-100", text: "text-sky-700", ring: "ring-sky-200" },
  { bg: "bg-indigo-100", text: "text-indigo-700", ring: "ring-indigo-200" },
  { bg: "bg-violet-100", text: "text-violet-700", ring: "ring-violet-200" },
  { bg: "bg-purple-100", text: "text-purple-700", ring: "ring-purple-200" },
  { bg: "bg-blue-100", text: "text-blue-700", ring: "ring-blue-200" },
  { bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-200" },
  { bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-200" },
  { bg: "bg-rose-100", text: "text-rose-700", ring: "ring-rose-200" },
];

export const getAvatarColor = (name: string) => {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const idx = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
};


export const formatDueDate = (v: string | null) => {
  if (!v) return "";
  const d = new Date(`${v}T00:00:00`);
  if (isNaN(d.getTime())) return v;
  const todayStr = today();
  if (v === todayStr) return "Today";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  if (v === tomStr) return "Tomorrow";
  return d.toLocaleDateString(getUiLocale("en-US"), { month: "short", day: "numeric" });
};



export const formatSubtasksToDescription = (
  cleanDesc: string,
  subtasks: { id: string; title: string; completed: boolean }[] = [],
  taskType: string = "Department Task",
  startDate: string = "",
  blockerNote: string = ""
) => {
  const parts: string[] = [];
  if (taskType && taskType !== "Department Task") {
    parts.push(`[Task Type: ${taskType}]`);
  }
  if (startDate) {
    parts.push(`[Start Date: ${startDate}]`);
  }
  if (blockerNote) {
    parts.push(`[Blocker: ${blockerNote}]`);
  }
  if (cleanDesc.trim()) {
    parts.push(cleanDesc.trim());
  }
  if (subtasks.length > 0) {
    const subtaskLines = subtasks.map(
      (st) => `- [${st.completed ? "x" : " "}] ${st.title.trim()}`
    );
    parts.push("\n" + subtaskLines.join("\n"));
  }
  return parts.join("\n\n").trim();
};


export const fmtDuration = (from: string, to: string | null) => {
  const ms = (to ? new Date(to).getTime() : Date.now()) - new Date(from).getTime();
  if (ms < 0) return "—";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "<1m";
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};


export async function notifyTaskAssignees(params: {
  employeeIds: string[];
  employees: Employee[];
  actorUserId?: string | null;
  title: string;
  message: string;
  entityId?: string | null;
}) {
  const targets = params.employees.filter((e) => params.employeeIds.includes(e.id) && e.email);
  if (targets.length === 0) return;

  await Promise.allSettled(
    targets.map((emp) =>
      notify({
        recipientUserId: emp.id,
        type: "info",
        source: "missions",
        title: params.title,
        message: params.message,
        entityId: params.entityId || null,
      })
    )
  );
}
