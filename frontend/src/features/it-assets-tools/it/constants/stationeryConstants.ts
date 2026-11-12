import type { StationeryItemFormState, StationeryRequestFormState } from "../types";

export const STATIONERY_CATEGORIES = [
  "Paper & Notebooks",
  "Writing & Pens",
  "Filing & Binders",
  "Desk & Fasteners",
  "Printer & Toner",
  "Accessories & Badges",
  "Other Supplies",
] as const;

export const STATIONERY_CATEGORY_CONFIG: Record<
  string,
  { label: string; icon: string; color: string; bg: string }
> = {
  "Paper & Notebooks": { label: "Paper & Notebooks", icon: "ri-file-paper-2-line", color: "text-[#253C7D]", bg: "bg-[#253C7D]/10" },
  "Writing & Pens": { label: "Writing & Pens", icon: "ri-edit-line", color: "text-indigo-600", bg: "bg-indigo-50" },
  "Filing & Binders": { label: "Filing & Binders", icon: "ri-folder-shared-line", color: "text-amber-600", bg: "bg-amber-50" },
  "Desk & Fasteners": { label: "Desk & Fasteners", icon: "ri-attachment-line", color: "text-teal-600", bg: "bg-teal-50" },
  "Printer & Toner": { label: "Printer & Toner", icon: "ri-printer-line", color: "text-purple-600", bg: "bg-purple-50" },
  "Accessories & Badges": { label: "Accessories & Badges", icon: "ri-id-card-line", color: "text-cyan-600", bg: "bg-cyan-50" },
  "Other Supplies": { label: "Other Supplies", icon: "ri-box-3-line", color: "text-slate-600", bg: "bg-slate-100" },
};

export const STATIONERY_STATUS_CONFIG = {
  in_stock: { label: "In Stock", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", dot: "bg-emerald-500" },
  low_stock: { label: "Low Stock Alert", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", dot: "bg-amber-500" },
  out_of_stock: { label: "Out of Stock", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", dot: "bg-rose-500" },
};

export const STATIONERY_REQUEST_STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; border: string; icon: string }
> = {
  pending: { label: "Pending Approval", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", icon: "ri-time-line" },
  approved: { label: "Approved (Ready to Issue)", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", icon: "ri-check-line" },
  issued: { label: "Issued & Disbursed", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", icon: "ri-checkbox-circle-fill" },
  rejected: { label: "Declined", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", icon: "ri-close-circle-line" },
};

export const INITIAL_STATIONERY_FORM: StationeryItemFormState = {
  name: "",
  category: "Paper & Notebooks",
  sku: "",
  stock_quantity: 10,
  min_stock_level: 5,
  unit: "box",
  unit_cost: "",
  location: "Main Supply Room",
  branch_id: "",
};

export const INITIAL_STATIONERY_REQUEST_FORM: StationeryRequestFormState = {
  item_id: "",
  requested_by_name: "",
  department: "General",
  quantity: 1,
  purpose: "",
  urgency: "normal",
  branch_id: "",
};
