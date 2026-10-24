import type { Candidate } from "../../../types";
import type { EditHiringFormData } from "./types";

export function getInitialHiringFormData(candidate: Candidate): EditHiringFormData {
  return {
    full_name: candidate.full_name || "",
    kh_name: candidate.kh_name || "",
    gender: candidate.gender || "",
    date_of_birth: candidate.date_of_birth || "",
    marital_status: candidate.marital_status || "",
    national_id_number: candidate.national_id_number || "",

    code_bu: candidate.code_bu || "",
    bu_full_name: candidate.bu_full_name || "",
    handle_bu: candidate.handle_bu || "",
    division: candidate.division || "",
    department: candidate.department || "",
    position: candidate.position || candidate.job_title || "",
    site: candidate.site || "",
    working_location: candidate.working_location || candidate.location || "",

    working_hour: candidate.working_hour || "",
    total_working_days: candidate.total_working_days || "",
    employment_type: candidate.employment_type || "Full Time",
    start_date: candidate.start_date || "",
    line_manager: candidate.line_manager || "",
    contract_type: candidate.contract_type || "FDC",
    fdc_end_date: candidate.fdc_end_date || "",
    hiring_status: candidate.hiring_status || "probation",

    basic_salary: candidate.basic_salary
      ? String(candidate.basic_salary)
      : candidate.expected_salary
      ? String(candidate.expected_salary)
      : "",
    tax_method: candidate.tax_method || "Resident",
    allowance: candidate.allowance || "",
    bank_account_number: candidate.bank_account_number || "",
    nssf_number: candidate.nssf_number || "",

    email: candidate.email || "",
    phone: candidate.phone || "",
    current_address: candidate.current_address || "",
    emergency_contact_name: candidate.emergency_contact_name || "",
    emergency_phone_number: candidate.emergency_phone_number || "",
  };
}

export function createHiringUpdatePayload(form: EditHiringFormData): Record<string, any> {
  return {
    full_name: form.full_name.trim(),
    kh_name: form.kh_name.trim() || null,
    gender: form.gender || null,
    date_of_birth: form.date_of_birth || null,
    marital_status: form.marital_status || null,
    national_id_number: form.national_id_number.trim() || null,

    code_bu: form.code_bu.trim() || null,
    bu_full_name: form.bu_full_name.trim() || null,
    handle_bu: form.handle_bu.trim() || null,
    division: form.division.trim() || null,
    department: form.department.trim() || null,
    position: form.position.trim() || null,
    site: form.site.trim() || null,
    working_location: form.working_location.trim() || null,

    working_hour: form.working_hour.trim() || null,
    total_working_days: form.total_working_days.trim() || null,
    employment_type: form.employment_type || "Full Time",
    start_date: form.start_date || null,
    line_manager: form.line_manager.trim() || null,
    contract_type: form.contract_type || "FDC",
    fdc_end_date: form.fdc_end_date || null,
    hiring_status: form.hiring_status || "probation",

    basic_salary: form.basic_salary ? parseFloat(form.basic_salary) : null,
    tax_method: form.tax_method || "Resident",
    allowance: form.allowance.trim() || null,
    bank_account_number: form.bank_account_number.trim() || null,
    nssf_number: form.nssf_number.trim() || null,

    email: form.email.trim(),
    phone: form.phone.trim() || null,
    current_address: form.current_address.trim() || null,
    emergency_contact_name: form.emergency_contact_name.trim() || null,
    emergency_phone_number: form.emergency_phone_number.trim() || null,
  };
}

export function countFilledFields(formData: EditHiringFormData): number {
  let count = 0;
  const values = Object.values(formData);
  for (const val of values) {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      count++;
    }
  }
  return count;
}
