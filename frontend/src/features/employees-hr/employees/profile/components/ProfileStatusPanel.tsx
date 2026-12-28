import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { getJobStatusBadge } from "@/features/employees-hr/employees/constants";
import type { useProfile } from "../hooks/useProfile";
import { fmtDateTime } from "../profileUtils";
import { ProfileCard, type ProfileField } from "./ProfileCard";

function SummaryList({ items }: Readonly<{ items: ProfileField[] }>) {
  return (
    <dl className="grid gap-3 pt-4">
      {items.map(({ label, value }) => (
        <div key={label} className="rounded-lg border-l-[3px] border-indigo-300 bg-muted/60 px-3.5 py-2.5">
          <dt className="text-[13px] text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-sm font-semibold text-foreground [overflow-wrap:anywhere]">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProfileStatusPanel({ profile }: Readonly<{ profile: ReturnType<typeof useProfile> }>) {
  const $ui = useAppUiText();
  const { employee, tenure, role, managerName, directReports, user } = profile;
  let service: string | undefined;
  if (tenure != null) service = tenure < 1 ? $ui("Less than 1 year") : `${tenure} ${$ui(tenure === 1 ? "year" : "years")}`;

  return (
    <aside className="grid min-w-0 gap-5">
      <ProfileCard title={$ui("Live Status")}>
        <SummaryList items={[
          { label: $ui("Status"), value: employee?.status ? getJobStatusBadge(employee.status).jobStatus : undefined },
          { label: $ui("Tenure"), value: service },
          { label: $ui("Role"), value: role?.name },
        ]} />
      </ProfileCard>
      <ProfileCard title={$ui("Work Summary")}>
        <SummaryList items={[
          { label: $ui("Supervisor"), value: managerName },
          { label: $ui("Direct Reports"), value: String(directReports.length) },
          { label: $ui("Member Since"), value: fmtDateTime(user?.created_at) },
          { label: $ui("Last Sign-in"), value: fmtDateTime(user?.last_sign_in_at) },
        ]} />
      </ProfileCard>
    </aside>
  );
}
