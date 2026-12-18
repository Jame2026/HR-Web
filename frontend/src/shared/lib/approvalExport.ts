import type { WorkSheet } from "@/lib/xlsx";

export type ExportReviewer = {
  name: string;
  status: string;
  requestedAt: string;
  actionAt?: string;
  reason?: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "2-digit", year: "numeric",
});

function reportDate(value?: string) {
  const date = value && new Date(value);
  return date && Number.isFinite(date.getTime()) ? dateFormatter.format(date) : "-";
}

export type ExportApprovals = {
  supervisor: ExportReviewer[];
  department_head: ExportReviewer[];
  cc?: ExportReviewer[];
};

/** Decisions shown under request status, excluding waiting, skipped and notification rows. */
export function approvalDecisionRows(reviews?: ExportApprovals) {
  return [
    ...(reviews?.supervisor ?? []).map(review => ({ ...review, role: "Supervisor" })),
    ...(reviews?.department_head ?? []).map(review => ({ ...review, role: "Head of Department" })),
    ...(reviews?.cc ?? []).map(review => ({ ...review, role: "CC" })),
  ].filter(review => review.status === "Approved" || review.status === "Rejected");
}

const reviewHeaders = ["Status", "Date Requested", "Action Date", "Reason"];
export const approvalHeaders = [
  "Supervisor (Approver)", ...reviewHeaders,
  "Head of Department (Approver)", ...reviewHeaders,
  "CC", ...reviewHeaders,
];

export function roleCells(name: string | null | undefined, reviews: ExportReviewer[] = []) {
  if (!reviews.length) {
    return name?.trim() ? [name.trim(), "Not requested", "-", "-", ""] : ["", "", "", "", ""];
  }
  const reasons = reviews.map(review =>
    ["Approved", "Rejected", "Voided"].includes(review.status) ? review.reason || "" : ""
  );
  return [
    reviews.map(review => review.name).join("\n") || "-",
    reviews.map(review => review.status).join("\n") || "-",
    reviews.map(review => reportDate(review.requestedAt)).join("\n"),
    reviews.map(review => reportDate(review.actionAt)).join("\n"),
    reasons.some(Boolean) ? reasons.join("\n") : "",
  ];
}

export function approvalColumns(reviews?: ExportApprovals) {
  const decidedByCc = reviews?.cc?.some(review => review.status === "Approved" || review.status === "Rejected");
  function approverColumns(steps?: ExportReviewer[]) {
    if (decidedByCc && !steps?.length) return ["", "Skipped", "", "", ""];
    return roleCells(null, steps);
  }
  return [
    ...approverColumns(reviews?.supervisor),
    ...approverColumns(reviews?.department_head),
    ...roleCells(null, reviews?.cc),
  ];
}

export function formatApprovalSheet(sheet: WorkSheet, dataWidths: number[]) {
  const widths = [...dataWidths, 28, 18, 19, 17, 32, 36, 18, 19, 17, 32, 28, 22, 19, 17, 32];
  for (const row of sheet.data) {
    row.forEach((value, column) => {
      if (value instanceof Date) return;
      for (const line of String(value ?? "").split("\n")) {
        const width = Math.ceil(line.length * 1.2) + 3;
        widths[column] = Math.max(widths[column], Math.min(width, 55));
      }
    });
  }
  sheet["!cols"] = widths.map(wch => ({ wch }));
  sheet["!wrapText"] = true;
  sheet["!autoRowHeight"] = true;
}
