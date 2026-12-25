import type { LeaveRequest } from "../../types";
import { formatBiometricId } from "@/lib/biometricUtils";
import {
  formatDMY,
  formatDateTime,
  getLeaveEmployeeName,
  getLeaveEmployeeInitials,
  extractReasonAndRemark,
} from "../../utils/leaveDisplayUtils";
import { getConfiguredLeaveType } from "../../utils/leaveTypeResolver";
import { PDF_ICONS } from "./pdfIcons";
import { escapeHtml } from "@/lib/printWindow";

/**
 * Generates HTML table rows for the PDF report.
 * Strictly matches the live UI table record format in LeaveTableRow.tsx.
 */
export function buildLeavePdfTableRows(requests: LeaveRequest[]): string {
  return requests
    .map((r, idx) => {
      const typeInfo = getConfiguredLeaveType(r.leave_type);
      const isHalfDay = r.days < 1 || (r.reason && r.reason.toLowerCase().includes("half day"));
      const empName = getLeaveEmployeeName(r.employees);
      const initials = getLeaveEmployeeInitials(r.employees);
      const empCode =
        r.employees?.employee_code || r.employees?.biometric_user_id || r.employee_id.slice(0, 5);
      const rawBio = r.employees?.biometric_user_id || r.employees?.employee_code;
      const bName = Array.isArray((r.employees as any)?.branches)
        ? (r.employees as any)?.branches[0]?.name
        : (r.employees as any)?.branches?.name || (r.employees as any)?.bu_full_name || "";
      const bioId = formatBiometricId(rawBio, bName);

      const { cleanReason, cleanRemark } = extractReasonAndRemark(r.reason, r.remark);

      const dateRangeStr = `${formatDMY(r.start_date)} - ${formatDMY(r.end_date)}`;

      const statusMeta: Record<string, { css: string; label: string }> = {
        approved: { css: "status-approved", label: "Approved" },
        recorded: { css: "status-recorded", label: "Recorded" },
        rejected: { css: "status-rejected", label: "Rejected" },
        cancelled: { css: "status-cancelled", label: "Cancelled" },
      };
      const { css: statusClass, label: statusLabel } = statusMeta[r.status] ?? {
        css: "status-pending",
        label: "Pending",
      };

      return `<tr>
        <td class="col-no">${idx + 1}</td>

        <td class="col-type">
          <div class="leave-fullname">${escapeHtml(typeInfo.name)}</div>
          <div class="type-badges">
            <span class="badge-daily">Daily</span>
            <span class="badge-daytype">${isHalfDay ? "Half Day" : "Full Day"}</span>
          </div>
        </td>

        <td class="col-emp">
          <div class="emp-cell">
            ${
              r.employees?.avatar_url
                ? `<img src="${r.employees.avatar_url}" alt="${empName}" class="emp-avatar-img" />`
                : `<div class="emp-avatar-circle">${initials}</div>`
            }
            <div class="emp-details">
              <div class="emp-name">${empName}</div>
              ${
                bioId
                  ? `<div class="emp-bio-wrap">
                      <span class="badge-biometric">
                        ${PDF_ICONS.fingerprint}
                        <span>${bioId}</span>
                      </span>
                    </div>`
                  : `<div class="emp-bio-wrap">
                      <span class="badge-code">${empCode}</span>
                    </div>`
              }
            </div>
          </div>
        </td>

        <td class="col-date">
          <div class="date-range-text">${dateRangeStr}</div>
          <div class="date-badges">
            <span class="badge-duration">${r.days} Days</span>
            ${
              isHalfDay
                ? `<span class="badge-duration">12:00 PM - 5:00 PM : 0.5 Day</span>`
                : ""
            }
            <span class="badge-deduction">${escapeHtml(typeInfo.code)} : - ${r.days} Days</span>
          </div>
        </td>

        <td class="col-reason">
          <div class="reason-text">${cleanReason}</div>
          <div class="reason-sub">
            Requested by <span class="author-name">${empName}</span> on <span>${formatDateTime(
        r.created_at
      )}</span>
          </div>
        </td>

        <td class="col-remark">
          <div class="remark-text">${cleanRemark}</div>
        </td>

        <td class="col-status">
          <span class="status-pill ${statusClass}">${statusLabel}</span>
        </td>
      </tr>`;
    })
    .join("");
}
