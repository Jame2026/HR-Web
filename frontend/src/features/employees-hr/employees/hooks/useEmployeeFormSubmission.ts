import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback, useState, type FormEvent } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import { notify } from "@/lib/notify";
import { normalizePhone } from "@/lib/phoneUtils";
import { formatPaddedPin } from "@/lib/biometricUtils";
import { startOnboardingForEmployee } from "@/lib/onboarding";
import { INITIAL_EMPLOYEE_FORM } from "../constants";
import { invalidateScheduleTemplatesCache } from "@/features/attendance-scheduling/attendance-logs/utils/scheduleCache";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { recordInitialJoiningMovement } from "@/features/employees-hr/status-changes/services/movementService";
import type { EmployeeFormState } from "../types";
import { parseAnnualLeaveDays } from "../utils/annualLeaveDays";
import { updateEmployee } from "@/features/employees-hr/employees/services/employeeService";

interface EmployeeFormSubmissionProps {
  form: EmployeeFormState; targetBranch: string | null; actorName: string; roleName: string; loadEmployees: () => void;
  scheduleLoadFailed: boolean; editingEmployeeId: string | null; setShowAddModal: (open: boolean) => void; setEditingEmployeeId: (id: string | null) => void;
  setForm: (form: EmployeeFormState) => void;
}

