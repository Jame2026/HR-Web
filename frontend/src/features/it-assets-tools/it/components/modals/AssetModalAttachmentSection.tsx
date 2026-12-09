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
    accept?: string;
}

export const AssetDocumentSubsection: React.FC<AssetDocumentSubsectionProps> = ({
    documents,
    uploading,
    onSelect,
    onRemove,
    accept = ".pdf,.doc,.docx,.xls,.xlsx,.csv",
}) => {
    const $ui = useAppUiText();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const id = useId();
    const [isDragOver, setIsDragOver] = useState(false);
    const pick = (list: FileList | null) => {
        const files = Array.from(list ?? []).filter((file) =>
            accept.split(",").some((ext) => ext.endsWith('/*')
                ? file.type.startsWith(ext.slice(0, -1))
                : file.name.toLowerCase().endsWith(ext)),
        );
        if (files.length) onSelect(files);
    };

    // Same layout as the employee form's "Attachment Info" uploader.
    return (
        <section className="space-y-4 border-t border-border pt-4" aria-labelledby={id} aria-busy={uploading}>
            <h3 id={id} className="text-xs font-bold uppercase tracking-wider text-primary">
                {$ui("Attachment Info")}
            </h3>
            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,170px)_1fr]">
                <label htmlFor={`${id}-input`} className="pt-2.5 text-xs font-semibold text-foreground sm:text-right">
                    {$ui("Attachment")}
                </label>
                <div className="w-full min-w-0 space-y-3">
                    <div
                        onDragOver={(event) => {
                            event.preventDefault();
                            if (!uploading) setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(event) => {
                            event.preventDefault();
                            setIsDragOver(false);
                            if (!uploading) pick(event.dataTransfer.files);
                        }}
                        className={`rounded-lg border border-dashed bg-white p-3.5 text-center transition-all ${
                            isDragOver ? "border-primary bg-primary/5" : "border-input hover:border-slate-400"
                        }`}
                    >
                        <input
                            id={`${id}-input`}
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept={accept}
                            disabled={uploading}
                            className="hidden"
                            onChange={(event) => {
                                pick(event.currentTarget.files);
                                event.currentTarget.value = "";
                            }}
                        />
                        <div className="flex items-center justify-center gap-1.5 text-xs text-foreground">
                            <i
                                className={uploading ? "ri-loader-4-line animate-spin text-primary" : "ri-upload-cloud-line text-base text-muted-foreground"}
                                aria-hidden="true"
                            />
                            <span>{$ui(uploading ? "Uploading documents..." : "Drop file here or")}</span>
                            {!uploading && (
                                <button
                                    type="button"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="ml-0.5 cursor-pointer font-medium text-primary hover:underline"
                                >
                                    {$ui("Browse")}
                                </button>
                            )}
                        </div>
                    </div>
                    {documents.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                            {documents.map(({ url, name }) => (
                                <div
                                    key={url}
                                    className="flex items-center justify-between rounded-lg border border-border bg-muted px-3 py-1.5 text-xs"
                                >
                                    <div className="flex min-w-0 items-center gap-2">
                                        <i className="ri-file-text-line text-primary" aria-hidden="true" />
                                        <span className="truncate font-medium text-foreground" title={name}>
                                            {name || $ui("Asset Document")}
                                        </span>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <AssetAttachmentLink
                                            href={url}
                                            aria-label={`${$ui("Open")}: ${name}`}
                                            className="text-muted-foreground hover:text-foreground"
                                        >
                                            <i className="ri-external-link-line" aria-hidden="true" />
                                        </AssetAttachmentLink>
                                        <button
                                            type="button"
                                            disabled={uploading}
                                            onClick={() => onRemove(url)}
                                            aria-label={`${$ui("Remove")}: ${name}`}
                                            className="cursor-pointer text-muted-foreground hover:text-rose-600 disabled:opacity-50"
                                        >
                                            <i className="ri-delete-bin-line" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
};
