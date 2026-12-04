import { uiText as appUiText } from "@/i18n/ui-text";
import type { PasswordResetRequest } from "../../types";
import { getResetContact } from "./passwordResetTabUtils";

const formatDateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
};

const escapeHtml = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function exportPasswordResetsPDF(requests: PasswordResetRequest[]): void {
  const rows = requests.map((request) => {
    const contact = getResetContact(request);
    return `<tr>
      <td>${escapeHtml(contact.display)}<br/><span class="muted">${contact.isPhone ? "Phone" : "Email"}</span></td>
      <td><span class="status status-${request.status}">${request.status.charAt(0).toUpperCase() + request.status.slice(1)}</span></td>
      <td>${escapeHtml(formatDateTime(request.requested_at))}</td>
      <td>${escapeHtml(formatDateTime(request.acted_at))}</td>
    </tr>`;
  }).join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Password Reset Requests</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #172033; padding: 24px; font-size: 12px; }
    h1 { font-size: 16px; margin: 0 0 4px; }
    .muted { color: #64748B; font-size: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B; border-bottom: 1px solid #E2E8F0; padding: 8px 6px; }
    td { padding: 10px 6px; border-bottom: 1px solid #F1F5F9; vertical-align: top; }
    .status { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 10px; font-weight: 700; }
    .status-pending { background: #FEF3C7; color: #92400E; }
    .status-approved { background: #D1FAE5; color: #065F46; }
    .status-rejected { background: #FFE4E6; color: #9F1239; }
    @media print { .no-print { display: none; } }
  </style></head><body>
  <button class="no-print" onclick="window.print()" style="background:#253C7D;color:#fff;border:none;padding:6px 14px;border-radius:4px;cursor:pointer;font-weight:600;font-size:11px;">Print / Save PDF</button>
  <h1>Password Reset Requests</h1>
  <p class="muted">${requests.length} requests · Generated ${escapeHtml(new Date().toLocaleString())}</p>
  <table><thead><tr><th>User</th><th>Status</th><th>Requested</th><th>Acted</th></tr></thead>
  <tbody>${rows}</tbody></table></body></html>`;

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert(appUiText("Please allow popups to generate the print-ready PDF."));
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
