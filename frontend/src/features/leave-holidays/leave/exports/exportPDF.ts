import type { LeaveRequest } from "../types";
import { buildLeavePdfDocument } from "./pdf/pdfDocumentTemplate";

/**
 * Exports the filtered leave requests to a printable PDF document
 * with live-matching UI typography, stat cards, and status badges.
 */
export function exportLeavePDF(
  filteredRequests: LeaveRequest[],
  title = "Leaves & Time Off"
): boolean {
  if (!filteredRequests || filteredRequests.length === 0) {
    return false;
  }

  const html = buildLeavePdfDocument(filteredRequests, title);
  return openBlobPrintWindow(html);
}

/**
 * Opens a dedicated print preview window backed by an in-memory HTML Blob.
 * Avoids browser popup blockers and the Chromium 'about:blank' header bug.
 */
function openBlobPrintWindow(html: string): boolean {
  try {
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const printWindow = window.open(blobUrl, "_blank");

    if (printWindow) {
      printWindow.focus();
      return true;
    }
  } catch (err) {
    console.error("Blob print window creation failed:", err);
  }

  // Fallback direct window write if blob window failed
  try {
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      return true;
    }
  } catch (err) {
    console.error("Direct print window fallback failed:", err);
  }

  return false;
}
