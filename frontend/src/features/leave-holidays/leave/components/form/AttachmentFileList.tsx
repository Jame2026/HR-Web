import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";

interface AttachmentFileListProps {
  attachedFiles: File[];
  hasLegacyUrl: boolean;
  legacyUrl?: string;
  hasSingleFile: boolean;
  onRemove: (index?: number) => void;
}

/**
 * A picked File has no URL until it is uploaded, so a blob URL is minted on
 * demand and released afterwards. Creating it at click time (not during render)
 * keeps it correct under StrictMode's double-invoked effects and avoids one
 * allocation per render.
 */
function previewLocalFile(file: File): void {
  const url = URL.createObjectURL(file);
  window.open(url, "_blank", "noopener,noreferrer");
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function AttachmentFileList({
  attachedFiles,
  hasLegacyUrl,
  legacyUrl,
  hasSingleFile,
  onRemove,
}: Readonly<AttachmentFileListProps>) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
      {attachedFiles.map((file, idx) => (
        <AttachmentRow
          key={`${file.name}-${file.size}-${idx}`}
          name={file.name}
          size={file.size}
          type={file.type}
          onView={() => previewLocalFile(file)}
          onRemove={() => onRemove(idx)}
        />
      ))}

      {hasLegacyUrl && !hasSingleFile && (
        <AttachmentRow
          name={legacyUrl?.split("/").pop() || $ui("Pre-attached Document")}
          url={legacyUrl}
          sizeLabel={$ui("Already attached")}
          onRemove={() => onRemove()}
        />
      )}
    </div>
  );
}
