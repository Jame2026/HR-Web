export interface ChangeStatusTypeItem {
  id: string;
  name: string;
  code?: string | null;
  remark?: string | null;
  change_contract: boolean;
  status: "active" | "inactive";
  display_order: number;
}

export const DEFAULT_CHANGE_STATUS_TYPES: ChangeStatusTypeItem[] = [
  { id: "cst-1", name: "Allowance Adjustment (+)", change_contract: false, status: "active", display_order: 1 },
  { id: "cst-2", name: "Allowance Adjustment (-)", change_contract: false, status: "active", display_order: 2 },
  { id: "cst-3", name: "Annual Salary Increase", change_contract: false, status: "active", display_order: 3 },
  { id: "cst-4", name: "Benefit Adjustment", change_contract: false, status: "active", display_order: 4 },
  { id: "cst-5", name: "Change Contract", change_contract: true, status: "active", display_order: 5 },
  { id: "cst-6", name: "Demotion", change_contract: false, status: "active", display_order: 6 },
  { id: "cst-7", name: "Extend Probation", change_contract: false, status: "active", display_order: 7 },
  { id: "cst-8", name: "Pass Probation", change_contract: false, status: "active", display_order: 8 },
  { id: "cst-9", name: "Promotion", change_contract: false, status: "active", display_order: 9 },
  { id: "cst-10", name: "Resign", change_contract: false, status: "active", display_order: 10 },
];
