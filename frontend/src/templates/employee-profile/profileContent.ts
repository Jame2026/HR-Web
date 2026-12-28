import type { IconName } from '../hr-dashboard/Icon'

/** `wide` fields take a full row on small screens. */
type Field = Readonly<{ label: string; value: string; wide?: boolean }>
export type Section = Readonly<{ title: string; icon: IconName; fields: readonly Field[] }>
type ProfileTab = Readonly<{ id: string; label: string; sections: readonly Section[] }>

const DATE = 'DD/MM/YYYY'
const PHONE = '+000 00 000 000'
const EMAIL = 'name@example.com'
const AMOUNT = '0.00'
const NONE = 'Not provided'

export const profileTabs: readonly ProfileTab[] = [
  { id: 'personal', label: 'Personal', sections: [
    { title: 'Personal Information', icon: 'user-round', fields: [
      { label: 'Display Name', value: 'Employee Name' },
      { label: 'Date of Birth', value: DATE },
      { label: 'Gender', value: NONE },
      { label: 'Marital Status', value: NONE },
      { label: 'Nationality', value: NONE },
      { label: 'Blood Group', value: NONE },
    ] },
    { title: 'Contact Details', icon: 'phone', fields: [
      { label: 'Email', value: EMAIL, wide: true },
      { label: 'Primary Contact', value: PHONE },
      { label: 'Secondary Contact', value: PHONE },
      { label: 'Current Address', value: 'Street, District, City', wide: true },
      { label: 'Permanent Address', value: 'Street, District, City', wide: true },
    ] },
  ] },
  { id: 'employment', label: 'Employment', sections: [
    { title: 'Job Details', icon: 'briefcase', fields: [
      { label: 'Employee ID', value: 'EMP-0000' },
      { label: 'Job Title', value: 'Job Title' },
      { label: 'Department', value: 'Department' },
      { label: 'Employment Type', value: 'Employment Type' },
      { label: 'Reporting Manager', value: 'Manager Name' },
      { label: 'Work Location', value: 'Office Location' },
    ] },
    { title: 'Employment Dates', icon: 'calendar-days', fields: [
      { label: 'Joining Date', value: DATE },
      { label: 'Probation End Date', value: DATE },
      { label: 'Contract End Date', value: DATE },
    ] },
  ] },
  { id: 'salary', label: 'Salary & Comp', sections: [
    { title: 'Compensation', icon: 'sheet', fields: [
      { label: 'Basic Salary', value: AMOUNT },
      { label: 'Allowances', value: AMOUNT },
      { label: 'Deductions', value: AMOUNT },
      { label: 'Currency', value: 'Currency' },
      { label: 'Pay Frequency', value: 'Pay Frequency' },
      { label: 'Effective Date', value: DATE },
    ] },
  ] },
  { id: 'documents', label: 'Documents', sections: [
    { title: 'Identity Documents', icon: 'file-text', fields: [
      { label: 'Document Type', value: 'Document Type' },
      { label: 'Document Number', value: 'XXXX-XXXX' },
      { label: 'Expiry Date', value: DATE },
    ] },
    { title: 'Employment Documents', icon: 'files', fields: [
      { label: 'Contract', value: 'File name' },
      { label: 'Offer Letter', value: 'File name' },
      { label: 'Last Updated', value: DATE },
    ] },
  ] },
  { id: 'education', label: 'Education', sections: [
    { title: 'Highest Qualification', icon: 'presentation', fields: [
      { label: 'Qualification', value: 'Qualification' },
      { label: 'Field of Study', value: 'Field of Study' },
      { label: 'Institution', value: 'Institution Name' },
      { label: 'Start Date', value: DATE },
      { label: 'Completion Date', value: DATE },
      { label: 'Grade', value: NONE },
    ] },
  ] },
  { id: 'experience', label: 'Experience', sections: [
    { title: 'Previous Employment', icon: 'briefcase', fields: [
      { label: 'Company', value: 'Company Name' },
      { label: 'Position', value: 'Job Title' },
      { label: 'Location', value: 'City, Country' },
      { label: 'Start Date', value: DATE },
      { label: 'End Date', value: DATE },
      { label: 'Reason for Leaving', value: NONE },
    ] },
  ] },
  { id: 'bank', label: 'Bank', sections: [
    { title: 'Bank Account', icon: 'building-2', fields: [
      { label: 'Bank Name', value: 'Bank Name' },
      { label: 'Account Name', value: 'Account Name' },
      { label: 'Account Number', value: 'XXXX XXXX XXXX' },
      { label: 'Branch', value: 'Branch Name' },
      { label: 'Currency', value: 'Currency' },
      { label: 'Payment Method', value: 'Payment Method' },
    ] },
  ] },
  { id: 'emergency', label: 'Emergency', sections: [
    { title: 'Emergency Contact', icon: 'phone', fields: [
      { label: 'Contact Name', value: 'Contact Name' },
      { label: 'Relationship', value: 'Relationship' },
      { label: 'Phone', value: PHONE },
      { label: 'Email', value: EMAIL, wide: true },
      { label: 'Address', value: 'Street, District, City', wide: true },
    ] },
  ] },
  { id: 'assets', label: 'Assets', sections: [
    { title: 'Assigned Asset', icon: 'clipboard-check', fields: [
      { label: 'Asset Name', value: 'Asset Name' },
      { label: 'Asset Tag', value: 'AST-0000' },
      { label: 'Serial Number', value: 'XXXX-XXXX' },
      { label: 'Assigned Date', value: DATE },
      { label: 'Condition', value: 'Condition' },
      { label: 'Return Date', value: DATE },
    ] },
  ] },
]

type Summary = Readonly<{ label: string; value: string; active?: boolean }>

export const liveStatus: readonly Summary[] = [
  { label: 'Tenure', value: '0 years, 0 months' },
  { label: 'Leave Balance', value: '0 days' },
  { label: 'Status', value: 'Active', active: true },
]

export const workSummary: readonly Summary[] = [
  { label: 'Department', value: 'Department' },
  { label: 'Reporting Manager', value: 'Manager Name' },
  { label: 'Work Schedule', value: 'Schedule Name' },
]