export function useEmployeeFormSubmission({ scheduleLoadFailed, form, targetBranch, actorName, roleName, loadEmployees, editingEmployeeId, setShowAddModal, setEditingEmployeeId, setForm }: EmployeeFormSubmissionProps) {
  const [submitting, setSubmitting] = useState(false);
  const handleAddEmployee = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();

      const resolvedFullName = form.full_name?.trim() || formatKhmerFullName(form);
      let resolvedFirstName = form.first_name?.trim() || "";
      let resolvedLastName = form.last_name?.trim() || "";
      if ((!resolvedFirstName || !resolvedLastName) && resolvedFullName) {
        const parts = resolvedFullName.split(/\s+/);
        resolvedLastName = parts[0] || "";
        resolvedFirstName = parts.slice(1).join(" ") || parts[0] || "";
      }

      if (!resolvedFirstName && !resolvedFullName) {
        toast(appUiText("Required fields"), appUiText("Please fill in employee full name."), "error");
        return;
      }
      setSubmitting(true);
      let resolvedBiometricId: string | null = null;
      let candidateEmpCode: string | null = null;
      try {
        let resolvedBranch = form.branch_id || targetBranch || null;
        let resolvedLocation = form.default_work_location_id || null;
        if (resolvedBranch && resolvedBranch.startsWith("site:")) {
          resolvedLocation = resolvedBranch.substring(5);
          resolvedBranch = targetBranch || null;
        }
        if (resolvedBranch && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedBranch)) {
          resolvedBranch = null;
        }
        if (resolvedLocation && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedLocation)) {
          resolvedLocation = null;
        }

        let resolvedReportsTo: string | null = null;
        if (form.reports_to) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(form.reports_to.trim());
          if (isUuid) {
            resolvedReportsTo = form.reports_to.trim();
          }
        }

        let cleanEmail = form.email?.trim() ? form.email.trim().toLowerCase() : null;
        let cleanPhone = form.phone?.trim() || null;

        // Auto-detect if user typed phone into email or email into phone
        if (cleanEmail && !cleanEmail.includes("@") && /\d/.test(cleanEmail)) {
          if (!cleanPhone) cleanPhone = cleanEmail;
          cleanEmail = null;
        } else if (cleanPhone && cleanPhone.includes("@")) {
          if (!cleanEmail) cleanEmail = cleanPhone.toLowerCase();
          cleanPhone = null;
        }

        // Check for duplicate phone number
        if (cleanPhone) {
          const normPhone = normalizePhone(cleanPhone);
          if (normPhone && normPhone.length >= 6) {
            const duplicates = await api.post<any>("/employees/duplicate-check", { excludeId: editingEmployeeId, phone: cleanPhone });
            const dupPhoneEmp = duplicates.phone;

            if (dupPhoneEmp) {
              toast(
                appUiText("Phone Number Already Registered"),
                appUiText("An employee ({{value0}}) already has the phone number \"{{value1}}\". Duplicate phone numbers are not allowed.", { value0: (formatKhmerFullName(dupPhoneEmp)), value1: (cleanPhone) }),
                "error"
              );
              setSubmitting(false);
              return;
            }
          }
        }

        // Check for duplicate email
        if (cleanEmail) {
          const duplicates = await api.post<any>("/employees/duplicate-check", { excludeId: editingEmployeeId, email: cleanEmail });
          if (duplicates.email) {
            const dupEmailEmp = duplicates.email;
            toast(
              appUiText("Email Already Registered"),
              appUiText("An employee ({{value0}}) already has the email \"{{value1}}\". Duplicate emails are not allowed.", { value0: (formatKhmerFullName(dupEmailEmp)), value1: (cleanEmail) }),
              "error"
            );
            setSubmitting(false);
            return;
          }
        }

        // Ensure sequential 3-digit padded ID from 001 for each BU
        resolvedBiometricId = null;
        if (form.biometric_user_id?.trim()) {
          resolvedBiometricId = formatPaddedPin(form.biometric_user_id.trim());
        } else if (!editingEmployeeId && resolvedBranch) {
          const allPins = await api.get<any[]>("/employees/directory?limit=10000");
          const existingSet = new Set((allPins || []).map((e) => formatPaddedPin(e.biometric_user_id)));
          let candidate = 1;
          while (existingSet.has(String(candidate).padStart(3, "0")) && candidate < 9999) {
            candidate++;
          }
          resolvedBiometricId = String(candidate).padStart(3, "0");
        }

        // Check for duplicate employee code
        candidateEmpCode = form.employee_code?.trim() || resolvedBiometricId;
        if (candidateEmpCode) {
          const directory = await api.get<any[]>("/employees/directory?limit=10000");
          const dupCodeEmp = directory.find((employee) => employee.id !== editingEmployeeId && employee.employee_code?.toLowerCase() === candidateEmpCode.toLowerCase());
          if (dupCodeEmp) {
            toast(
              appUiText("Employee Code Already Exists"),
              appUiText("An employee ({{value0}}) already has the employee code \"{{value1}}\". Employee code must be unique.", { value0: (formatKhmerFullName(dupCodeEmp)), value1: (candidateEmpCode) }),
              "error"
            );
            setSubmitting(false);
            return;
          }
        }

        let cleanGender = "Male";
        if (form.gender) {
          const gLower = form.gender.toLowerCase().trim();
          if (gLower === "female") cleanGender = "Female";
          else if (gLower === "other") cleanGender = "Other";
          else cleanGender = "Male";
        }

        const payload = {
          // Personal Info & Identity
          title: form.title || "Mr",
          first_name: resolvedFirstName,
          last_name: resolvedLastName,
          full_name: resolvedFullName,
          display_name: form.display_name?.trim() || resolvedFullName,
          foreign_name: form.foreign_name?.trim() || null,
          employee_code: form.employee_code?.trim() || resolvedBiometricId || null,
          kh_name: form.kh_name?.trim() || null,
          gender: cleanGender,
          date_of_birth: form.date_of_birth || null,
          marital_status: form.marital_status || "Single",
          nationality: form.nationality || "Khmer",
          is_resident: form.is_resident !== false,
          fringe_benefit: Boolean(form.fringe_benefit),
          blood_group: form.blood_group || "None",
          religion: form.religion || "None",
          employee_tax_number: form.employee_tax_number?.trim() || null,
          national_id_number: form.national_id_number?.trim() || form.identifications?.[0]?.identification_number?.trim() || null,
          bank_accounts: form.bank_accounts || [],
          identifications: form.identifications || [],
          permanent_address: form.permanent_address?.trim() || null,
          permanent_city: form.permanent_city?.trim() || null,
          permanent_province: form.permanent_province?.trim() || null,
          permanent_postal_code: form.permanent_postal_code?.trim() || null,
          permanent_country: form.permanent_country || "Cambodia",
          same_as_present_address: form.same_as_present_address !== false,
          home_phone: form.home_phone?.trim() || null,
          office_phone: form.office_phone?.trim() || null,
          telegram_username: form.telegram_username?.trim().replace(/^@+/, "") || null,
          telegram_chat_id: form.telegram_chat_id?.trim() || null,
          emergency_contacts: form.emergency_contacts || [],
          family_members: form.family_members || [],
          education_history: form.education_history || [],
          training_history: form.training_history || [],
          employment_history: form.employment_history || [],
          achievement_history: form.achievement_history || [],
          personal_attachments: form.personal_attachments || [],

          code_bu: form.code_bu?.trim() || null,
          bu_full_name: form.bu_full_name?.trim() || null,
          handle_bu: form.handle_bu?.trim() || null,
          division: form.division?.trim() || null,
          department: form.department || null,
          position: form.position?.trim() || form.role?.trim() || "Staff",
          role: form.role?.trim() || form.position?.trim() || "Staff",
          site: form.site?.trim() || null,
          working_location: form.working_location?.trim() || null,

          working_hour: form.working_hour?.trim() || null,
          total_working_days: form.total_working_days?.trim() || null,
          annual_leave_days: parseAnnualLeaveDays(form.annual_leave_days),
          employment_type: form.employment_type || "Full Time",
          employee_level: form.employee_level?.trim() || null,
          start_date: form.start_date || form.join_date || new Date().toISOString().split("T")[0],
          join_date: form.join_date || form.start_date || new Date().toISOString().split("T")[0],
          line_manager: form.line_manager?.trim() || null,
          reports_to: resolvedReportsTo,
          head_of_department: form.head_of_department?.trim() || null,
          head_of_department_id: form.head_of_department_id?.trim() || null,
          leave_approval_condition: form.leave_approval_condition?.trim() || null,
          contract_type: form.contract_type || "FDC",
          fdc_end_date: form.fdc_end_date || null,
          contract_effective_date: form.contract_effective_date || null,
          contract_end_date: form.contract_end_date || null,
          contract_rate:
            form.contract_rate !== undefined && form.contract_rate !== null && String(form.contract_rate).trim() !== ""
              ? parseFloat(String(form.contract_rate))
              : null,
          contract_rate_currency: form.contract_rate_currency || "USD",
          contract_rate_frequency: form.contract_rate_frequency || "Monthly",
          contract_rate_after:
            form.contract_rate_after !== undefined && form.contract_rate_after !== null && String(form.contract_rate_after).trim() !== ""
              ? parseFloat(String(form.contract_rate_after))
              : null,
          contract_rate_after_currency: form.contract_rate_after_currency || "USD",
          contract_rate_after_frequency: form.contract_rate_after_frequency || "Monthly",
          contract_remark: form.contract_remark?.trim() || null,
          hiring_status: form.hiring_status || "probation",
          status: form.status || "onboarding",

          basic_salary:
            form.basic_salary !== undefined && form.basic_salary !== null && String(form.basic_salary).trim() !== ""
              ? parseFloat(String(form.basic_salary))
              : null,
          tax_method: form.tax_method || "Resident",
          allowance: form.allowance?.trim() || null,
          bank_account_number: form.bank_account_number?.trim() || null,
          bank_name: form.bank_name?.trim() || null,
          nssf_number: form.nssf_info?.identity_code?.trim() || form.nssf_number?.trim() || null,
          register_nssf: Boolean(form.register_nssf || form.nssf_info?.register_nssf || form.nssf_info?.identity_code?.trim() || form.nssf_number?.trim()),
          hiring_info: {
            nssf_info: form.nssf_info || null,
            day_in_month_mode: form.day_in_month_mode || "manual",
            day_in_month_value: form.day_in_month_value || "",
            working_hours_per_day_mode: form.working_hours_per_day_mode || "manual",
            working_hours_per_day_value: form.working_hours_per_day_value || "8",
          },
          payroll_structure: form.payroll_structure || "Standard Monthly",
          apply_day_in_month: Boolean(form.apply_day_in_month),
          apply_working_hours_per_day: Boolean(form.apply_working_hours_per_day),
          tax_salary:
            form.tax_salary !== undefined && form.tax_salary !== null && String(form.tax_salary).trim() !== ""
              ? parseFloat(String(form.tax_salary))
              : null,
          tax_salary_currency: form.tax_salary_currency || "USD",
          tax_salary_frequency: form.tax_salary_frequency || "Monthly",
          rate_items: form.rate_items || [],
          payroll_attachments: form.payroll_attachments || [],
          asset_bookings: form.asset_bookings || [],
          asset_attachments: form.asset_attachments || [],

          email: cleanEmail,
          phone: cleanPhone,
          current_address: form.current_address?.trim() || null,
          emergency_contact_name: form.emergency_contact_name?.trim() || null,
          emergency_phone_number: form.emergency_phone_number?.trim() || null,
          avatar_url: form.avatar_url?.trim() || null,
          documents: form.documents || [],

          branch_id: resolvedBranch,
          default_work_location_id: resolvedLocation,
          biometric_user_id: resolvedBiometricId,
        };
        const syncWorkingShift = async (employeeId: string) => {
          await api.put(`/reference/managed-shifts/employee/${encodeURIComponent(employeeId)}/assignment`, { shiftId: form.working_shift_id?.trim() || null });
        };
        if (editingEmployeeId) {
          const { error: updateErr } = await updateEmployee(editingEmployeeId, payload);

          if (updateErr) throw updateErr;
          if (!scheduleLoadFailed || form.schedule_template_id?.trim()) {
            await api.put(`/attendance/employees/${encodeURIComponent(editingEmployeeId)}/schedule-template`, {
              templateId: form.schedule_template_id?.trim() || null,
              ...(form.schedule_effective_from ? { effectiveFrom: form.schedule_effective_from } : {}),
              ...(form.schedule_effective_to ? { effectiveTo: form.schedule_effective_to } : { effectiveTo: null }),
            });
            invalidateScheduleTemplatesCache();
          }

          toast(appUiText("Updated"), appUiText("{{value0}} has been updated.", { value0: (resolvedFullName) }), "success");
          await logActivity({
            module: "employees",
            action: "updated",
            entityType: "employee",
            entityId: editingEmployeeId,
            actorName,
            actorRole: roleName,
            description: `Updated employee ${resolvedFullName}`,
          });

          try {
            const idKey = form.employee_code || editingEmployeeId || form.email || "current";
            localStorage.removeItem(`hr_edit_employee_draft_${idKey}`);
          } catch {
            /* ignore */
          }

          setShowAddModal(false);
          setEditingEmployeeId(null);
          setForm(INITIAL_EMPLOYEE_FORM);
          loadEmployees();
          return;
        }

        const newEmp = await api.post<any>("/employees", {
          ...payload,
          schedule_template_id: form.schedule_template_id?.trim() || null,
        });
        if (newEmp?.id && form.schedule_template_id?.trim() && (form.schedule_effective_from || form.schedule_effective_to)) {
          await api.put(`/attendance/employees/${encodeURIComponent(newEmp.id)}/schedule-template`, {
            templateId: form.schedule_template_id.trim(),
            ...(form.schedule_effective_from ? { effectiveFrom: form.schedule_effective_from } : {}),
            ...(form.schedule_effective_to ? { effectiveTo: form.schedule_effective_to } : { effectiveTo: null }),
          });
          invalidateScheduleTemplatesCache();
        }
        if (newEmp?.id && !form.schedule_template_id?.trim() && form.working_shift_id?.trim()) {
          await syncWorkingShift(newEmp.id);
        }
        if (newEmp?.id && form.schedule_template_id?.trim()) {
          invalidateScheduleTemplatesCache();
        }

        // Record initial joining movement record
        if (newEmp?.id) {
          try {
            await recordInitialJoiningMovement(newEmp, actorName);
          } catch (movErr) {
            console.warn("Failed to record initial join movement:", movErr);
          }
        }

        // Automatically initialize onboarding journey if created in onboarding status
        if (form.status === "onboarding" && newEmp?.id) {
          try {
            await startOnboardingForEmployee(newEmp.id, actorName);
          } catch (obErr) {
            console.error("Failed to initialize onboarding journey for new employee:", obErr);
          }
        }

        // Link booked assets in it_assets table
        if (form.asset_bookings && form.asset_bookings.length > 0 && newEmp?.id) {
          try {
            await api.post("/it/assets/assignments", {
              employee_id: newEmp.id,
              assignments: form.asset_bookings.map(booking => ({
                asset_id: booking.id, date: booking.from_date, remark: booking.remark,
                assign_for: booking.assign_for, to_date_never: booking.to_date_never,
                to_date: booking.to_date_never ? null : booking.to_date,
              })),
            });
          } catch (assetErr) {
            console.warn("Failed to update it_assets status for new employee:", assetErr);
            toast(appUiText("Asset assignment failed"), assetErr instanceof Error ? assetErr.message : appUiText("The employee was created, but the assets could not be assigned. Please review the asset inventory."), "error");
          }
        }

        toast(appUiText("Success"), appUiText("{{value0}} has been added with hiring records.", { value0: (resolvedFullName) }), "success");
        await logActivity({
          module: "employees",
          action: "created",
          entityType: "employee",
          entityId: newEmp.id,
          actorName,
          actorRole: roleName,
          description: `Added new employee ${resolvedFullName}${cleanEmail ? ` (${cleanEmail})` : cleanPhone ? ` (${cleanPhone})` : " (Biometric only)"}`,
        });

        await notify({
          title: "New Team Member",
          message: `${formatKhmerFullName(form)} joined the ${form.department} team.`,
          type: "success",
          source: "employees",
          entityId: newEmp.id,
          branchId: form.branch_id || targetBranch || null,
        });

        try {
          localStorage.removeItem("hr_add_employee_draft");
        } catch {
          /* ignore */
        }

        setShowAddModal(false);
        setEditingEmployeeId(null);
        setForm(INITIAL_EMPLOYEE_FORM);
        loadEmployees();
      } catch (err: any) {
        const errMsg = String(err?.message || err?.details || "").toLowerCase();
        if (errMsg.includes("employees_phone_unique_idx") || errMsg.includes("(phone)")) {
          toast(
            appUiText("Phone Number Already Registered"),
            appUiText("An employee with phone number \"{{value0}}\" already exists in the system. Duplicate phone numbers are not allowed.", { value0: (form.phone) }),
            "error"
          );
        } else if (errMsg.includes("employees_email_unique_idx") || errMsg.includes("(email)") || errMsg.includes("lower(trim(both from email))")) {
          toast(appUiText("Email Already Registered"), appUiText("An employee with the email \"{{value0}}\" already exists in the system. Please use a different email address.", { value0: (form.email) }), "error");
        } else if (errMsg.includes("employees_biometric_user_id_unique") || errMsg.includes("(biometric_user_id)")) {
          toast(appUiText("Biometric ID Already In Use"), appUiText("Biometric User ID \"{{value0}}\" already belongs to another employee. Please assign a different ID.", { value0: (form.biometric_user_id || resolvedBiometricId) }), "error");
        } else if (errMsg.includes("employee_code")) {
          toast(appUiText("Employee Code Already Exists"), appUiText("Employee code \"{{value0}}\" is already taken. Please assign a unique employee code.", { value0: (candidateEmpCode) }), "error");
        } else {
          toast(appUiText("Error"), err.message || (editingEmployeeId ? appUiText("Failed to update employee.") : appUiText("Failed to add employee.")), "error");
        }
      } finally {
        setSubmitting(false);
      }
    },
    [scheduleLoadFailed, form, targetBranch, actorName, roleName, loadEmployees, editingEmployeeId, setEditingEmployeeId, setForm, setShowAddModal]
  );

  return { submitting, handleAddEmployee };
}
