import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { UserPlus, X } from "lucide-react";
import type { AppRole, DirectoryEmployee, NewUserState } from "../types";
import { AddUserAccountTypeBar } from "./AddUserAccountTypeBar";
import { AddUserInputFields } from "./AddUserInputFields";
import { AddUserPhoneSection } from "./AddUserPhoneSection";
import { AddUserFormActions } from "./AddUserFormActions";
import { useAddUserFormData, type BranchOption } from "../hooks/useAddUserFormData";
import { useAddUserFormHandlers } from "../hooks/useAddUserFormHandlers";

interface AddUserFormProps {
  isOpen: boolean;
  onClose: () => void;
  newUser: NewUserState;
  setNewUser: React.Dispatch<React.SetStateAction<NewUserState>>;
  selectedEmployeeEmail: string;
  setSelectedEmployeeEmail: (email: string) => void;
  employees: DirectoryEmployee[];
  branches?: BranchOption[];
  filterBranch?: string;
  roles: AppRole[];
  savingUser: boolean;
  onSaveUser: () => void;
}

export const AddUserForm = memo(function AddUserForm({
  isOpen,
  onClose,
  newUser,
  setNewUser,
  selectedEmployeeEmail,
  setSelectedEmployeeEmail,
  employees,
  branches = [],
  filterBranch = "all",
  roles,
  savingUser,
  onSaveUser,
}: AddUserFormProps) {
  const $ui = useAppUiText();
  const [showPassword, setShowPassword] = useState(false);

  const accountType = newUser.accountType || (newUser.phone && !newUser.email ? "phone" : "email");

  const {
    filteredEmployeesForAutofill,
    selectedEmpObj,
    formBuRoles,
    formSiteRoles,
    formGlobalRoles,
  } = useAddUserFormData({
    employees,
    accountType,
    branches,
    filterBranch,
    roles,
    selectedEmployeeEmail,
    newUserEmployeeId: newUser.employee_id,
  });

  const {
    handleSelectEmployee,
    handleClearSelection,
    handleSwitchAccountType,
    generateRandomPassword,
  } = useAddUserFormHandlers({
    employees,
    roles,
    setNewUser,
    setSelectedEmployeeEmail,
    setShowPassword,
  });

  const isSubmitDisabled =
    savingUser ||
    (accountType === "email" && !newUser.email?.trim()) ||
    (accountType === "phone" &&
      (!newUser.phone?.trim() || (!newUser.sendInvite && (newUser.password || "").length < 6)));

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay data-motion="overlay" className="fixed inset-0 z-50 bg-slate-900/45" />
        {/* A click outside must not throw away what was typed. */}
        <Dialog.Content
          data-motion="dialog"
          onInteractOutside={(event) => event.preventDefault()}
          className="fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[calc(100%-2rem)] max-w-[900px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto overflow-x-hidden rounded-[16px] border border-[#E2E8F0] bg-white p-6 font-sans shadow-lg [--app-font-sans:Inter,'Hanuman','Noto_Sans_Khmer',sans-serif] focus:outline-none dark:border-border dark:bg-background [html:not(.dark)_&]:[--primary:221_83%_53%]"
        >
          <div className="flex items-start gap-4 border-b border-[#E2E8F0] pb-5 dark:border-border">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-[10px] bg-[#EFF6FF] text-primary dark:bg-blue-950">
              <UserPlus className="size-6" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[22px] font-bold leading-tight text-[#0F172A] dark:text-foreground">
                {$ui("Provision user account")}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[#64748B] dark:text-muted-foreground">
                {$ui("Find an employee or enter their details manually.")}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label={$ui("Close")}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#334155] hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-foreground"
            >
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>

          <div className="space-y-5 py-5">
            <AddUserAccountTypeBar
              accountType={accountType}
              newUser={newUser}
              setNewUser={setNewUser}
              onSwitchAccountType={handleSwitchAccountType}
            />

            <AddUserInputFields
              key={accountType}
              accountType={accountType}
              newUser={newUser}
              setNewUser={setNewUser}
              filteredEmployees={filteredEmployeesForAutofill}
              selectedEmployeeEmail={selectedEmployeeEmail}
              selectedEmpObj={selectedEmpObj}
              formBuRoles={formBuRoles}
              formSiteRoles={formSiteRoles}
              formGlobalRoles={formGlobalRoles}
              onSelectEmployee={handleSelectEmployee}
              onClearSelection={handleClearSelection}
            />

            {accountType === "phone" && (
              <AddUserPhoneSection
                newUser={newUser}
                setNewUser={setNewUser}
                showPassword={showPassword}
                setShowPassword={setShowPassword}
                onGeneratePassword={generateRandomPassword}
              />
            )}
          </div>

          <AddUserFormActions
            savingUser={savingUser}
            accountType={accountType}
            newUser={newUser}
            isSubmitDisabled={isSubmitDisabled}
            onClose={onClose}
            onSaveUser={onSaveUser}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
});
