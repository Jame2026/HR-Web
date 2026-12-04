export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function openPrintWindow(html: string, closeAfterPrint = false): boolean {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const printWindow = window.open(url, "_blank");
  if (!printWindow) {
    URL.revokeObjectURL(url);
    return false;
  }
  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
    if (closeAfterPrint) printWindow.close();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, 400);
  return true;
}
