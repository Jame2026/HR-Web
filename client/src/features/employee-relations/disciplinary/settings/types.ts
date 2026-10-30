export interface WarningTypeSetting {
  id: string;
  name: string;
  alert_days_after: number;
  stop_alert_days: number;
  remark: string;
  status: "active" | "inactive";
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface WarningTypeFormData {
  name: string;
  alert_days_after: number;
  stop_alert_days: number;
  remark: string;
  status: "active" | "inactive";
  display_order: number;
}

export const DEFAULT_WARNING_TYPE_FORM: WarningTypeFormData = {
  name: "",
  alert_days_after: 0,
  stop_alert_days: 0,
  remark: "",
  status: "active",
  display_order: 1,
};

export const DEFAULT_WARNING_TYPES: WarningTypeSetting[] = [
  {
    id: "65b24b51-1b6e-4215-8a50-e02107b48b67",
    name: "Instruction",
    alert_days_after: 3,
    stop_alert_days: 1,
    remark: "For minor mistkes!",
    status: "active",
    display_order: 1,
  },
  {
    id: "e9462d00-f591-4b0d-ad87-0484b70ac781",
    name: "Verbal",
    alert_days_after: 7,
    stop_alert_days: 3,
    remark: "A verbal warning is a disciplinary action issued to employees to improve or change their work or behavior in the workplace.",
    status: "active",
    display_order: 2,
  },
  {
    id: "9285691a-a895-4d8e-8a80-a18a63e34d27",
    name: "First Written",
    alert_days_after: 7,
    stop_alert_days: 3,
    remark: "A written warning is a serious disciplinary action taken in a form of documentation.",
    status: "active",
    display_order: 3,
  },
  {
    id: "ccdc63ed-a2f5-4dfd-9db0-539ec316ad6a",
    name: "Second Written",
    alert_days_after: 7,
    stop_alert_days: 3,
    remark: "The employment contract shall be ended if no improvement.",
    status: "active",
    display_order: 4,
  },
  {
    id: "80fd1360-5d6e-4222-ae34-f3822c56af3e",
    name: "Final Warning",
    alert_days_after: 7,
    stop_alert_days: 7,
    remark: "Final warning",
    status: "active",
    display_order: 5,
  },
  {
    id: "575b1466-3447-4586-ab2a-0810d5a678cd",
    name: "Notice",
    alert_days_after: 0,
    stop_alert_days: 0,
    remark: "",
    status: "active",
    display_order: 6,
  },
  {
    id: "c916cca6-98eb-4a5b-81ed-8fc7afadf23f",
    name: "Suspense",
    alert_days_after: 0,
    stop_alert_days: 0,
    remark: "",
    status: "active",
    display_order: 7,
  },
];
