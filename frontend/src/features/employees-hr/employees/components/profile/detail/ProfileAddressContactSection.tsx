import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Employee } from "../../../types";
import { ProfileInfoCard } from "./ProfileInfoCard";
import { MaskedValue } from "./MaskedValue";

interface Props {
  employee: Employee;
  onEdit?: () => void;
}

/** Renders two grid items: the main card and the remaining fields (ordered after all main cards). */
export const ProfileAddressContactSection = memo(function ProfileAddressContactSection({
  employee,
  onEdit,
}: Props) {
  const $ui = useAppUiText();
  const sameAsPresent = employee.same_as_present_address !== false;
  const currentAddress = employee.current_address || (sameAsPresent ? employee.permanent_address : "");

  return (
    <>
      <ProfileInfoCard
        title={$ui("Contact details")}
        onEdit={onEdit}
        rows={[
          {
            label: $ui("Email"),
            value: employee.email && (
              <a href={`mailto:${employee.email}`} className="text-primary hover:underline">
                {employee.email}
              </a>
            ),
          },
          {
            label: $ui("Primary phone"),
            value: employee.phone && (
              <MaskedValue value={employee.phone} showLabel={$ui("Show Phone")} hideLabel={$ui("Hide Phone")} />
            ),
          },
          { label: $ui("Secondary phone"), value: employee.home_phone },
          { label: $ui("Current address"), value: currentAddress },
          { label: $ui("Permanent address"), value: employee.permanent_address },
        ]}
      />
      {/* Only one set of city/province/postal/country is stored; it serves both addresses. */}
      <ProfileInfoCard
        className="order-1"
        title={$ui("Address details")}
        rows={[
          { label: $ui("City"), value: employee.permanent_city },
          { label: $ui("Province"), value: employee.permanent_province },
          { label: $ui("Postal Code"), value: employee.permanent_postal_code },
          { label: $ui("Country"), value: employee.permanent_country },
          { label: $ui("Same as Present Address"), value: sameAsPresent ? $ui("Yes") : $ui("No") },
          { label: $ui("Office Phone Number"), value: employee.office_phone },
        ]}
      />
    </>
  );
});
