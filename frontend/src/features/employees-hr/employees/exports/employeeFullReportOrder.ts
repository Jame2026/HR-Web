/** Full report fields, grouped in the employee form/detail section order. */
export const EMPLOYEE_FULL_REPORT_SECTIONS = [
  { name: 'Employee Info', fields: ['No.', 'Employee ID', 'Full Name (EN)', 'First Name', 'Last Name', 'Khmer Name', 'Gender', 'Date of Birth', 'Marital Status', 'Nationality', 'Resident Status', 'Blood Group', 'Religion', 'Tax ID Number'] },
  { name: 'Bank Accounts', fields: ['Disbursement Bank', 'Bank Account Number'] },
  { name: 'Identification', fields: ['National ID / Passport'] },
  { name: 'Address', fields: ['Permanent Address', 'Current Address'] },
  { name: 'Contact Info', fields: ['Work Email', 'Primary Phone', 'Home Phone', 'Office Phone'] },
  { name: 'Emergency Contacts', fields: ['Emergency Contact Name', 'Emergency Contact Relationship', 'Emergency Contact Phone'] },
  { name: 'NSSF', fields: ['NSSF Number', 'NSSF Registered'] },
  { name: 'Joining Info', fields: ['Joining Date', 'Division', 'Department', 'Work Location / Site', 'Position / Role', 'Salary', 'Line Manager / Reports To', 'Business Unit', 'Employee Level', 'Employment Type', 'Biometric User ID', 'Employment Status'] },
  { name: 'Contract Info', fields: ['Contract Type', 'Contract Effective Date', 'Contract End Date', 'Contract Remark'] },
  { name: 'Payroll', fields: ['Currency', 'Salary Frequency', 'Tax Method', 'Tax Salary'] },
  { name: 'Account', fields: ['User Account Status'] },
];

export const EMPLOYEE_FULL_REPORT_HEADERS = EMPLOYEE_FULL_REPORT_SECTIONS.flatMap((section) => section.fields);

export function orderEmployeeFullReportRow(source: Record<string, string | number | null | undefined>, showSalary = false) {
  const result: Record<string, string | number> = {};
  for (const field of EMPLOYEE_FULL_REPORT_HEADERS) {
    result[field] = (field === 'Salary' || field === 'Tax Salary') && !showSalary ? '*****' : source[field] ?? '-';
  }
  return result;
}
