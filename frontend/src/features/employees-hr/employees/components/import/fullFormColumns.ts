import { cleanKey } from "./fieldNormalizer";
import type { ColumnMappingState } from "./types";
import template from "../../exports/employeeFormXlsxTemplate";

const fields: Record<string, [string, string]> = {
  fullName: ["employeeinfo", "fullnameen"], firstName: ["employeeinfo", "firstname"], lastName: ["employeeinfo", "lastname"],
  employeeCode: ["employeeinfo", "employeeid"], title: ["employeeinfo", "title"], khName: ["employeeinfo", "khmername"],
  gender: ["employeeinfo", "gender"], dob: ["employeeinfo", "dateofbirth"], maritalStatus: ["employeeinfo", "maritalstatus"],
  nationality: ["employeeinfo", "nationality"], taxNumber: ["employeeinfo", "taxidnumber"],
  nationalId: ["identificationinfo", "nationalidpassport"], bankName: ["employeebankaccount", "disbursementbank"],
  bankAccountNumber: ["employeebankaccount", "bankaccountnumber"], nssfNumber: ["nssfinfo", "nssfnumber"],
  currentAddress: ["currentaddressinfo", "currentaddress"], permanentAddress: ["currentaddressinfo", "permanentaddress"],
  phone: ["contactinfo", "primaryphone"], email: ["contactinfo", "email"],
  emergencyContactName: ["emergencycontacts", "emergencycontactname"], emergencyPhone: ["emergencycontacts", "emergencycontactphone"],
  joinDate: ["joininginfo", "joiningdate"], division: ["joininginfo", "division"], department: ["joininginfo", "department"],
  buName: ["joininginfo", "businessunitbu"], siteName: ["joininginfo", "site"], position: ["joininginfo", "position"],
  employmentType: ["joininginfo", "employeetype"], employeeLevel: ["joininginfo", "employeelevel"],
  reportsTo: ["joininginfo", "supervisorname"], basicSalary: ["joininginfo", "salary"], payrollStructure: ["joininginfo", "salarytype"],
  contractType: ["contractinfo", "contracttype"],
};

export function fullFormFieldKey(section: string, label: string): string {
  return Object.entries(fields).find(([, pair]) => pair[0] === cleanKey(section) && pair[1] === cleanKey(label))?.[0]
    || `section:${cleanKey(section)}:${cleanKey(label)}`;
}

const columnIndex = (ref: string) => [...ref.replace(/\d/g, "")].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
export const FULL_FORM_FIELDS = template.headers.map((label, index) => {
  const group = [...template.groups].reverse().find(item => columnIndex(item.ref) <= index)!;
  const section = cleanKey(label) === "nssfregistered" ? "NSSF INFO" : group.title.trim().split("\n")[0];
  return { key: fullFormFieldKey(section, label), label, category: section, reference: index === 0, required: cleanKey(section) === "employeeinfo" && cleanKey(label) === "fullnameen" };
});

export function detectFullFormMappings(headers: string[]): ColumnMappingState {
  return Object.fromEntries(FULL_FORM_FIELDS.map(({ key, category, label }) => [key, headers.find(header => {
    const separator = header.indexOf(" / ");
    return cleanKey(header.slice(0, separator)) === cleanKey(category) && cleanKey(header.slice(separator + 3)) === cleanKey(label);
  }) || ""]));
}
