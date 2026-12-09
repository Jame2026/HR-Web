import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import type { Dispatch, SetStateAction } from 'react';
import { useUiText } from '@/hooks/useUiText';
import type { AssetFormState, ITAsset, Employee } from '../../types';
import { personName } from '../../itUtils';
import { AssetPhotoSubsection } from './AssetModalAttachmentSection';
export function AssetModalAdditionalFields({
    assetForm,
    setAssetForm,
    employees,
    editingAsset,
    activeBranchId,
    uploadingPhoto,
    handlePhotoSelect,
    handleRemovePhoto,
    mode = 'inventory',
}: {
    assetForm: AssetFormState;
    setAssetForm: Dispatch<SetStateAction<AssetFormState>>;
    employees: Employee[];
    editingAsset: ITAsset | null;
    activeBranchId?: string | null;
    uploadingPhoto: boolean;
    handlePhotoSelect: (event: React.ChangeEvent<HTMLInputElement>) => void;
    handleRemovePhoto: () => void;
    mode?: 'inventory' | 'purchase' | 'repair';
}) {
    const $ui = useUiText();
    const attachment = mode !== 'repair' ? (
        <AssetPhotoSubsection
            photoUrl={assetForm.photo_url}
            photoName={assetForm.attachments?.find((attachment) => attachment.url === assetForm.photo_url)?.name}
            uploading={uploadingPhoto}
            onSelect={handlePhotoSelect}
            onRemove={handleRemovePhoto}
        />
    ) : null;
    if (mode === 'inventory' && !editingAsset) return attachment;

    return (
        <details className="asset-inventory-additional">
            <summary>{$ui('Additional Information')}</summary>
            <div className="asset-inventory-extra-fields">
                <div className="asset-form-row">
                    <label htmlFor="asset-purchase-date">{$ui('Purchase Date')}</label>
                    <DatePickerDMY prefillTodayOnFocus={false}
                        id="asset-purchase-date"
                        value={assetForm.purchase_date}
                        disabled={mode === 'repair'}
                        onChange={(dateValue) =>
                            setAssetForm((previous) => ({ ...previous, purchase_date: dateValue }))
                        }
                    />
                </div>
                <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
                    <label htmlFor="asset-employee" className="text-xs font-medium sm:text-right pr-1">
                        {$ui('Assigned To')}
                    </label>
                    <AssetSelect
                        id="asset-employee"
                        aria-label={$ui('Assigned To')}
                        value={assetForm.employee_id}
                        disabled={
                            mode !== 'inventory' ||
                            !!editingAsset?.employee_id ||
                            (!!assetForm.branch_id && assetForm.branch_id !== activeBranchId) ||
                            (!!editingAsset && editingAsset.status !== 'inventory')
                        }
                        onChange={(event) =>
                            setAssetForm((previous) => ({
                                ...previous,
                                employee_id: event.target.value,
                                status: event.target.value ? 'active' : 'inventory',
                            }))
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-input text-xs bg-white"
                    >
                        <option value="">{$ui('Unassigned')}</option>
                        {employees.map((employee) => (
                            <option key={employee.id} value={employee.id}>
                                {personName(employee)}
                            </option>
                        ))}
                        {editingAsset?.employee_id &&
                            !employees.some((employee) => employee.id === editingAsset.employee_id) && (
                                <option value={editingAsset.employee_id}>
                                    {editingAsset.employees
                                        ? personName(editingAsset.employees)
                                        : $ui('Assigned User')}
                                </option>
                            )}
                    </AssetSelect>
                </div>
                {attachment}
            </div>
        </details>
    );
}
