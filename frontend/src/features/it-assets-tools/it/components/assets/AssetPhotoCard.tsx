import { useRef, useState } from "react";
import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText } from "@/hooks/useUiText";
import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";

interface AssetPhotoCardProps {
    photoUrl?: string | null;
    fallbackPhotoUrl?: string | null;
    uploading: boolean;
    disabled?: boolean;
    uploadDisabled?: boolean;
    onUpload: (file: File) => void;
    onRemove: () => void;
}

export function AssetPhotoCard({ photoUrl, fallbackPhotoUrl, uploading, disabled, uploadDisabled, onUpload, onRemove }: AssetPhotoCardProps) {
    const $ui = useUiText();
    const inputRef = useRef<HTMLInputElement>(null);
    const [failedPreview, setFailedPreview] = useState<string>();
    const displayedPhoto = photoUrl || fallbackPhotoUrl;
    const previewUrl = useStorageImage(displayedPhoto);
    const preview = previewUrl && previewUrl !== failedPreview ? (
        <img src={previewUrl} alt={$ui("Asset Photo")} onError={() => setFailedPreview(previewUrl)} />
    ) : (
        <i className="ri-image-line" aria-hidden="true" />
    );

    return (
        <section aria-label={$ui("Asset Photo")} aria-busy={uploading}
            className="flex w-full flex-col items-center gap-3.5 rounded-lg border border-border bg-card p-4">
            {displayedPhoto ? (
                <AssetAttachmentLink href={displayedPhoto} className="asset-editor-photo" aria-label={$ui("View photo")}>
                    {preview}
                </AssetAttachmentLink>
            ) : (
                <div className="asset-editor-photo" aria-hidden="true">{preview}</div>
            )}
            <div className="flex flex-wrap justify-center gap-2">
                <button type="button" disabled={uploading || disabled || uploadDisabled} onClick={() => inputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                    <i className="ri-upload-2-line" aria-hidden="true" />
                    {$ui("Upload")}
                </button>
                {photoUrl && (
                    <button type="button" disabled={uploading || disabled} onClick={onRemove}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-1.5 text-xs font-medium text-destructive hover:bg-accent disabled:opacity-50">
                        <i className="ri-delete-bin-line" aria-hidden="true" />
                        {$ui("Remove")}
                    </button>
                )}
            </div>
            <input ref={inputRef} type="file" accept="image/*" disabled={uploading || disabled || uploadDisabled} hidden aria-label={$ui("Asset Photo")} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) onUpload(file);
            }} />
            {uploading && <p className="text-xs text-primary" role="status">{$ui("Uploading photo...")}</p>}
        </section>
    );
}
