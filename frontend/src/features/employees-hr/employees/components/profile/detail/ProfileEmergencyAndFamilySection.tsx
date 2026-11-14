import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import type { Employee } from "../../../types";
import { formatDMY } from "../../../dateUtils";

interface Props {
  employee: Employee;
}

export const ProfileEmergencyAndFamilySection = memo(function ProfileEmergencyAndFamilySection({
  employee,
}: Props) {
  const $ui = useAppUiText();
  const [showEmergencyPrivacy, setShowEmergencyPrivacy] = useState(false);
  const [showFamilyPrivacy, setShowFamilyPrivacy] = useState(false);

  const emergencyContacts = employee.emergency_contacts || [];
  const familyMembers = employee.family_members || [];

  return (
    <div className="space-y-6 pt-4 border-t border-border">
      {/* 1. Emergency Contacts */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("EMERGENCY CONTACTS")}</h3>
          <button
            type="button"
            onClick={() => setShowEmergencyPrivacy((prev) => !prev)}
            className="border border-sky-400 text-sky-600 dark:text-sky-400 text-xs px-3 py-0.5 rounded-full font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
          >
            {showEmergencyPrivacy ? $ui("Hide Privacy") : $ui("Show Privacy")}
          </button>
        </div>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-4">{$ui("Contact Person")}</th>
                <th className="py-2 px-4">{$ui("Relationship")}</th>
                <th className="py-2 px-4">{$ui("Phone Number")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {emergencyContacts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Emergency Contacts")}</td>
                </tr>
              ) : (
                emergencyContacts.map((c, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-4">{c.contact_person || "-"}</td>
                    <td className="py-2 px-4">{c.relationship || "-"}</td>
                    <td className="py-2 px-4">
                      {showEmergencyPrivacy ? c.phone_number || "-" : "*****"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Family Member Info */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[13px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">{$ui("FAMILY MEMBER INFO")}</h3>
          <button
            type="button"
            onClick={() => setShowFamilyPrivacy((prev) => !prev)}
            className="border border-sky-400 text-sky-600 dark:text-sky-400 text-xs px-3 py-0.5 rounded-full font-medium hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
          >
            {showFamilyPrivacy ? $ui("Hide Privacy") : $ui("Show Privacy")}
          </button>
        </div>

        <div className="border border-border rounded-sm overflow-x-auto">
          <table className="w-full text-[13px] text-left min-w-[700px]">
            <thead className="bg-muted border-b border-border text-xs font-bold text-foreground">
              <tr>
                <th className="py-2 px-3 w-12 text-center">{$ui("No.")}</th>
                <th className="py-2 px-3">{$ui("Name")}</th>
                <th className="py-2 px-3">{$ui("Relationship")}</th>
                <th className="py-2 px-3">{$ui("Date of Birth")}</th>
                <th className="py-2 px-3">{$ui("Gender")}</th>
                <th className="py-2 px-3">{$ui("Nationality")}</th>
                <th className="py-2 px-3">{$ui("Tax Filing")}</th>
                <th className="py-2 px-3">{$ui("Phone Number")}</th>
                <th className="py-2 px-3">{$ui("Remark")}</th>
                <th className="py-2 px-3">{$ui("Attachment")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {familyMembers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-3 text-center text-[13px] text-muted-foreground">{$ui("Empty Family Members")}</td>
                </tr>
              ) : (
                familyMembers.map((f, idx) => (
                  <tr key={idx} className="hover:bg-accent">
                    <td className="py-2 px-3 text-center">{idx + 1}</td>
                    <td className="py-2 px-3">{f.name || "-"}</td>
                    <td className="py-2 px-3">{f.relationship || "-"}</td>
                    <td className="py-2 px-3">
                      {showFamilyPrivacy ? formatDMY(f.date_of_birth) : "*****"}
                    </td>
                    <td className="py-2 px-3">{f.gender || "-"}</td>
                    <td className="py-2 px-3">{f.nationality || "-"}</td>
                    <td className="py-2 px-3">{f.tax_filing ? $ui("Yes") : $ui("No")}</td>
                    <td className="py-2 px-3">
                      {showFamilyPrivacy ? f.phone_number || "-" : "*****"}
                    </td>
                    <td className="py-2 px-3">{f.remark || "-"}</td>
                    <td className="py-2 px-3">{f.attachment || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
