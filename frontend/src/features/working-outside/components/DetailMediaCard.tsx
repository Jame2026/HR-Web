import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { MediaItemNormalized } from "../types";
import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { attachmentKind } from "@/shared/lib/attachmentFile";

interface DetailMediaCardProps {
  mediaList: MediaItemNormalized[];
  onOpenLightbox?: (url: string, type: "image" | "video") => void;
}

export function DetailMediaCard({ mediaList, onOpenLightbox }: DetailMediaCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border">
        <i className="ri-attachment-line text-primary dark:text-blue-400 text-xs" />
        <h3 className="text-xs font-bold text-foreground">{$ui("Attachments")}</h3>
      </div>

      <div className="p-3">
        {mediaList.length > 0 ? (
          <div className="space-y-1.5">
            {mediaList.map((item) => {
              // A stored attachment can be a PDF or a document, not only a photo,
              // so every row stays clickable for whatever type was uploaded.
              const kind = attachmentKind(item.name, null, item.url);
              const isLightboxable = kind === "image" || kind === "video";
              return (
                <AttachmentRow
                  key={item.url}
                  name={item.name}
                  url={item.url}
                  type={isLightboxable ? `${kind}/` : null}
                  onView={isLightboxable && onOpenLightbox ? () => onOpenLightbox(item.url, kind) : undefined}
                />
              );
            })}
          </div>
        ) : (
          <div className="py-4 text-center text-muted-foreground">
            <i className="ri-attachment-line text-xl mb-0.5 text-slate-300 dark:text-foreground" />
            <p className="text-[11px] font-medium text-muted-foreground">{$ui("No attachments recorded")}</p>
          </div>
        )}
      </div>
    </div>
  );
}
