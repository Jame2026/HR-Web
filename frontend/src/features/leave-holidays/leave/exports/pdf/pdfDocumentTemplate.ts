import type { LeaveRequest } from "../../types";
import { formatDateTime, isConfirmedLeaveStatus } from "../../utils/leaveDisplayUtils";
import { PDF_ICONS } from "./pdfIcons";
import { PDF_STYLES } from "./pdfStyles";
import { buildLeavePdfTableRows } from "./pdfTableRows";

export interface LeavePdfStats {
  total: number;
  approved: number;
  pending: number;
  rejected: number;
  cancelled: number;
  totalApprovedDays: number;
  onLeaveToday: number;
}

/**
 * Calculates aggregate summary metrics for the PDF report stat cards.
 */
export function calculateLeavePdfStats(requests: LeaveRequest[]): LeavePdfStats {
  const total = requests.length;
  const approved = requests.filter((r) => isConfirmedLeaveStatus(r.status)).length;
  const pending = requests.filter((r) => r.status === "pending").length;
  const rejected = requests.filter((r) => r.status === "rejected").length;
  const cancelled = requests.filter((r) => r.status === "cancelled").length;

  const totalApprovedDays = requests
    .filter((r) => isConfirmedLeaveStatus(r.status))
    .reduce((acc, r) => acc + (Number(r.days) || 0), 0);

  const todayStr = new Date().toISOString().slice(0, 10);
  const onLeaveToday = requests.filter(
    (r) => isConfirmedLeaveStatus(r.status) && r.start_date <= todayStr && r.end_date >= todayStr
  ).length;

  return {
    total,
    approved,
    pending,
    rejected,
    cancelled,
    totalApprovedDays,
    onLeaveToday,
  };
}

/**
 * Builds the complete self-contained HTML document for the PDF report.
 */
export function buildLeavePdfDocument(requests: LeaveRequest[], title = "Leaves & Time Off"): string {
  const stats = calculateLeavePdfStats(requests);
  const nowFormatted = formatDateTime(new Date().toISOString());
  const rowsHtml = buildLeavePdfTableRows(requests);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — HRM_OPS Report</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Kantumruy+Pro:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    ${PDF_STYLES}
  </style>
</head>
<body>
  <div class="no-print-bar">
    <div class="no-print-title">
      <span class="brand-logo-badge">HRM_OPS</span>
      <span class="brand-doc-name">${title} — Official Records</span>
      <span class="brand-rec-badge">${stats.total} Records</span>
    </div>
    <div class="no-print-actions">
      <button type="button" class="btn-print" onclick="window.print()">
        ${PDF_ICONS.print}
        <span>Print / Save as PDF</span>
      </button>
      <button type="button" class="btn-close" onclick="window.close()">Close</button>
    </div>
  </div>

  <div class="page-canvas">
    <!-- Header Section -->
    <div class="header-section">
      <div>
        <div class="crumb-bar">
          <span class="crumb-portal">Portal</span>
          <span class="crumb-sep">/</span>
          <span class="crumb-module">Leave Management</span>
        </div>
        <h1 class="main-title">${title}</h1>
      </div>
      <div class="header-meta">
        <div>Generated: <strong>${nowFormatted}</strong></div>
        <div>Total Filtered Records: <strong>${stats.total}</strong></div>
        <div>System: <strong>HRM_OPS Monorepo</strong></div>
      </div>
    </div>

    <!-- 4 Stat Cards matching UI row -->
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-card-top">
          <span class="stat-label">Total Requests</span>
          ${PDF_ICONS.calendarCheck}
        </div>
        <div class="stat-value">${stats.total}</div>
        <div class="stat-subtext">Total active submissions</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-top">
          <span class="stat-label">On Leave Today</span>
          ${PDF_ICONS.userOut}
        </div>
        <div class="stat-value" style="color: #2563eb;">${stats.onLeaveToday}</div>
        <div class="stat-subtext">Employees out today</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-top">
          <span class="stat-label">Pending Review</span>
          ${PDF_ICONS.clock}
        </div>
        <div class="stat-value" style="color: #d97706;">${stats.pending}</div>
        <div class="stat-subtext" style="color: #d97706;">Awaiting action</div>
      </div>

      <div class="stat-card">
        <div class="stat-card-top">
          <span class="stat-label">Total Approved</span>
          ${PDF_ICONS.checkCircle}
        </div>
        <div class="stat-value" style="color: #059669;">
          ${stats.approved}
          <span style="font-size: 11px; font-weight: 600; color: #64748b;">(${stats.totalApprovedDays}d)</span>
        </div>
        <div class="stat-subtext">Approved this period</div>
      </div>
    </div>

    <!-- Table of Records -->
    <div class="table-card">
      <table>
        <thead>
          <tr>
            <th class="col-no">No.</th>
            <th>Leave Type ${PDF_ICONS.sort}</th>
            <th>Employee ${PDF_ICONS.sort}</th>
            <th>Leave Date ${PDF_ICONS.sort}</th>
            <th>Reason ${PDF_ICONS.sort}</th>
            <th>Remark ${PDF_ICONS.sort}</th>
            <th style="text-align: center;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>

    <!-- Footer -->
    <div class="report-footer">
      <div>HRM_OPS Enterprise HRMS &middot; Leaves & Time Off Module</div>
      <div>Showing 1–${stats.total} of ${stats.total} leave records &middot; Page 1 of 1</div>
    </div>
  </div>

  <script>
    function triggerPrint() {
      try {
        window.focus();
        window.print();
      } catch (err) {
        console.warn('Auto print failed:', err);
      }
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function() {
        setTimeout(triggerPrint, 350);
      });
    } else {
      window.addEventListener('load', function() {
        setTimeout(triggerPrint, 400);
      });
    }
  </script>
</body>
</html>`;
}
