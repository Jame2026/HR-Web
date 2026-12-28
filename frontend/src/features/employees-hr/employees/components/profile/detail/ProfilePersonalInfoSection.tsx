import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../../types";
import { formatDMY, monthsBetween } from "../../../dateUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { ProfileInfoCard } from "./ProfileInfoCard";
import { MaskedValue } from "./MaskedValue";

interface Props {
  employee: Employee;
  onEdit?: () => void;
}

/** Renders two grid items: the main card and the remaining fields (ordered after all main cards). */
export const ProfilePersonalInfoSection = memo(function ProfilePersonalInfoSection({
  employee,
  onEdit,
}: Props) {
  const $ui = useAppUiText();
  const ageMonths = monthsBetween(employee.date_of_birth);
  const capitalized = (value?: string | null) => value && <span className="capitalize">{value}</span>;

  const dob = employee.date_of_birth && (
    <MaskedValue
      value={
        ageMonths === null
          ? formatDMY(employee.date_of_birth)
          : $ui("{{value0}} ({{value1}} years)", {
              value0: formatDMY(employee.date_of_birth),
              value1: Math.floor(ageMonths / 12),
            })
      }
      showLabel={$ui("Show Date of Birth")}
      hideLabel={$ui("Hide Date of Birth")}
    />
  );

  return (
    <>
      <ProfileInfoCard
        title={$ui("Personal information")}
        onEdit={onEdit}
        rows={[
          { label: $ui("Full name"), value: formatKhmerFullName(employee) },
          { label: $ui("Date of birth"), value: dob },
          { label: $ui("Gender"), value: capitalized(employee.gender) },
          { label: $ui("Marital status"), value: capitalized(employee.marital_status) },
          { label: $ui("Nationality"), value: employee.nationality },
          { label: $ui("Blood group"), value: employee.blood_group },
        ]}
      />
      <ProfileInfoCard
        className="order-1"
        title={$ui("Other information")}
        rows={[
          { label: $ui("Title"), value: employee.title },
          { label: $ui("First Name"), value: employee.first_name },
          { label: $ui("Last Name"), value: employee.last_name },
          { label: $ui("Khmer Name (KH Name)"), value: employee.kh_name },
          { label: $ui("Employee Code"), value: employee.employee_code },
          // An employee code is an HR identifier, not a biometric enrollment.
          { label: $ui("Enrolled ID"), value: employee.biometric_user_id },
          { label: $ui("Resident"), value: employee.is_resident !== false ? $ui("Yes") : $ui("No") },
          { label: $ui("Fringe Benefit"), value: employee.fringe_benefit ? $ui("Yes") : $ui("No") },
          { label: $ui("Religion"), value: employee.religion },
          { label: $ui("Employee Tax Number"), value: employee.employee_tax_number },
          { label: $ui("Payment Method"), value: employee.bank_accounts?.[0]?.payment_method },
        ]}
      />
    </>
  );
});
