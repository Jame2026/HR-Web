import { useStorageImage } from "@/hooks/useStorageImage";
import { isStorageAttachmentUrl } from "@/shared/lib/attachmentFile";

interface MediaLightboxModalProps {
  lightbox: { url: string; type: "image" | "video" } | null;
  onClose: () => void;
}

export function MediaLightboxModal({ lightbox, onClose }: MediaLightboxModalProps) {
  const resolvedUrl = useStorageImage(lightbox?.url);
  if (!lightbox) return null;

  const isStorage = isStorageAttachmentUrl(lightbox.url);
  const src = resolvedUrl || (isStorage ? "" : lightbox.url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition cursor-pointer"
      >
        <i className="ri-close-line text-xl" />
      </button>
      <div className="max-w-full max-h-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {!src ? (
          <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-black/40 text-white">
            <span className="size-7 animate-spin rounded-full border-2 border-white border-t-transparent" />
          </div>
        ) : lightbox.type === "video" ? (
          <video src={src} controls autoPlay className="max-w-full max-h-[85vh] rounded-lg" />
        ) : (
          <img src={src} alt="" className="max-w-full max-h-[85vh] rounded-lg object-contain" />
        )}
      </div>
    </div>
  );
}
