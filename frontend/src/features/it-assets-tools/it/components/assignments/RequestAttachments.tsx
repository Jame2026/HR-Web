import { AssetAttachmentLink } from "../shared/AssetAttachmentLink";
import { useId, useRef } from 'react';
import { useUiText } from '@/hooks/useUiText';

interface Props {
    attachments: Array<{ name: string; url: string }>;
    disabled: boolean;
    uploading: boolean;
    progress: number;
    onUpload: (file: File) => Promise<void>;
    onRemove: (index: number) => void;
}

export function RequestAttachments({ attachments, disabled, uploading, progress, onUpload, onRemove }: Props) {
    const $ui = useUiText();
    const input = useRef<HTMLInputElement>(null);
    const id = useId();
    const full = attachments.length >= 10;
    return (
        <section className="request-attachments" aria-labelledby={`${id}-title`} aria-busy={uploading}>
            <div className="request-attachments-heading">
                <h4 id={`${id}-title`}>{$ui('Quotation / Attachments')}</h4>
                <span className="request-attachments-count">{attachments.length} / 10</span>
            </div>
            <input
                ref={input}
                type="file"
                hidden
                aria-label={$ui('Request attachment')}
                disabled={disabled || full}
                onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (file) void onUpload(file);
                }}
            />
            <button
                type="button"
                className="request-attachments-picker"
                disabled={disabled || full}
                aria-describedby={`${id}-help`}
                onClick={() => input.current?.click()}
            >
                <span className="request-attachments-icon" aria-hidden="true">
                    <i className={uploading ? 'ri-loader-4-line animate-spin' : 'ri-upload-cloud-2-line'} />
                </span>
                <span className="request-attachments-copy">
                    <strong>
                        {$ui(
                            uploading
                                ? 'Uploading attachment...'
                                : full
                                  ? 'Attachment limit reached'
                                  : 'Add a supporting file',
                        )}
                    </strong>
                    <span id={`${id}-help`}>{$ui('Attach quotations, receipts, or photos. Up to 10 files.')}</span>
                </span>
                <span className="request-attachments-browse">
                    {$ui('Browse files')}
                    <i className="ri-add-line" aria-hidden="true" />
                </span>
            </button>
            {uploading && (
                <div className="request-attachments-progress" role="status">
                    <span>{$ui('Uploading attachment...')}</span>
                    <progress aria-label={$ui('Attachment upload progress')} value={progress} max={100} />
                </div>
            )}
            {attachments.length > 0 && (
                <ul className="request-attachments-list">
                    {attachments.map((item, index) => (
                        <li key={`${item.url}-${index}`}>
                            <span className="request-attachments-file-icon" aria-hidden="true">
                                <i className="ri-file-text-line" />
                            </span>
                            <AssetAttachmentLink href={item.url} title={item.name}>
                                {item.name}
                                <i className="ri-external-link-line" aria-hidden="true" />
                            </AssetAttachmentLink>
                            <button
                                type="button"
                                disabled={disabled}
                                aria-label={`${$ui('Remove')}: ${item.name}`}
                                title={$ui('Remove')}
                                onClick={() => onRemove(index)}
                            >
                                <i className="ri-close-line" aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
