export interface LeaveApprovalFlowStep {
  id: string;
  conditionPrefix?: "OR" | "AND" | "CC" | "" | string;
  approvalCondition?: "AND" | "OR" | "CC";
  flowTitle: string;
  flowType: "Employee" | "Role" | "Manager" | "Supervisor" | string;
  description: string;
  employeeId?: string;
  condition: string;
  step: number;
  expiredHours?: string | number;
  displayInPrint: boolean;
  avatarUrl?: string | null;
  position?: string | null;
}

export interface LeaveApprovalFlowGroup {
  id: string;
  flowName: string;
  sortOrder: number;
  businessUnit?: string[];
  site: string[];
  department: string[];
  position?: string[];
  designation?: string[];
  employeeType: string[];
  steps?: LeaveApprovalFlowStep[];
  approverSteps?: import("./leaveApprovalFlowService").ApproverStepConfig[];
  createdAt?: string;
  updatedAt?: string;
}

export const STORAGE_KEY = "hrsystem_leave_approval_flow_groups";
export const STEPS_STORAGE_PREFIX = "hrsystem_leave_approval_table_steps";

export const DEFAULT_UNI_TABLE_STEPS: LeaveApprovalFlowStep[] = [
  {
    id: "step-uni-1",
    conditionPrefix: "",
    approvalCondition: "AND",
    flowTitle: "Notified to",
    flowType: "Line Supervisor",
    description: "Line Supervisor",
    condition: ">=0",
    step: 1,
    expiredHours: "",
    displayInPrint: true,
  },
  {
    id: "step-uni-2",
    conditionPrefix: "OR",
    approvalCondition: "OR",
    flowTitle: "Notified to",
    flowType: "Head of Department",
    description: "Head of Department",
    condition: ">=0",
    step: 2,
    expiredHours: "",
    displayInPrint: true,
  },
  {
    id: "step-uni-3",
    conditionPrefix: "CC",
    approvalCondition: "CC",
    flowTitle: "Notified to",
    flowType: "HR Department",
    description: "HR Division and Department",
    condition: ">=0",
    step: 3,
    expiredHours: "",
    displayInPrint: true,
  },
];

export const DEFAULT_SAMPLE_STEPS: LeaveApprovalFlowStep[] = DEFAULT_UNI_TABLE_STEPS;

export const DEFAULT_FIRST_FLOW_GROUP: LeaveApprovalFlowGroup = {
  id: "group-1792143481976",
  flowName: "First Flow",
  sortOrder: 1,
  businessUnit: ["UNI Holding"],
  site: ["UNI Building"],
  department: ["ADMIN & FINANCE"],
  position: ["All"],
  designation: ["All"],
  employeeType: ["All"],
  steps: DEFAULT_UNI_TABLE_STEPS,
};

export const DEFAULT_LEAVE_APPROVAL_GROUPS: LeaveApprovalFlowGroup[] = [
  DEFAULT_FIRST_FLOW_GROUP,
];

export function convertApproverConfigsToTableSteps(configs: any[]): LeaveApprovalFlowStep[] {
  const result: LeaveApprovalFlowStep[] = [];
  if (!Array.isArray(configs)) return result;

  for (const step of configs) {
    const approvers = step.approvers || [];
    for (let i = 0; i < approvers.length; i++) {
      const app = approvers[i];
      const isFirstRow = result.length === 0;
      result.push({
        id: `step-${step.id || step.stepNumber || 1}-${app.id || i}`,
        conditionPrefix: isFirstRow ? "" : (step.condition || "AND"),
        approvalCondition: (step.condition as "AND" | "OR") || "AND",
        flowTitle: "Notified to",
        flowType: "Employee",
        description: app.name || "Approver",
        employeeId: app.id,
        condition: ">=0",
        step: step.stepNumber || 1,
        expiredHours: "",
        displayInPrint: true,
      });
    }
  }
  return result;
}

export function convertTableStepsToApproverConfigs(tableSteps: LeaveApprovalFlowStep[]): any[] {
  if (!Array.isArray(tableSteps) || tableSteps.length === 0) return [];

  const byStep = new Map<number, LeaveApprovalFlowStep[]>();
  for (const st of tableSteps) {
    const sNum = st.step || 1;
    if (!byStep.has(sNum)) byStep.set(sNum, []);
    byStep.get(sNum)!.push(st);
  }

  const result: any[] = [];
  for (const [stepNum, steps] of byStep.entries()) {
    const condition = steps.length > 1 && steps[1].approvalCondition ? steps[1].approvalCondition : "AND";
    result.push({
      id: `step-${stepNum}`,
      stepNumber: stepNum,
      stepTitle: `Step ${stepNum}`,
      condition: condition as "AND" | "OR",
      approvers: steps.map((s, idx) => ({
        id: s.employeeId || s.id || `app-${idx}`,
        name: s.description,
        role: s.flowType === "Employee" ? "Approver" : s.flowType,
      })),
    });
  }
  return result;
}
