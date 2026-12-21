import { memo, type MouseEvent } from "react";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { resolveStorageImage } from "@/hooks/useStorageImage";
import {
  attachmentKind,
  attachmentName,
  formatAttachmentSize,
  isOpenableUrl,
  isPreviewableKind,
  openAttachment,
  setAttachmentUrlResolver,
  type AttachmentKind,
} from "@/shared/lib/attachmentFile";

setAttachmentUrlResolver(resolveStorageImage);

export interface AttachmentRowProps {
  name?: string | null;
  url?: string | null;

  size?: number | string | null;
  sizeLabel?: string | null;
  type?: string | null;
  onView?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  /** Opt-in: clicking anywhere on the card opens the file. */
  clickable?: boolean;
}

const KIND_STYLES: Record<AttachmentKind, { icon: string; tone: string; label: string }> = {
  image: {
    icon: "ri-image-line",
    tone: "bg-emerald-50 text-emerald-600 border-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-900/50",
    label: "IMG",
  },
  video: {
    icon: "ri-video-line",
    tone: "bg-violet-50 text-violet-600 border-violet-100 dark:bg-violet-950/60 dark:text-violet-400 dark:border-violet-900/50",
    label: "VID",
  },
  audio: {
    icon: "ri-music-2-line",
    tone: "bg-fuchsia-50 text-fuchsia-600 border-fuchsia-100 dark:bg-fuchsia-950/60 dark:text-fuchsia-400 dark:border-fuchsia-900/50",
    label: "AUD",
  },
  pdf: {
    icon: "ri-file-pdf-2-line",
    tone: "bg-rose-50 text-rose-600 border-rose-100 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-900/50",
    label: "PDF",
  },
  word: {
    icon: "ri-file-word-line",
    tone: "bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-900/50",
    label: "DOC",
  },
  excel: {
    icon: "ri-file-excel-line",
    tone: "bg-teal-50 text-teal-600 border-teal-100 dark:bg-teal-950/60 dark:text-teal-400 dark:border-teal-900/50",
    label: "XLS",
  },
  powerpoint: {
    icon: "ri-file-ppt-line",
    tone: "bg-orange-50 text-orange-600 border-orange-100 dark:bg-orange-950/60 dark:text-orange-400 dark:border-orange-900/50",
    label: "PPT",
  },
  archive: {
    icon: "ri-file-zip-line",
    tone: "bg-amber-50 text-amber-600 border-amber-100 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-900/50",
    label: "ZIP",
  },
  text: {
    icon: "ri-file-text-line",
    tone: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700",
    label: "TXT",
  },
  file: {
    icon: "ri-attachment-line",
    tone: "bg-sky-50 text-sky-600 border-sky-100 dark:bg-sky-950/60 dark:text-sky-400 dark:border-sky-900/50",
    label: "FILE",
  },
};

function AttachmentIcon({ kind, fileName, viewLabel, onClick }: Readonly<{
  kind: AttachmentKind;
  fileName: string;
  viewLabel: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
}>) {
  const style = KIND_STYLES[kind];
  const iconClass = `flex size-8 shrink-0 items-center justify-center rounded border ${style.tone}`;
  const icon = <i aria-hidden="true" className={`${style.icon} text-sm`} />;
  if (!onClick) return <span className={iconClass}>{icon}</span>;

  return (
    <button
      type="button"
      onClick={onClick}
      title={viewLabel}
      aria-label={`${viewLabel} ${style.label}: ${fileName}`}
      className={`${iconClass} cursor-pointer hover:border-current`}
    >
      {icon}
    </button>
  );
}

export const AttachmentRow = memo(function AttachmentRow({
  name,
  url,
  size,
  sizeLabel,
  type,
  onView,
  onRemove,
  removeLabel,
  clickable = false,
}: Readonly<AttachmentRowProps>) {
  const $ui = useAppUiText();
  const fileName = attachmentName(url, name);
  const kind = attachmentKind(fileName, type, url);
  const style = KIND_STYLES[kind];
  const sizeText =
    (sizeLabel || "").trim() ||
    (typeof size === "string" ? size.trim() : formatAttachmentSize(size));

  const viewLabel = isPreviewableKind(kind) ? $ui("View") : $ui("Download");
  const canOpen = isOpenableUrl(url);
  const view = onView ?? (canOpen ? () => openAttachment(url) : undefined);

  const cardOpens = clickable && !!view;

  function handleView(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    view?.();
  }

  return (
    <div
      onClick={cardOpens ? view : undefined}
      className={`flex items-center gap-2.5 rounded-lg border border-border bg-muted px-2.5 py-2 text-xs transition-colors hover:border-input dark:hover:border-slate-600 ${cardOpens ? "cursor-pointer hover:bg-accent" : ""}`}
    >
      <AttachmentIcon kind={kind} fileName={fileName} viewLabel={viewLabel} onClick={view && handleView} />

      <div className="min-w-0 flex-1">
        {view ? (
          <button
            type="button"
            onClick={handleView}
            title={fileName}
            className="block w-full cursor-pointer truncate text-left font-medium text-foreground hover:text-primary hover:underline"
          >
            {fileName}
          </button>
        ) : (
          <p title={fileName} className="w-full truncate font-medium text-foreground">
            {fileName}
          </p>
        )}
        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span className={style.tone.split(" ").find((c) => c.startsWith("text-"))}>{style.label}</span>
          {sizeText ? <span className="font-medium normal-case tracking-normal">{sizeText}</span> : null}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {view ? (
          <button
            type="button"
            onClick={handleView}
            title={viewLabel}
            aria-label={`${viewLabel}: ${fileName}`}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-sky-300 bg-white px-2 py-1 text-[11px] font-bold text-sky-600 transition-colors hover:bg-sky-50 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-400 dark:hover:bg-sky-950/40"
          >
            <i className={kind === "archive" || !isPreviewableKind(kind) ? "ri-download-2-line" : "ri-external-link-line"} />
            <span className="hidden sm:inline">{viewLabel}</span>
          </button>
        ) : null}

        {onRemove ? (
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); onRemove(); }}
            title={removeLabel || $ui("Remove file")}
            aria-label={`${removeLabel || $ui("Remove")}: ${fileName}`}
            className="cursor-pointer rounded border border-transparent p-1 text-rose-600 transition-colors hover:border-rose-200 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            <i className="ri-close-line text-sm" />
          </button>
        ) : null}
      </div>
    </div>
  );
});
