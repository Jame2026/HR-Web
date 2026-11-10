export { default as HirePage } from "./recruitment/page";
export { default as CandidateDetailPage } from "./recruitment/CandidateDetail";
export { default as OnboardingPage } from "./onboarding/page";
export { default as OnboardingChecklistPage } from "./checklists/page";
export { default as OffboardingPage } from "./offboarding/workflows/page";
export { default as ExitPage } from "./offboarding/exits/page";
export { default as ExitSettingsPage } from "./offboarding/exits/settings/ExitSettingsPage";

export type * from "./recruitment/types";
export type * from "./recruitment/types/contractTypes";

export { NOTICE_PERIOD_OPTIONS } from "./recruitment/constants";
export { exportHiringInfoPdf } from "./recruitment/exports/exportHiringInfoPdf";
export { exportHiringInfoWord } from "./recruitment/exports/exportHiringInfoWord";
export { REQUIRED_DOCUMENT_SLOTS, findSlotDocument } from "./recruitment/constants/documentPortalConfig";
export { DOCUMENT_STATUS_CONFIG, getDocumentVerificationStatus } from "./recruitment/constants/documentStatusConfig";
export { UNI_LOGO_BASE64 } from "./recruitment/exports/templates/uniLogoBase64";
export { OPS_LOGO_BASE64 } from "./recruitment/exports/opsLogoBase64";
export { resolveUserIdForEmployee } from "./recruitment/services/notifications/recruitmentRecipients";
