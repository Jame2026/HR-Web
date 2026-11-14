import { useUiText as useAppUiText } from "@/hooks/useUiText";
interface Approver {
  name: string;
  avatarUrl?: string;
  position?: string;
}

interface MissionApproverInformationProps {
  supervisor: Approver;
  headOfDepartment: Approver;
  isSpecificHeadOfDepartment: boolean;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[0][0]}${parts.at(-1)?.[0] || ""}`.toUpperCase() : (name[0] || "A").toUpperCase();
}

function ApproverAvatar({ approver, fallbackIcon }: { approver: Approver; fallbackIcon?: string }) {
  if (approver.avatarUrl) {
    return <img src={approver.avatarUrl} alt={approver.name} className="w-8 h-8 rounded-full object-cover shrink-0 border border-border shadow-2xs" />;
  }
  return (
    <div className="w-8 h-8 rounded-full border border-border bg-muted flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-foreground font-bold text-xs">
      {fallbackIcon ? <i className={fallbackIcon} /> : initials(approver.name)}
    </div>
  );
}

function Row({ number, title, flowType, approver, fallbackIcon }: { number: number; title: string; flowType: string; approver: Approver; fallbackIcon?: string }) {
  const $ui = useAppUiText();
  return (
    <tr className="hover:bg-accent">
      <td className="py-2.5 px-4 text-center text-muted-foreground font-semibold">{number}</td>
      <td className="py-2.5 px-4 font-bold text-foreground">{$ui("AND")}</td>
      <td className="py-2.5 px-4 text-foreground font-medium">{title}</td>
      <td className="py-2.5 px-4"><span className="px-2 py-0.5 rounded bg-muted text-foreground text-[11px] font-medium border border-border">{flowType}</span></td>
      <td className="py-2.5 px-4"><div className="flex items-center gap-2.5 min-w-0"><ApproverAvatar approver={approver} fallbackIcon={fallbackIcon} /><div className="flex flex-col min-w-0"><span className="font-semibold text-xs text-foreground truncate leading-tight">{approver.name}</span>{approver.position && <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">{approver.position}</span>}</div></div></td>
    </tr>
  );
}

export function MissionApproverInformation({ supervisor, headOfDepartment, isSpecificHeadOfDepartment }: MissionApproverInformationProps) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-3 pt-6 border-t border-border">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("APPROVER INFORMATION")}</h3>
      <div className="border border-border rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse"><thead className="bg-muted text-foreground font-semibold border-b border-border"><tr><th className="py-2.5 px-4 w-12 text-center">{$ui("No.")}</th><th className="py-2.5 px-4 w-36">{$ui("Approval condition")}</th><th className="py-2.5 px-4 w-40">{$ui("Flow title")}</th><th className="py-2.5 px-4 w-36">{$ui("Flow Type")}</th><th className="py-2.5 px-4">{$ui("Approver")}</th></tr></thead>
          <tbody className="divide-y divide-border"><Row number={1} title={$ui("Direct Supervisor")} flowType="Supervisor" approver={supervisor} /><Row number={2} title={$ui("Head of Department / HR")} flowType="HR Admin" approver={headOfDepartment} fallbackIcon={isSpecificHeadOfDepartment ? undefined : "ri-user-star-line text-sm"} /></tbody>
        </table>
      </div>
    </div>
  );
}
