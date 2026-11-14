import { uiText as appUiText } from "@/i18n/ui-text";
import { api } from "@/shared/lib/apiClient";
import type { Candidate, CandidateDocument, OfferLetter } from "../types";
import { previewOfferLetterHtml, exportOfferLetterPdf } from "../exports/exportOfferLetterPdf";
import { exportOfferLetterWord } from "../exports/exportOfferLetterWord";
import { toast } from "@/components/Toast";

export function getFileIcon(name: string, type?: string) {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf" || type?.includes("pdf")) {
    return { icon: "ri-file-pdf-2-line", color: "text-rose-600", bg: "bg-rose-50", border: "border-rose-100" };
  }
  if (["doc", "docx"].includes(ext) || type?.includes("word") || type?.includes("document")) {
    return { icon: "ri-file-word-2-line", color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-100" };
  }
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext) || type?.startsWith("image/")) {
    return { icon: "ri-image-line", color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-100" };
  }
  if (["zip", "rar", "7z", "tar"].includes(ext) || type?.includes("zip") || type?.includes("compressed")) {
    return { icon: "ri-file-zip-line", color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-100" };
  }
  return { icon: "ri-file-text-line", color: "text-indigo-600", bg: "bg-indigo-50", border: "border-indigo-100" };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isOfferDocument(doc: CandidateDocument): boolean {
  const isHttpUrl = Boolean(
    doc.url &&
      (doc.url.startsWith("http://") ||
        doc.url.startsWith("https://") ||
        doc.url.startsWith("blob:"))
  );

  return (
    !isHttpUrl &&
    Boolean(
      doc.url?.startsWith("#") ||
        doc.url?.startsWith("offer-") ||
        doc.name?.toLowerCase().includes("offer") ||
        doc.name?.toLowerCase().includes("proposal") ||
        ["offer", "accepted", "rejected", "salary_negotiation"].includes(doc.stage_key || "")
    )
  );
}

export async function resolveOfferForDocument(
  candidate: Candidate | null,
  doc: CandidateDocument,
  activeOffer?: OfferLetter | null
): Promise<OfferLetter | null> {
  const match = (doc.name + " " + (doc.url || "")).match(/OFF-\d{4}-\d+/i);
  const offerNumber = match ? match[0].toUpperCase() : null;

  // 1. Direct match with active offer
  if (activeOffer) {
    if (!offerNumber || activeOffer.offer_number?.toUpperCase() === offerNumber) {
      return activeOffer;
    }
  }

  // Resolve persisted offers through the authenticated API.
  if (offerNumber) {
    try {
      const offers = await api.get<OfferLetter[]>(`/recruitment/offers?offerNumber=${encodeURIComponent(offerNumber)}`);
      if (offers[0]) return offers[0];
    } catch { /* Continue with candidate scoped lookup. */ }
  }

  // Otherwise resolve the candidate's latest persisted offer.
  if (candidate?.id) {
    try {
      const offers = await api.get<OfferLetter[]>(`/recruitment/offers?candidateId=${encodeURIComponent(candidate.id)}`);
      return offers[0] || null;
    } catch { /* No persisted offer is available. */ }
  }

  return null;
}

export function openOfferDocumentPreview(
  offer: OfferLetter,
  onExportPdf?: (offer: OfferLetter) => void
): boolean {
  try {
    const opened = previewOfferLetterHtml(offer);
    if (!opened) {
      toast(appUiText("Pop-up Blocked"), appUiText("Opening printable PDF preview..."), "info");
      if (onExportPdf) {
        onExportPdf(offer);
      } else {
        exportOfferLetterPdf(offer);
      }
    }
    return true;
  } catch (err) {
    console.warn("Could not open HTML preview, trying direct PDF print:", err);
    try {
      if (onExportPdf) {
        onExportPdf(offer);
      } else {
        exportOfferLetterPdf(offer);
      }
      return true;
    } catch {
      return false;
    }
  }
}

export async function downloadOfferDocument(
  offer: OfferLetter,
  format: "word" | "pdf",
  onExportWord?: (offer: OfferLetter) => Promise<any> | void,
  onExportPdf?: (offer: OfferLetter) => void
): Promise<void> {
  if (format === "word") {
    if (onExportWord) {
      await onExportWord(offer);
    } else {
      await exportOfferLetterWord(offer);
    }
    toast(appUiText("Document Exported"), appUiText("Downloaded {{value0}} Word document.", { value0: (offer.offer_number) }), "success");
  } else {
    if (onExportPdf) {
      onExportPdf(offer);
    } else {
      exportOfferLetterPdf(offer);
    }
  }
}
