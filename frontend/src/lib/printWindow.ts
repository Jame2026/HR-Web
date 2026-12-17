import { withAppPrintFont } from "./appPrintFont";
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function openPrintWindow(html: string, closeAfterPrint = false): boolean {
  const url = URL.createObjectURL(new Blob([withAppPrintFont(html)], { type: "text/html" }));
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

export function escapeDeep<T>(value: T): T {
  if (typeof value === "string") return escapeHtml(value) as T;
  if (Array.isArray(value)) return value.map((item) => escapeDeep(item)) as T;
  if (value && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return value;
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, escapeDeep(item)])) as T;
  }
  return value;
}
