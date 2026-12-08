export type CheckInAlertVariant = "success" | "reminder" | "error";

export interface CheckInAlertProps {
  open: boolean;
  variant: CheckInAlertVariant;
  title: string;
  location?: string;
  lateMinutes?: number;
  onTap?: () => void;
  onClose: () => void;
  duration?: number;
}
