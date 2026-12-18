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

export function approverCells(reviewers: ExportReviewer[] = []) {
  return [
    reviewers.map(reviewer => reviewer.name),
    reviewers.map(reviewer => reviewer.status),
    reviewers.map(reviewer => reportDate(reviewer.requestedAt)),
    reviewers.map(reviewer => reportDate(reviewer.actionAt)),
    reviewers.map(reviewer => reviewer.reason || "-"),
  ].map(values => values.join("\n") || "-");
}

