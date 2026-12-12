/** Semantic colour tokens shared by every alert surface in the app. */

export type AlertVariant = "info" | "success" | "warning" | "error" | "notification";

export interface AlertVariantStyle {
  icon: string;
  iconBg: string;
  border: string;
  button: string;
  bar: string;
  tint: string;
}

export const alertVariantStyles: Record<AlertVariant, AlertVariantStyle> = {
  info: {
    icon: "ri-information-fill",
    iconBg: "bg-blue-500",
    border: "border-blue-500",
    button: "bg-blue-500 hover:bg-blue-600 active:bg-blue-700",
    bar: "bg-blue-500",
    tint: "bg-blue-50/70 dark:bg-blue-500/10",
  },
  success: {
    icon: "ri-checkbox-circle-fill",
    iconBg: "bg-green-500",
    border: "border-green-500",
    button: "bg-green-500 hover:bg-green-600 active:bg-green-700",
    bar: "bg-green-500",
    tint: "bg-green-50/70 dark:bg-green-500/10",
  },
  warning: {
    icon: "ri-alert-fill",
    iconBg: "bg-orange-500",
    border: "border-orange-500",
    button: "bg-orange-500 hover:bg-orange-600 active:bg-orange-700",
    bar: "bg-orange-500",
    tint: "bg-orange-50/70 dark:bg-orange-500/10",
  },
  error: {
    icon: "ri-close-circle-fill",
    iconBg: "bg-red-500",
    border: "border-red-500",
    button: "bg-red-500 hover:bg-red-600 active:bg-red-700",
    bar: "bg-red-500",
    tint: "bg-red-50/70 dark:bg-red-500/10",
  },
  notification: {
    icon: "ri-megaphone-fill",
    iconBg: "bg-purple-500",
    border: "border-purple-500",
    button: "bg-purple-500 hover:bg-purple-600 active:bg-purple-700",
    bar: "bg-purple-500",
    tint: "bg-purple-50/70 dark:bg-purple-500/10",
  },
};
