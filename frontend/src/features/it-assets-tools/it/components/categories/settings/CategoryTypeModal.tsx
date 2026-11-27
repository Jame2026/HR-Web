import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { Dialog, DialogContent, DialogTitle } from '@/shared/components/ui/dialog';
import type { AssetCategoryType } from '../types';

interface CategoryTypeModalProps {
    item: AssetCategoryType | null;
    readOnly: boolean;
    saving: boolean;
    onSave: (item: AssetCategoryType) => Promise<boolean>;
    onClose: () => void;
}

export function CategoryTypeModal({ item, readOnly, saving, onSave, onClose }: CategoryTypeModalProps) {
    const $ui = useUiText();
    const [name, setName] = useState(item?.name || '');
    const [remark, setRemark] = useState(item?.remark || '');
    const [status, setStatus] = useState<AssetCategoryType['status']>(item?.status || 'Active');
    const fieldClass =
        'w-full rounded border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:bg-muted';
    return (
        <Dialog
            open
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent data-asset-dialog="" aria-describedby={undefined}>
                <div className="asset-dialog-header">
                    <DialogTitle className="asset-dialog-title">
                        {$ui(readOnly ? 'View Category Type' : item ? 'Edit Category Type' : 'Add Category Type')}
                    </DialogTitle>
                </div>
                <form
                    className="asset-dialog-form"
                    onSubmit={async (event) => {
                        event.preventDefault();
                        if (readOnly || saving || !name.trim()) return;
                        if (
                            await onSave({
                                id: item?.id || crypto.randomUUID(),
                                name: name.trim(),
                                remark: remark.trim(),
                                status,
                            })
                        )
                            onClose();
                    }}
                >
                    <div className="asset-dialog-body space-y-4">
                        <div>
                            <label htmlFor="category-type-name" className="mb-1 block text-xs font-medium">
                                {$ui('Name')}{' '}
                                <span aria-hidden="true" className="text-destructive">
                                    *
                                </span>
                            </label>
                            <input
                                id="category-type-name"
                                required
                                maxLength={100}
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                                readOnly={readOnly}
                                disabled={saving}
                                className={fieldClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="category-type-remark" className="mb-1 block text-xs font-medium">
                                {$ui('Remark')}
                            </label>
                            <textarea
                                id="category-type-remark"
                                rows={3}
                                maxLength={1000}
                                value={remark}
                                onChange={(event) => setRemark(event.target.value)}
                                readOnly={readOnly}
                                disabled={saving}
                                className={fieldClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="category-type-status" className="mb-1 block text-xs font-medium">
                                {$ui('Status')}
                            </label>
                            <AssetSelect
                                id="category-type-status"
                                value={status}
                                onChange={(event) => setStatus(event.target.value as AssetCategoryType['status'])}
                                disabled={readOnly || saving}
                                className={fieldClass}
                            >
                                <option value="Active">{$ui('Active')}</option>
                                <option value="Inactive">{$ui('Inactive')}</option>
                            </AssetSelect>
                        </div>
                    </div>
                    <div className="asset-dialog-footer">
                        {!readOnly && (
                            <button
                                type="submit"
                                disabled={saving || !name.trim()}
                                className="rounded bg-primary px-4 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                            >
                                {$ui(saving ? 'Saving...' : 'Save')}
                            </button>
                        )}
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="rounded border border-input px-4 py-2 text-xs font-medium"
                        >
                            {$ui(readOnly ? 'Close' : 'Cancel')}
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
