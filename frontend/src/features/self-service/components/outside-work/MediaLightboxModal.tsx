import { useEffect, useState } from "react";
import { useStorageImage } from "@/hooks/useStorageImage";
import { TopLayerDialog } from "@/shared/components/ui/TopLayerDialog";
import { resolvePreviewUrl } from "@/shared/lib/attachmentFile";

export interface MediaLightboxData {
  url: string;
  type: "image" | "video";
  alt?: string;
}

interface MediaLightboxModalProps {
  lightbox: MediaLightboxData | null;
  onClose: () => void;
}

export function MediaLightboxModal({ lightbox, onClose }: Readonly<MediaLightboxModalProps>) {
  const resolvedUrl = useStorageImage(lightbox?.url);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const src = resolvePreviewUrl(lightbox?.url, resolvedUrl);
  const hasError = Boolean(src && failedSrc === src);

  useEffect(() => {
    setFailedSrc(null);
  }, [lightbox?.url, resolvedUrl]);

  const renderMediaContent = () => {
    if (!src) {
      return (
        <div className="flex h-28 w-28 items-center justify-center rounded-xl border border-white/15 bg-slate-900/85 text-white shadow-xl">
          <span className="size-7 animate-spin rounded-full border-2 border-white border-t-transparent" />
        </div>
      );
    }

    if (hasError) {
      return (
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-slate-900/95 px-6 py-5 text-center text-white shadow-2xl">
          <i className="ri-image-line text-3xl text-slate-300" />
          <p className="text-sm font-medium text-slate-100">Unable to load media preview.</p>
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
          >
            <i className="ri-external-link-line" aria-hidden="true" />
            <span>Open in new tab</span>
          </a>
        </div>
      );
    }

    if (lightbox?.type === "video") {
      return (
        <video
          key={src}
          src={src}
          controls
          autoPlay
          onError={() => setFailedSrc(src)}
          className="max-h-[82vh] max-w-[90vw] rounded-lg shadow-2xl"
        >
          <track kind="captions" />
        </video>
      );
    }

    return (
      <img
        key={src}
        src={src}
        alt={lightbox?.alt || "Attachment preview"}
        onLoad={() => setFailedSrc(null)}
        onError={() => setFailedSrc(src)}
        className="max-h-[82vh] max-w-[90vw] rounded-lg object-contain shadow-2xl"
      />
    );
  };

  return (
    <TopLayerDialog
      open={Boolean(lightbox)}
      onClose={onClose}
      ariaLabel={lightbox?.alt || "Media preview"}
      className="max-h-[92vh] max-w-[92vw] overflow-visible"
    >
      {lightbox && (
        <div className="relative flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="relative z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-slate-900/85 text-white shadow-lg transition hover:bg-slate-900 cursor-pointer"
          >
            <i className="ri-close-line text-xl" />
          </button>

          <div className="flex max-h-[82vh] max-w-[90vw] items-center justify-center">
            {renderMediaContent()}
          </div>
        </div>
      )}
    </TopLayerDialog>
  );
}
