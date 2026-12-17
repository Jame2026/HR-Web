import type { MissionRecord } from "../../types";
import { missionDisplayStatus } from "../../utils/missionStatus";
import { MissionStatusBadge } from "./MissionStatusBadge";

/** One badge when every employee has the same status; otherwise a count per status. */
export function MissionGroupStatus({ members }: Readonly<{ members: MissionRecord[] }>) {
  const byStatus = new Map<string, { sample: MissionRecord; count: number }>();
  for (const member of members) {
    const key = missionDisplayStatus(member.status, member.managed_by_global_approval);
    const entry = byStatus.get(key);
    if (entry) entry.count += 1;
    else byStatus.set(key, { sample: member, count: 1 });
  }
  if (byStatus.size === 1) {
    const [{ sample }] = byStatus.values();
    return <MissionStatusBadge status={sample.status} managedByGlobalApproval={sample.managed_by_global_approval} />;
  }
  return (
    <div className="inline-flex flex-col items-start gap-0.5">
      {[...byStatus.values()].map(({ sample, count }) => (
        <span key={sample.id} className="inline-flex items-center gap-1">
          <span className="text-[11px] font-semibold tabular-nums text-[#334155]">{count}</span>
          <MissionStatusBadge status={sample.status} managedByGlobalApproval={sample.managed_by_global_approval} />
        </span>
      ))}
    </div>
  );
}
