import { useId, useRef, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { uploadFileToS3 } from '@/lib/s3-storage';
import type { AssetRecordAttachment } from '../../types';
import { AssignmentFieldRow } from './assignmentFormLayout';
import { AttachmentRow } from '@/shared/components/ui/AttachmentRow';

const MAX_ATTACHMENTS = 10;
const ACCEPTED_FILES = 'image/*,.jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv';

function fileAccepted(file: File): boolean {
    const lower = file.name.toLowerCase();
    return ACCEPTED_FILES.split(',').some((rule) =>
        rule.endsWith('/*') ? file.type.startsWith(rule.slice(0, -1)) : lower.endsWith(rule),
    );
}

interface UploadFieldProps {
    attachments: AssetRecordAttachment[];
    onChange: (next: AssetRecordAttachment[]) => void;
    disabled?: boolean;
    onUploadingChange?: (uploading: boolean) => void;
    /** The asset the files belong to; null files them under assets/pending. */
    assetId?: string | null;
}

/** Drag-and-drop attachment uploader aligned with AssignmentFieldRow controls. */
export function AssignmentAttachmentsField({
    attachments,
    onChange,
    disabled = false,
    onUploadingChange,
    assetId = null,
}: UploadFieldProps) {
    const $ui = useUiText();
    const inputRef = useRef<HTMLInputElement>(null);
    const pending = useRef(false);
    const id = useId();
    const [uploading, setUploading] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [error, setError] = useState('');
    const full = attachments.length >= MAX_ATTACHMENTS;
    const blocked = disabled || uploading || full;

    const uploadFiles = async (list: FileList | null) => {
        if (pending.current || disabled) return;
        const files = Array.from(list ?? []);
        if (!files.length) return;
        const unsupported = files.filter((file) => !fileAccepted(file));
        if (unsupported.length) {
            setError(`${$ui('Unsupported file type')}: ${unsupported.map((file) => file.name).join(', ')}`);
            return;
        }
        if (attachments.length + files.length > MAX_ATTACHMENTS) {
            setError($ui('Maximum 10 attachments allowed.'));
            return;
        }
        pending.current = true;
        setUploading(true);
        onUploadingChange?.(true);
        setError('');
        const uploaded: AssetRecordAttachment[] = [];
        const failed: string[] = [];
        try {
            for (const file of files) {
                try {
                    const saved = await uploadFileToS3(file, { purpose: 'asset-assignment', ownerId: assetId });
                    uploaded.push({ name: saved.name, url: saved.url });
                } catch {
                    failed.push(file.name);
                }
            }
            if (uploaded.length) onChange([...attachments, ...uploaded]);
            if (failed.length) setError(`${$ui('Upload Failed')}: ${failed.join(', ')}`);
        } finally {
            pending.current = false;
            setUploading(false);
            onUploadingChange?.(false);
        }
    };

    return (
        <AssignmentFieldRow label="Attachment" htmlFor={`${id}-input`} alignTop>
            <div className="max-w-md space-y-2.5" aria-busy={uploading}>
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
                    className={`rounded border border-dashed bg-white p-3 text-center transition-colors dark:bg-background ${
                        dragOver ? 'border-primary bg-primary/5' : 'border-slate-200 hover:border-slate-400 dark:border-border'
                    } ${disabled || full ? 'opacity-60' : ''}`}
                >
                    <input
                        id={`${id}-input`}
                        ref={inputRef}
                        type="file"
                        multiple
                        accept={ACCEPTED_FILES}
                        disabled={blocked}
                        className="hidden"
                        onChange={(event) => {
                            const files = event.currentTarget.files;
                            void uploadFiles(files).finally(() => {
                                if (inputRef.current) inputRef.current.value = '';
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
                                    onClick={() => inputRef.current?.click()}
                                    className="ml-0.5 cursor-pointer font-medium text-primary hover:underline disabled:cursor-not-allowed"
                                >
                                    {$ui('Browse')}
                                </button>
                            </>
                        )}
                        <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {attachments.length} / {MAX_ATTACHMENTS}
                        </span>
                    </div>
                </div>
                {error && (
                    <p role="alert" className="text-xs text-destructive">
                        {error}
                    </p>
                )}
                {attachments.length > 0 && (
                    <ul className="space-y-1.5">
                        {attachments.map((file, index) => (
                            <li key={`${file.url}-${index}`}>
                                <AttachmentRow
                                    name={file.name}
                                    url={file.url}
                                    removeLabel={$ui('Remove')}
                                    onRemove={
                                        disabled || uploading
                                            ? undefined
                                            : () => onChange(attachments.filter((_, itemIndex) => itemIndex !== index))
                                    }
                                />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </AssignmentFieldRow>
    );
}

/** Read-only pill list for assignment/return record attachments. */
export function AssignmentAttachmentList({ attachments }: { attachments?: AssetRecordAttachment[] }) {
    if (!attachments?.length) return <span>—</span>;
    return (
        <ul className="space-y-1.5">
            {attachments.map((file, index) => (
                <li key={`${file.url}-${index}`}>
                    <AttachmentRow name={file.name} url={file.url} />
                </li>
            ))}
        </ul>
    );
}
