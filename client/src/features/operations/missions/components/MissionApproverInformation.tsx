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
    return <img src={approver.avatarUrl} alt={approver.name} className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-200 dark:border-slate-700 shadow-2xs" />;
  }
  return (
    <div className="w-8 h-8 rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs text-slate-700 dark:text-slate-200 font-bold text-xs">
      {fallbackIcon ? <i className={fallbackIcon} /> : initials(approver.name)}
    </div>
  );
}

function Row({ number, title, flowType, approver, fallbackIcon }: { number: number; title: string; flowType: string; approver: Approver; fallbackIcon?: string }) {
  return (
    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
      <td className="py-2.5 px-4 text-center text-slate-400 font-semibold">{number}</td>
      <td className="py-2.5 px-4 font-bold text-slate-700 dark:text-slate-200">AND</td>
      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-medium">{title}</td>
      <td className="py-2.5 px-4"><span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700">{flowType}</span></td>
      <td className="py-2.5 px-4"><div className="flex items-center gap-2.5 min-w-0"><ApproverAvatar approver={approver} fallbackIcon={fallbackIcon} /><div className="flex flex-col min-w-0"><span className="font-semibold text-xs text-slate-900 dark:text-white truncate leading-tight">{approver.name}</span>{approver.position && <span className="text-[11px] font-medium text-[#0284c7] dark:text-[#38bdf8] truncate leading-tight">{approver.position}</span>}</div></div></td>
    </tr>
  );
}

export function MissionApproverInformation({ supervisor, headOfDepartment, isSpecificHeadOfDepartment }: MissionApproverInformationProps) {
  return (
    <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
      <h3 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">APPROVER INFORMATION</h3>
      <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden text-xs">
        <table className="w-full text-left border-collapse"><thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700"><tr><th className="py-2.5 px-4 w-12 text-center">No.</th><th className="py-2.5 px-4 w-36">Approval condition</th><th className="py-2.5 px-4 w-40">Flow title</th><th className="py-2.5 px-4 w-36">Flow Type</th><th className="py-2.5 px-4">Approver</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800"><Row number={1} title="Direct Supervisor" flowType="Supervisor" approver={supervisor} /><Row number={2} title="Head of Department / HR" flowType="HR Admin" approver={headOfDepartment} fallbackIcon={isSpecificHeadOfDepartment ? undefined : "ri-user-star-line text-sm"} /></tbody>
        </table>
      </div>
    </div>
  );
}
