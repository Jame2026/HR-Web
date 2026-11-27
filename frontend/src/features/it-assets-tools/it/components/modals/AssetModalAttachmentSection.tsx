import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useRef } from "react";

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

    return (
        <div className="pt-3 border-t border-border">
            <div className="space-y-2.5">
                <h3 className="text-[11px] font-medium text-muted-foreground">{$ui("Attachment")}</h3>

                <div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.pdf"
                        onChange={onPhotoSelect}
                        className="hidden"
                    />

                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingPhoto}
                        className="px-3 py-1.5 rounded-sm border border-input bg-white hover:bg-accent text-foreground text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                        {uploadingPhoto ? (
                            <i className="ri-loader-4-line text-xs animate-spin text-primary" />
                        ) : (
                            <i className="ri-attachment-line text-xs text-muted-foreground" />
                        )}
                        <span>{$ui("Photo")}</span>
                    </button>
                </div>

                {photoUrl && (
                    <div className="p-2.5 rounded-sm bg-muted border border-border flex items-center justify-between gap-3 max-w-sm">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-xs bg-white border border-border overflow-hidden flex items-center justify-center shrink-0">
                                {photoUrl.match(/\.(jpg|jpeg|png|webp)$/i) || !photoUrl.includes(".pdf") ? (
                                    <img
                                        src={photoUrl}
                                        alt={$ui("Asset Attachment")}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <i className="ri-file-pdf-line text-xl text-rose-500" />
                                )}
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-foreground truncate">
                                    {attachmentName || $ui("Asset Photo")}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1">
                            <a
                                href={photoUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 text-muted-foreground hover:text-primary rounded transition-colors"
                                title={$ui("View Full Photo")}
                            >
                                <i className="ri-external-link-line text-xs" />
                            </a>
                            <button
                                type="button"
                                onClick={onRemovePhoto}
                                className="p-1 text-muted-foreground hover:text-rose-600 rounded transition-colors cursor-pointer"
                                title={$ui("Remove Photo")}
                            >
                                <i className="ri-delete-bin-line text-xs" />
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
