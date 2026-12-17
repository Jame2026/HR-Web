import { withAppPrintFont } from "@/lib/appPrintFont";
import { openPrintWindow } from "@/lib/printWindow";

export function printHtmlDocument(html: string): boolean {
  // Print via a hidden iframe to eliminate the persistent "about:blank" tab left behind by window.open
  try {
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "none";
    iframe.style.visibility = "hidden";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (doc) {
      doc.open();
      doc.write(withAppPrintFont(html));
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          // Fallback if cross-origin or blocked
        } finally {
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 1000);
        }
      }, 350);

      return true;
    }
  } catch {
    // Fallback if iframe creation fails
  }

  return openPrintWindow(html, true);
}
