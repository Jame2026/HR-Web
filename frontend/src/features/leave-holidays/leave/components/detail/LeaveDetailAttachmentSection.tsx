import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { LeaveRequest } from "../../types";

interface LeaveDetailAttachmentSectionProps {
  request: LeaveRequest;
}

function getFilenameFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const rawName = pathname.split("/").pop() || "attachment";
    return decodeURIComponent(rawName);
  } catch {
    return url.split("/").pop() || "attachment";
  }
}

function getFileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  if (["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(ext || "")) {
    return {
      icon: "ri-image-line",
      color: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900/50",
    };
  }
  if (ext === "pdf") {
    return {
      icon: "ri-file-pdf-2-line",
      color: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-900/50",
    };
  }
  if (["doc", "docx"].includes(ext || "")) {
    return {
      icon: "ri-file-word-line",
      color: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-900/50",
    };
  }
  return {
    icon: "ri-attachment-line",
    color: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 border-sky-200 dark:border-sky-900/50",
  };
}

export const LeaveDetailAttachmentSection = memo(function LeaveDetailAttachmentSection({
  request,
}: LeaveDetailAttachmentSectionProps) {
  const $ui = useAppUiText();
  const urls: string[] = [];

  if (request.attachment_url && request.attachment_url.startsWith("http")) {
    urls.push(request.attachment_url);
  }

  if (request.reason) {
    const matches = request.reason.matchAll(/\[Attachment:\s*(https?:\/\/[^\]\s]+)\]/gi);
    for (const m of matches) {
      if (m[1] && !urls.includes(m[1])) {
        urls.push(m[1]);
      }
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
      <h2 className="border-b border-slate-200 pb-3 text-xs font-bold uppercase tracking-wide text-[#4a91b8] dark:border-slate-800 dark:text-sky-400">
        {$ui("Attachment Info")}
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-[minmax(180px,25%)_minmax(0,1fr)] sm:items-start">
        <div className="font-medium text-slate-600 dark:text-slate-300">{$ui("Attachment")}</div>
        <div>
          {urls.length > 0 ? (
            <div className="space-y-2">
              {urls.map((url, idx) => {
                const fileName = getFilenameFromUrl(url);
                const meta = getFileIcon(fileName);

                return (
                  <div
                    key={`${url}-${idx}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/60 dark:hover:bg-slate-800"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border text-sm ${meta.color}`}>
                        <i className={meta.icon} />
                      </div>
                      <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                        {fileName}
                      </span>
                    </div>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-bold text-sky-600 shadow-2xs transition-colors hover:bg-sky-50 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-sky-950/40"
                    >
                      <i className="ri-external-link-line" />
                      <span>{$ui("View")}</span>
                    </a>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-slate-400 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-500">
              <i className="ri-file-line mb-1 block text-xl" />
              <span>{$ui("No attachments attached to this request")}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
});
