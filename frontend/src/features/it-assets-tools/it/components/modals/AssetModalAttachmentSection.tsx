import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { useStorageImage } from "@/hooks/useStorageImage";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useId, useRef, useState } from "react";

// --- Photo sub-section ---

interface AssetPhotoSubsectionProps {
    photoUrl?: string | null;
    photoName?: string | null;
    uploading: boolean;
    onSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemove: () => void;
}

const AssetPhotoSubsection: React.FC<AssetPhotoSubsectionProps> = ({
    photoUrl,
    photoName,
    uploading,
    onSelect,
    onRemove,
}) => {
    const $ui = useAppUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const id = useId();
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const previewUrl = useStorageImage(photoUrl ?? null);

    return (
        <section className="asset-photo-section" aria-labelledby={id} aria-busy={uploading}>
            <div className="asset-photo-heading">
                <h3 id={id}>{$ui("Asset Photo")}</h3>
                <span>{$ui("Optional")}</span>
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                disabled={uploading}
                className="hidden"
                aria-label={$ui("Asset Photo")}
                onClick={(event) => { event.currentTarget.value = ""; }}
                onChange={onSelect}
            />
            {photoUrl ? (
                <div className="asset-photo-uploaded">
                    <AssetAttachmentLink
                        href={photoUrl}
                        className="asset-photo-preview"
                        aria-label={$ui("View photo")}
                    >
                        {previewUrl && failedUrl !== previewUrl ? (
                            <img src={previewUrl} alt={$ui("Asset Photo")} onError={() => setFailedUrl(previewUrl)} />
                        ) : (
                            <i className="ri-image-line" aria-hidden="true" />
                        )}
                    </AssetAttachmentLink>
                    <div className="asset-photo-info">
                        <p title={photoName || undefined}>{photoName || $ui("Asset Photo")}</p>
                        <AssetAttachmentLink href={photoUrl}>
                            {$ui("View photo")} <i className="ri-external-link-line" aria-hidden="true" />
                        </AssetAttachmentLink>
                        <div className="asset-photo-actions">
                            <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                <i className="ri-refresh-line" aria-hidden="true" />
                                {$ui("Replace")}
                            </button>
                            <button type="button" disabled={uploading} onClick={onRemove} className="text-destructive">
                                <i className="ri-delete-bin-line" aria-hidden="true" />
                                {$ui("Remove")}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="asset-photo-picker"
                >
                    <span className="asset-photo-picker-icon" aria-hidden="true">
                        <i className={uploading ? "ri-loader-4-line animate-spin" : "ri-image-add-line"} />
                    </span>
                    <span className="asset-photo-picker-copy">
                        <strong>{$ui("Add an asset photo")}</strong>
                        <span>{$ui("Choose an image file (JPG, PNG, WEBP).")}</span>
                    </span>
                    <span className="asset-photo-browse">
                        {$ui("Browse")} <i className="ri-add-line" aria-hidden="true" />
                    </span>
                </button>
            )}
            {uploading && (
                <p role="status" className="mt-2 text-xs text-primary">
                    <i className="ri-loader-4-line mr-1 inline-block animate-spin" aria-hidden="true" />
                    {$ui("Uploading photo...")}
                </p>
            )}
        </section>
    );
};

// --- Document sub-section ---

interface AssetDocumentSubsectionProps {
    documentUrl?: string | null;
    documentName?: string | null;
    uploading: boolean;
    onSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemove: () => void;
}

const AssetDocumentSubsection: React.FC<AssetDocumentSubsectionProps> = ({
    documentUrl,
    documentName,
    uploading,
    onSelect,
    onRemove,
}) => {
    const $ui = useAppUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const id = useId();
    const isPdf = /\.pdf(?:[?#]|$)/i.test(documentUrl || "") || /\.pdf$/i.test(documentName || "");

    return (
        <section className="asset-photo-section" aria-labelledby={id} aria-busy={uploading}>
            <div className="asset-photo-heading">
                <h3 id={id}>{$ui("Document / Attachment")}</h3>
                <span>{$ui("Optional")}</span>
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
                disabled={uploading}
                className="hidden"
                aria-label={$ui("Document / Attachment")}
                onClick={(event) => { event.currentTarget.value = ""; }}
                onChange={onSelect}
            />
            {documentUrl ? (
                <div className="asset-photo-uploaded">
                    <AssetAttachmentLink
                        href={documentUrl}
                        className="asset-photo-preview"
                        aria-label={$ui("View document")}
                    >
                        <i className={isPdf ? "ri-file-pdf-2-line" : "ri-file-text-line"} aria-hidden="true" />
                    </AssetAttachmentLink>
                    <div className="asset-photo-info">
                        <p title={documentName || undefined}>{documentName || $ui("Asset Document")}</p>
                        <AssetAttachmentLink href={documentUrl}>
                            {$ui("View document")} <i className="ri-external-link-line" aria-hidden="true" />
                        </AssetAttachmentLink>
                        <div className="asset-photo-actions">
                            <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
                                <i className="ri-refresh-line" aria-hidden="true" />
                                {$ui("Replace")}
                            </button>
                            <button type="button" disabled={uploading} onClick={onRemove} className="text-destructive">
                                <i className="ri-delete-bin-line" aria-hidden="true" />
                                {$ui("Remove")}
                            </button>
                        </div>
                    </div>
                </div>
            ) : (
                <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="asset-photo-picker"
                >
                    <span className="asset-photo-picker-icon" aria-hidden="true">
                        <i className={uploading ? "ri-loader-4-line animate-spin" : "ri-file-add-line"} />
                    </span>
                    <span className="asset-photo-picker-copy">
                        <strong>{$ui("Add a document")}</strong>
                        <span>{$ui("Choose a PDF, Word, Excel, or CSV file.")}</span>
                    </span>
                    <span className="asset-photo-browse">
                        {$ui("Browse")} <i className="ri-add-line" aria-hidden="true" />
                    </span>
                </button>
            )}
            {uploading && (
                <p role="status" className="mt-2 text-xs text-primary">
                    <i className="ri-loader-4-line mr-1 inline-block animate-spin" aria-hidden="true" />
                    {$ui("Uploading document...")}
                </p>
            )}
        </section>
    );
};

// --- Combined wrapper (kept for backward-compat; now renders both sub-sections) ---

interface AssetModalAttachmentSectionProps {
    photoUrl?: string | null;
    photoName?: string | null;
    documentUrl?: string | null;
    documentName?: string | null;
    uploadingPhoto: boolean;
    uploadingDocument?: boolean;
    onPhotoSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemovePhoto: () => void;
    onDocumentSelect?: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onRemoveDocument?: () => void;
}

export const AssetModalAttachmentSection: React.FC<AssetModalAttachmentSectionProps> = ({
    photoUrl,
    photoName,
    documentUrl,
    documentName,
    uploadingPhoto,
    uploadingDocument,
    onPhotoSelect,
    onRemovePhoto,
    onDocumentSelect,
    onRemoveDocument,
}) => (
    <>
        <AssetPhotoSubsection
            photoUrl={photoUrl}
            photoName={photoName}
            uploading={uploadingPhoto}
            onSelect={onPhotoSelect}
            onRemove={onRemovePhoto}
        />
        {onDocumentSelect && onRemoveDocument && (
            <AssetDocumentSubsection
                documentUrl={documentUrl}
                documentName={documentName}
                uploading={!!uploadingDocument}
                onSelect={onDocumentSelect}
                onRemove={onRemoveDocument}
            />
        )}
    </>
);
