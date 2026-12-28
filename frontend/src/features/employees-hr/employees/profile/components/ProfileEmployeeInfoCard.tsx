import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import type { MyEmployee } from "../types";
import { formatProfileDate } from "../profileUtils";
import { ProfileCard, ProfileFields, profileCardClass } from "./ProfileCard";

interface ProfileEmployeeInfoCardProps {
  employee: MyEmployee | null;
  email?: string;
  phone: string;
  employeeLoading: boolean;
  onEdit: () => void;
}

export const ProfileEmployeeInfoCard = memo(function ProfileEmployeeInfoCard({
  employee: e, email, phone, employeeLoading, onEdit,
}: ProfileEmployeeInfoCardProps) {
  const $ui = useAppUiText();

  if (employeeLoading) {
    return <div className={`${profileCardClass} p-8 text-center text-sm text-muted-foreground`} role="status">{$ui("Loading employee profile...")}</div>;
  }

  const edit = (
    <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 px-3 text-[13px] font-medium text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-400 dark:hover:bg-blue-950/40">
      <i className="ri-edit-line" aria-hidden="true" />{$ui("Edit")}
    </button>
  );
  const jobFields = [
    { label: $ui("Employee Code"), value: e?.employee_code },
    { label: $ui("Position"), value: e?.position || e?.role },
    { label: $ui("Department"), value: e?.department },
    { label: $ui("Business Unit"), value: e?.bu_full_name || e?.branches?.name || e?.code_bu },
    { label: $ui("Employee Type"), value: e?.employment_type },
    { label: $ui("Contract Type"), value: e?.contract_type },
    { label: $ui("Work Site"), value: e?.work_locations?.name || e?.site },
    { label: $ui("Joining Date"), value: formatProfileDate(e?.join_date || e?.start_date) },
  ];
  const contactFields = [
    { label: $ui("Email"), value: isPhoneSyntheticEmail(email) ? e?.email : email },
    { label: $ui("Phone Number"), value: phone },
    { label: $ui("Location"), value: e?.location },
  ];

  return (
    <>
      <ProfileCard title={$ui("Job Information")} icon="ri-briefcase-line">
        <ProfileFields fields={jobFields} />
      </ProfileCard>
      <ProfileCard title={$ui("Contact Details")} icon="ri-phone-line" action={edit}>
        <ProfileFields fields={contactFields} />
      </ProfileCard>
    </>
  );
});
