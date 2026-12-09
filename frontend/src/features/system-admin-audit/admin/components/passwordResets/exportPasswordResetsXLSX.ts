import type { PasswordResetRequest } from "../../types";
import { getResetContact } from "./passwordResetTabUtils";
import { utils, downloadXlsx } from "@/lib/xlsx";

const formatDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getFullYear()} ${date.toLocaleTimeString()}`;
};

export function exportPasswordResetsXLSX(requests: PasswordResetRequest[]): void {
  const header = ["User", "Type", "Status", "Requested", "Acted"];
  const rows = requests.map((request) => {
    const contact = getResetContact(request);
    return [
      contact.display,
      contact.isPhone ? "Phone" : "Email",
      request.status,
      formatDateTime(request.requested_at),
      formatDateTime(request.acted_at),
    ];
  });

  const workbook = utils.book_new();
  const sheet = utils.aoa_to_sheet([header, ...rows]);
  utils.book_append_sheet(workbook, sheet, "Password Resets");
  const stamp = new Date().toISOString().slice(0, 10);
  downloadXlsx(workbook, `password-reset-requests-${stamp}.xlsx`);
}
