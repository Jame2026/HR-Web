import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { AppRole, DirectoryEmployee, NewUserState } from "../types";
import { EmployeeAutofillSelect } from "./EmployeeAutofillSelect";
import { formatRoleOptionLabel } from "../constants";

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
}: AddUserInputFieldsProps) {
  const $ui = useAppUiText();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {/* Autofill Employee */}
      <EmployeeAutofillSelect
        employees={filteredEmployees}
        selectedEmployeeEmail={selectedEmployeeEmail}
        accountType={accountType}
        onSelectEmployee={onSelectEmployee}
        onClearSelection={onClearSelection}
      />

      {/* Email / Phone */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-1 block">
          {accountType === "email" ? $ui("Email Address") : $ui("Phone Number")} <span className="text-red-500">*</span>
        </label>
        <input
          value={(accountType === "email" ? newUser.email : newUser.phone) || ""}
          onChange={(e) =>
            setNewUser((p) =>
              accountType === "email" ? { ...p, email: e.target.value } : { ...p, phone: e.target.value }
            )
          }
          placeholder={accountType === "email" ? "user@company.com" : "012 345 678"}
          className="w-full px-3 py-2 bg-white border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary h-[36px]"
        />
      </div>

      {/* Display Name */}
      <div>
        <label className="text-xs font-semibold text-foreground mb-1 block">{$ui("Display Name")}</label>
        <input
          value={newUser.display_name || ""}
          onChange={(e) => setNewUser((p) => ({ ...p, display_name: e.target.value }))}
          placeholder={$ui("Full Name")}
          className="w-full px-3 py-2 bg-white border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground dark:placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary h-[36px]"
        />
      </div>

      {/* Role Selector */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-semibold text-foreground block">{$ui("Assign Role Position")}</label>
          {selectedEmpObj?.branch_name && (
            <span className="text-[10px] text-primary dark:text-sky-400 font-medium truncate max-w-[150px]">{$ui("Filtered:")}{selectedEmpObj.branch_name}
            </span>
          )}
        </div>
        <select
          value={newUser.role_id || ""}
          onChange={(e) => setNewUser((p) => ({ ...p, role_id: e.target.value }))}
          className="w-full px-3 py-2 bg-white border border-border rounded-lg text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer h-[36px]"
        >
          <option value="">{$ui("No role (no access until assigned)")}</option>
          {formBuRoles.length > 0 && (
            <optgroup label={$ui("{{value0}} Roles", { value0: (selectedEmpObj?.branch_name || "Business Unit") })}>
              {formBuRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {formatRoleOptionLabel(r)}
                </option>
              ))}
            </optgroup>
          )}
          {formSiteRoles.length > 0 && (
            <optgroup label={$ui("{{value0}} Roles", { value0: (selectedEmpObj?.site_name || "Site") })}>
              {formSiteRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  ↳ {formatRoleOptionLabel(r)}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label={$ui("Global Roles")}>
            {formGlobalRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {formatRoleOptionLabel(r)}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
    </div>
  );
}
