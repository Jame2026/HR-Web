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

export const AssetPhotoSubsection: React.FC<AssetPhotoSubsectionProps> = ({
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
    documents: { name: string; url: string }[];
    uploading: boolean;
    onSelect: (files: File[]) => void;
    onRemove: (url: string) => void;
}

export const AssetDocumentSubsection: React.FC<AssetDocumentSubsectionProps> = ({
    documents,
    uploading,
    onSelect,
    onRemove,
}) => {
    const $ui = useAppUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const id = useId();

    return (
        <section className="asset-photo-section space-y-3" aria-labelledby={id} aria-busy={uploading}>
            <div className="asset-photo-heading">
                <h3 id={id}>{$ui("Document / Attachment")}</h3>
                <span>{$ui("Optional")}</span>
            </div>
            <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
                multiple
                disabled={uploading}
                className="hidden"
                aria-label={$ui("Document / Attachment")}
                onChange={(event) => {
                    const files = Array.from(event.currentTarget.files ?? []);
                    event.currentTarget.value = "";
                    if (files.length) onSelect(files);
                }}
            />
            {documents.length > 0 && (
                <ul className="space-y-2">
                    {documents.map(({ url, name }) => (
                        <li key={url} className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                            <i className="ri-file-text-line shrink-0 text-primary" aria-hidden="true" />
                            <AssetAttachmentLink href={url} className="min-w-0 flex-1 break-words text-sm text-primary hover:underline">
                                {name || $ui("Asset Document")}
                            </AssetAttachmentLink>
                            <button type="button" disabled={uploading} onClick={() => onRemove(url)}
                                aria-label={`${$ui("Remove")} ${name}`}
                                className="shrink-0 rounded border border-input px-2 py-1 text-xs text-destructive hover:bg-accent disabled:opacity-50">
                                {$ui("Remove")}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()}
                className="asset-photo-picker">
                <span className="asset-photo-picker-icon" aria-hidden="true">
                    <i className={uploading ? "ri-loader-4-line animate-spin" : "ri-file-add-line"} />
                </span>
                <span className="asset-photo-picker-copy">
                    <strong>{$ui("Add documents")}</strong>
                    <span>{$ui("Choose PDF, Word, Excel, or CSV files.")}</span>
                </span>
                <span className="asset-photo-browse">
                    {$ui("Browse")} <i className="ri-add-line" aria-hidden="true" />
                </span>
            </button>
            {uploading && <p role="status" className="text-xs text-primary">{$ui("Uploading documents...")}</p>}
        </section>
    );
};
