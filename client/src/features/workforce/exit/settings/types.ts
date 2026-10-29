export type ExitSettingTab = "exit-type" | "reason-type";

export interface ExitTypeSetting {
  id: string;
  name: string;
  code?: string | null;
  remark?: string | null;
  status: "active" | "inactive";
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ExitReasonTypeSetting {
  id: string;
  name: string;
  code?: string | null;
  remark?: string | null;
  status: "active" | "inactive";
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface SettingFormData {
  name: string;
  code?: string;
  remark?: string;
  status: "active" | "inactive";
  display_order: number;
}

export const DEFAULT_SETTING_FORM: SettingFormData = {
  name: "",
  code: "",
  remark: "",
  status: "active",
  display_order: 1,
};

export const DEFAULT_EXIT_TYPES: ExitTypeSetting[] = [
  { id: "c2dfc09f-09ac-45b4-984c-fb47494faf00", name: "Cut Off", status: "active", display_order: 1 },
  { id: "fbfed7ab-4f30-464f-81b6-a6b304c7da56", name: "End Contract", status: "active", display_order: 2 },
  { id: "51b18fd0-f72d-4928-bbb0-27c7cb653eb1", name: "Fail Probation", status: "active", display_order: 3 },
  { id: "647edda4-d388-41b9-8616-03801414c9d2", name: "Reject to Join", status: "active", display_order: 4 },
  { id: "5048d5e4-3f63-40a1-9cb1-fef51a453bd2", name: "Resignation", status: "active", display_order: 5 },
  { id: "696e3c1d-2817-4a0b-988e-5293f6f5c607", name: "Suspension", status: "active", display_order: 6 },
  { id: "282f6fd4-88cb-49f6-abd8-a21a87b3b8a9", name: "Termination", status: "active", display_order: 7 },
  { id: "ac350c85-2b79-4ec2-a407-bcf230d4c51c", name: "Walk out", status: "active", display_order: 8 },
];

export const DEFAULT_REASON_TYPES: ExitReasonTypeSetting[] = [
  { id: "17061364-47e8-4c41-8edc-0098af590bad", name: "Better Opportunity", status: "active", display_order: 1 },
  { id: "58321b8a-2237-4ad4-abba-689464759363", name: "Career Growth", status: "active", display_order: 2 },
  { id: "fac2e0c6-c6a9-42b3-a037-f58bd435dc0c", name: "Compensation / Salary", status: "active", display_order: 3 },
  { id: "d298ced2-c9cc-4a8a-8e95-ec8edcd87068", name: "Contract Expiration", status: "active", display_order: 4 },
  { id: "85100701-de40-4c58-8cf6-ca2bb996cb54", name: "Family / Personal Matters", status: "active", display_order: 5 },
  { id: "447a92b9-b5b1-4fa6-aa74-a6bc907d1059", name: "Health / Medical", status: "active", display_order: 6 },
  { id: "77fc64fe-dfcf-4158-b123-c62ca9923038", name: "Misconduct", status: "active", display_order: 7 },
  { id: "6de00a4d-33a6-49a6-af39-c63a66ff0289", name: "Performance Issue", status: "active", display_order: 8 },
  { id: "d2802e82-caee-454a-bf2f-5f21b77f3a9b", name: "Personal Reasons", status: "active", display_order: 9 },
  { id: "a8ccbe83-ad7a-4df7-a218-0bb116143c4c", name: "Relocation", status: "active", display_order: 10 },
  { id: "431053a2-2c4c-4323-b3b1-33ea2c902d51", name: "Restructuring / Layoff", status: "active", display_order: 11 },
  { id: "9714e28a-061b-41f7-aa32-59125dbced08", name: "Retirement", status: "active", display_order: 12 },
  { id: "937cf797-b51d-4e7a-9e77-9ddd0ed345da", name: "Other", status: "active", display_order: 13 },
];
