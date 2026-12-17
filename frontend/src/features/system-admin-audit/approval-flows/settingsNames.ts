import type { useUiText } from "@/hooks/useUiText";
import { reviewerTypeLabels } from "./labels";
import type { ApprovalModule, ApprovalReviewer, ApprovalSettings } from "./types";

type UiText = ReturnType<typeof useUiText>;

/** Display name of a reviewer: the employee's or role's name, or the reviewer type label. */
export function approvalReviewerName(settings: ApprovalSettings, reviewer: ApprovalReviewer, $ui: UiText) {
  if (reviewer.type === "employee") {
    return settings.employeeNames?.[reviewer.target ?? ""] || $ui("Unavailable employee");
  }
  if (reviewer.type === "role") {
    const role = settings.roles.find(role => role.id === reviewer.target);
    return role ? `${role.name} (${$ui("Role")})` : $ui("Unavailable role");
  }
  return $ui(reviewerTypeLabels[reviewer.type]);
}

/** Display name of a module: its saved name, then its standard name, then its code. */
export function approvalModuleName(settings: ApprovalSettings, module: ApprovalModule, $ui: UiText) {
  return $ui(settings.modules[module] ?? settings.moduleChoices.find(choice => choice.code === module)?.name ?? module);
}
