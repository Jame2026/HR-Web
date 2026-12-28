import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Check, LoaderCircle, Mail, Phone, Send, Trash2, X, type LucideIcon } from "lucide-react";
import type { PasswordResetRequest } from "../../types";
import { getResetContact } from "./passwordResetTabUtils";

export interface PasswordResetActions {
  onApprove: (request: PasswordResetRequest) => void;
  onReject: (request: PasswordResetRequest) => void;
  onResend: (request: PasswordResetRequest) => void;
  onDelete: (request: PasswordResetRequest) => void;
}

interface PasswordResetRowProps extends PasswordResetActions {
  request: PasswordResetRequest;
  acting: boolean;
}

const STATUS_STYLE: Record<string, { badge: string; dot: string }> = {
  pending: { badge: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300", dot: "bg-[#D97706]" },
  approved: { badge: "bg-green-50 text-green-700 dark:bg-green-950/50 dark:text-green-300", dot: "bg-[#16A34A]" },
  rejected: { badge: "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300", dot: "bg-[#DC2626]" },
};

// "!" sizes: the global td rule uses !important.
const CELL = "border-b border-border px-4 py-3 align-middle !text-sm group-last:border-b-0 sm:px-6";

/** Display only: "+855 93 952 563" -> "+855 •• ••• 563". */
const maskPhone = (formatted: string) =>
  formatted.startsWith("+855") ? `+855 •• ••• ${formatted.slice(-3)}` : `••• ${formatted.slice(-3)}`;

function DateTime({ value }: Readonly<{ value?: string | null }>) {
  if (!value) return <span className="text-muted-foreground">—</span>;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return <span>{value}</span>;
  return (
    <span className="tabular-nums text-foreground">
      <span className="block">{date.toLocaleDateString(undefined, { dateStyle: "medium" })}</span>
      <span className="block text-muted-foreground">{date.toLocaleTimeString(undefined, { timeStyle: "short" })}</span>
    </span>
  );
}

interface RowButtonProps {
  label: string;
  icon: LucideIcon;
  busy: boolean;
  tone?: string;
  spinning?: boolean;
  onClick: () => void;
}

function RowButton({ label, icon: Icon, busy, tone = "border-border bg-background text-foreground hover:bg-accent", spinning, onClick }: Readonly<RowButtonProps>) {
  const Shown = spinning ? LoaderCircle : Icon;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className={`inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[8px] border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 ${tone}`}
    >
      <Shown className={`size-4 ${spinning ? "animate-spin" : ""}`} strokeWidth={1.5} aria-hidden />
      {label}
    </button>
  );
}

function RowActions({ request, acting, onApprove, onReject, onResend, onDelete }: Readonly<PasswordResetRowProps>) {
  const $ui = useAppUiText();

  if (request.status === "pending") {
    return (
      <>
        <RowButton label={$ui("Approve")} icon={Check} busy={acting} spinning={acting} tone="border-primary bg-primary text-primary-foreground hover:bg-[#1D4ED8]" onClick={() => onApprove(request)} />
        <RowButton label={$ui("Reject")} icon={X} busy={acting} tone="border-red-300 bg-background text-[#DC2626] hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40" onClick={() => onReject(request)} />
      </>
    );
  }

  return (
    <>
      {request.status === "approved" && (
        <RowButton label={$ui("Resend")} icon={Send} busy={acting} spinning={acting} onClick={() => onResend(request)} />
      )}
      <RowButton label={$ui("Delete")} icon={Trash2} busy={acting} tone="border-border bg-background text-foreground hover:border-red-300 hover:text-[#DC2626]" onClick={() => onDelete(request)} />
    </>
  );
}

function StatusPill({ status }: Readonly<{ status: string }>) {
  const $ui = useAppUiText();
  const style = STATUS_STYLE[status] ?? { badge: "bg-muted text-muted-foreground", dot: "bg-slate-400" };
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 text-sm ${style.badge}`}>
      <span className={`size-1.5 rounded-full ${style.dot}`} aria-hidden />
      {$ui(status.charAt(0).toUpperCase() + status.slice(1))}
    </span>
  );
}

export function PasswordResetRow(props: Readonly<PasswordResetRowProps>) {
  const { request } = props;
  const contact = getResetContact(request);
  const ContactIcon = contact.isPhone ? Phone : Mail;

  return (
    <tr className="group hover:bg-slate-50 dark:hover:bg-slate-900">
      <td className={CELL}>
        <span className="flex items-center gap-4" title={contact.display}>
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-primary dark:bg-blue-950">
            <ContactIcon className="size-5" strokeWidth={1.5} aria-hidden />
          </span>
          <span className="whitespace-nowrap text-foreground">{contact.isPhone ? maskPhone(contact.display) : contact.display}</span>
        </span>
      </td>
      <td className={CELL}><StatusPill status={request.status} /></td>
      <td className={CELL}><DateTime value={request.requested_at} /></td>
      <td className={CELL}><DateTime value={request.acted_at} /></td>
      <td className={CELL}>
        <div className="flex justify-end gap-2">
          <RowActions {...props} />
        </div>
      </td>
    </tr>
  );
}
