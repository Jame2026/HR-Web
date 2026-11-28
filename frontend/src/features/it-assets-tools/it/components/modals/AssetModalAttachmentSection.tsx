import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, useRef, useState } from "react";

interface AssetModalAttachmentSectionProps {
    photoUrl?: string | null;
    attachmentName?: string | null;
    uploadingPhoto: boolean;
    onPhotoSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemovePhoto: () => void;
}

export const AssetModalAttachmentSection: React.FC<AssetModalAttachmentSectionProps> = ({
    photoUrl,
    attachmentName,
    uploadingPhoto,
    onPhotoSelect,
    onRemovePhoto,
}) => {
    const $ui = useAppUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const id = useId();
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const isPdf = /\.pdf(?:[?#]|$)/i.test(photoUrl || "") || /\.pdf$/i.test(attachmentName || "");
    const previewUrl = useStorageImage(isPdf ? null : photoUrl);
    return (
        <section className="asset-photo-section" aria-labelledby={id} aria-busy={uploadingPhoto}>
            <div className="asset-photo-heading">
                <h3 id={id}>{$ui("Photo / Attachment")}</h3>
                <span>{$ui("Optional")}</span>
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                disabled={uploadingPhoto}
                className="hidden"
                aria-label={$ui("Photo / Attachment")}
                onClick={(event) => {
                    event.currentTarget.value = "";
                }}
                onChange={onPhotoSelect}
            />
            {photoUrl ? (
                <div className="asset-photo-uploaded">
                    <AssetAttachmentLink
                        href={photoUrl}
                        className="asset-photo-preview"
                        aria-label={$ui("View attachment")}
                    >
                        {previewUrl && failedUrl !== previewUrl ? (
                            <img src={previewUrl} alt={$ui("Asset Photo")} onError={() => setFailedUrl(previewUrl)} />
                        ) : (
                            <i className={isPdf ? "ri-file-pdf-2-line" : "ri-image-line"} aria-hidden="true" />
                        )}
                    </AssetAttachmentLink>
                    <div className="asset-photo-info">
                        <p title={attachmentName || undefined}>{attachmentName || $ui("Asset Attachment")}</p>
                        <AssetAttachmentLink href={photoUrl}>
                            {$ui("View attachment")} <i className="ri-external-link-line" aria-hidden="true" />
                        </AssetAttachmentLink>
                        <div className="asset-photo-actions">
                            <button
                                type="button"
                                disabled={uploadingPhoto}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <i className="ri-refresh-line" aria-hidden="true" />
                                {$ui("Replace")}
                            </button>
                            <button
                                type="button"
                                disabled={uploadingPhoto}
                                onClick={onRemovePhoto}
                                className="text-destructive"
                            >
                                <i className="ri-delete-bin-line" aria-hidden="true" />
                                {$ui("Remove")}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="asset-photo-picker"
                >
                    <span className="asset-photo-picker-icon" aria-hidden="true">
                        <i className={uploadingPhoto ? "ri-loader-4-line animate-spin" : "ri-image-add-line"} />
                    </span>
                    <span className="asset-photo-picker-copy">
                        <strong>{$ui("Add a photo or document")}</strong>
                        <span>{$ui("Choose an image or PDF for this asset.")}</span>
                    </span>
                    <span className="asset-photo-browse">
                        {$ui("Browse files")} <i className="ri-add-line" aria-hidden="true" />
                    </span>
                </button>
            )}
            {uploadingPhoto && (
                <p role="status" className="mt-2 text-xs text-primary">
                    <i className="ri-loader-4-line mr-1 inline-block animate-spin" aria-hidden="true" />
                    {$ui("Uploading attachment...")}
                </p>
            )}
        </section>
    );
};
