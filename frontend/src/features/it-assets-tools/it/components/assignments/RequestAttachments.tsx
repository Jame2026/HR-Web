import { AttachmentRow } from "@/shared/components/ui/AttachmentRow";
import { useId, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';

interface Props {
    attachments: Array<{ name: string; url: string }>;
    disabled: boolean;
    uploading: boolean;
    progress: number;
    onUpload: (file: File) => Promise<void>;
    onRemove: (index: number) => void;
}

const LIMIT = 10;

/** Quotation/attachment uploader, styled like the asset form's "Attachment Info" (employee form reference). */
export function RequestAttachments({ attachments, disabled, uploading, progress, onUpload, onRemove }: Props) {
    const $ui = useUiText();
    const input = useRef<HTMLInputElement>(null);
    const id = useId();
    const [dragOver, setDragOver] = useState(false);
    const full = attachments.length >= LIMIT;
    const blocked = disabled || full || uploading;
    // Files upload one at a time (the parent tracks a single progress bar), within the remaining slots.
    const uploadFiles = async (list: FileList | null) => {
        const files = Array.from(list ?? []).slice(0, LIMIT - attachments.length);
        for (const file of files) await onUpload(file);
    };
    return (
        <section className="space-y-3" aria-labelledby={`${id}-title`} aria-busy={uploading}>
            <div className="flex items-center justify-between gap-2">
                <h3 id={`${id}-title`} className="!mb-0">
                    {$ui('Attachment Info')}
                </h3>
                <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    {attachments.length} / {LIMIT}
                </span>
            </div>
            <div className="asset-inventory-field">
                <label htmlFor={`${id}-input`}>{$ui('Attachment')}</label>
                <div className="min-w-0 space-y-2">
                    <div
                        onDragOver={(event) => {
                            event.preventDefault();
                            if (!blocked) setDragOver(true);
                        }}
                        onDragLeave={() => setDragOver(false)}
                        onDrop={(event) => {
                            event.preventDefault();
                            setDragOver(false);
                            if (!blocked) void uploadFiles(event.dataTransfer.files);
                        }}
                        className={`rounded-lg border border-dashed bg-white p-3.5 text-center transition-all ${
                            dragOver ? 'border-primary bg-primary/5' : 'border-input hover:border-slate-400'
                        } ${disabled || full ? 'opacity-60' : ''}`}
                    >
                        <input
                            id={`${id}-input`}
                            ref={input}
                            type="file"
                            multiple
                            hidden
                            disabled={blocked}
                            aria-describedby={`${id}-help`}
                            onChange={(event) => {
                                const files = event.currentTarget.files;
                                void uploadFiles(files).finally(() => {
                                    if (input.current) input.current.value = '';
                                });
                            }}
                        />
                        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs text-foreground">
                            <i
                                className={uploading ? 'ri-loader-4-line animate-spin text-primary' : 'ri-upload-cloud-line text-base text-muted-foreground'}
                                aria-hidden="true"
                            />
                            {uploading ? (
                                <span>{$ui('Uploading attachment...')}</span>
                            ) : full ? (
                                <span>{$ui('Attachment limit reached')}</span>
                            ) : (
                                <>
                                    <span>{$ui('Drop file here or')}</span>
                                    <button
                                        type="button"
                                        disabled={blocked}
                                        onClick={() => input.current?.click()}
                                        className="ml-0.5 cursor-pointer font-medium text-primary hover:underline disabled:cursor-not-allowed"
                                    >
                                        {$ui('Browse')}
                                    </button>
                                </>
                            )}
                        </div>
                        <p id={`${id}-help`} className="sr-only">
                            {$ui('Attach quotations, receipts, or photos. Up to 10 files.')}
                        </p>
                    </div>
                    {uploading && (
                        <progress
                            aria-label={$ui('Attachment upload progress')}
                            value={progress}
                            max={100}
                            className="h-1 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
                        />
                    )}
                    {attachments.length > 0 && (
                        <ul className="space-y-1.5">
                            {attachments.map((item, index) => (
                                <li key={`${item.url}-${index}`}>
                                    <AttachmentRow
                                        name={item.name}
                                        url={item.url}
                                        onRemove={disabled || uploading ? undefined : () => onRemove(index)}
                                    />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
}
