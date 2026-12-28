import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState } from "react";
import type { AppRole, DirectoryEmployee, NewUserState } from "../types";
import { EmployeeAutofillSelect } from "./EmployeeAutofillSelect";
import { RoleSelect } from "./RoleSelect";
import { FIELD, FIELD_ERROR, HELPER, LABEL } from "./addUserStyles";

interface AddUserInputFieldsProps {
  accountType: "email" | "phone";
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  filteredEmployees: DirectoryEmployee[];
  selectedEmployeeEmail: string;
  selectedEmpObj: DirectoryEmployee | null | undefined;
  formBuRoles: AppRole[];
  formSiteRoles: AppRole[];
  formGlobalRoles: AppRole[];
  onSelectEmployee: (emp: DirectoryEmployee) => void;
  onClearSelection: () => void;
}

export function AddUserInputFields({
  accountType,
  newUser,
  setNewUser,
  filteredEmployees,
  selectedEmployeeEmail,
  selectedEmpObj,
  formBuRoles,
  formSiteRoles,
  formGlobalRoles,
  onSelectEmployee,
  onClearSelection,
}: Readonly<AddUserInputFieldsProps>) {
  const $ui = useAppUiText();
  // The required message only appears after the field has been left empty.
  const [contactTouched, setContactTouched] = useState(false);
  const isEmail = accountType === "email";
  const contact = (isEmail ? newUser.email : newUser.phone) || "";
  const contactMissing = contactTouched && !contact.trim();

  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
      <EmployeeAutofillSelect
        employees={filteredEmployees}
        selectedEmployeeEmail={selectedEmployeeEmail}
        accountType={accountType}
        onSelectEmployee={onSelectEmployee}
        onClearSelection={onClearSelection}
      />

      <div>
        <label htmlFor="add-user-contact" className={`${LABEL} mb-2 block`}>
          {isEmail ? $ui("Email address") : $ui("Phone number")} <span className="text-red-500">*</span>
        </label>
        <input
          id="add-user-contact"
          value={contact}
          required
          aria-invalid={contactMissing}
          onBlur={() => setContactTouched(true)}
          onChange={(e) =>
            setNewUser((p) => (isEmail ? { ...p, email: e.target.value } : { ...p, phone: e.target.value }))
          }
          placeholder={isEmail ? "user@company.com" : "012 345 678"}
          className={`${FIELD} ${contactMissing ? FIELD_ERROR : ""}`}
        />
        {contactMissing && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">
            {isEmail ? $ui("Email address is required.") : $ui("Phone number is required.")}
          </p>
        )}
      </div>

      <div>
        <label htmlFor="add-user-name" className={`${LABEL} mb-2 block`}>{$ui("Display name")}</label>
        <input
          id="add-user-name"
          value={newUser.display_name || ""}
          onChange={(e) => setNewUser((p) => ({ ...p, display_name: e.target.value }))}
          placeholder={$ui("Full name")}
          className={FIELD}
        />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className={LABEL}>{$ui("Role")}</span>
          {selectedEmpObj?.branch_name && (
            <span className="truncate text-xs font-medium text-primary">
              {$ui("Filtered:")} {selectedEmpObj.branch_name}
            </span>
          )}
        </div>
        <RoleSelect
          value={newUser.role_id ? Number(newUser.role_id) : null}
          ariaLabel={$ui("Role")}
          noRoleLabel={$ui("No role")}
          className="h-11 max-w-none border-[#E2E8F0] bg-white text-sm font-normal dark:border-border dark:bg-background"
          onChange={(roleId) => setNewUser((p) => ({ ...p, role_id: roleId ? String(roleId) : "" }))}
          groups={[
            { label: $ui("{{value0}} Roles", { value0: (selectedEmpObj?.branch_name || "Business Unit") }), roles: formBuRoles },
            { label: $ui("{{value0}} Roles", { value0: (selectedEmpObj?.site_name || "Site") }), roles: formSiteRoles },
            { label: $ui("Global Roles"), roles: formGlobalRoles },
          ]}
        />
        {!newUser.role_id && <p className={HELPER}>{$ui("No access until a role is assigned.")}</p>}
      </div>
    </div>
  );
}
