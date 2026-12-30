import type { CourseCategory } from "../../api/types";

interface CategoryStyle {
  bg: string;
  wave: string;
  light: string;
  icon: string;
  iconClass: string;
}

export const CATEGORY_STYLES: Record<CourseCategory, CategoryStyle> = {
  Compliance: { bg: "#FBD9E4", wave: "#F0487F", light: "#F791B2", icon: "#8F1240", iconClass: "ri-shield-check-line" },
  Onboarding: { bg: "#DCE7FD", wave: "#2F57DA", light: "#86A4F2", icon: "#1B388F", iconClass: "ri-user-line" },
  Skills: { bg: "#D3ECF9", wave: "#1C7FD6", light: "#7DBFEC", icon: "#0B4675", iconClass: "ri-chat-3-line" },
  Leadership: { bg: "#E2E5F1", wave: "#28325A", light: "#8D97BC", icon: "#1C2444", iconClass: "ri-flag-line" },
  General: { bg: "#E8EAF0", wave: "#7A84A3", light: "#B4BBCF", icon: "#3A4159", iconClass: "ri-book-open-line" },
};

export const CATEGORIES = Object.keys(CATEGORY_STYLES) as CourseCategory[];

/** Unknown stored categories are shown as General. */
export const toCategory = (value: string | null | undefined): CourseCategory =>
  CATEGORIES.find((category) => category.toLowerCase() === value?.trim().toLowerCase()) ?? "General";
