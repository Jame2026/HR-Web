import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import type { Dispatch, SetStateAction } from 'react';
import { useUiText } from '@/hooks/useUiText';
import type { AssetFormState, ITAsset, Employee } from '../../types';
import { AssetModalAttachmentSection } from './AssetModalAttachmentSection';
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
    return (
        <details className="asset-inventory-additional">
            <summary>{$ui('Additional Information')}</summary>
            <div className="asset-inventory-extra-fields">
                <div className="asset-form-row">
                    <label htmlFor="asset-purchase-date">{$ui('Purchase Date')}</label>
                    <input
                        id="asset-purchase-date"
                        type="date"
                        value={assetForm.purchase_date}
                        disabled={mode === 'repair'}
                        onChange={(event) =>
                            setAssetForm((previous) => ({ ...previous, purchase_date: event.target.value }))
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
                        className="w-full px-3 py-1.5 rounded border border-input text-xs bg-white"
                    >
                        <option value="">{$ui('Unassigned')}</option>
                        {employees.map((employee) => (
                            <option key={employee.id} value={employee.id}>
                                {employee.last_name} {employee.first_name}
                            </option>
                        ))}
                        {editingAsset?.employee_id &&
                            !employees.some((employee) => employee.id === editingAsset.employee_id) && (
                                <option value={editingAsset.employee_id}>
                                    {editingAsset.employees
                                        ? `${editingAsset.employees.last_name} ${editingAsset.employees.first_name}`
                                        : $ui('Assigned User')}
                                </option>
                            )}
                    </AssetSelect>
                </div>
                <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
                    <label htmlFor="asset-status" className="text-xs font-medium sm:text-right pr-1">
                        {$ui('Status')}
                    </label>
                    <AssetSelect
                        id="asset-status"
                        aria-label={$ui('Status')}
                        value={assetForm.status}
                        disabled={mode !== 'inventory' || !!assetForm.employee_id}
                        onChange={(event) => setAssetForm((previous) => ({ ...previous, status: event.target.value }))}
                        className="w-full px-3 py-1.5 rounded border border-input text-xs bg-white"
                    >
                        {!!assetForm.employee_id && <option value="active">{$ui('Assigned')}</option>}
                        <option value="inventory">{$ui('In Stock / Ready')}</option>
                        <option value="maintenance">{$ui('Under Repair')}</option>
                        <option value="retired">{$ui('Retired / Decommissioned')}</option>
                    </AssetSelect>
                </div>

                <AssetModalAttachmentSection
                    photoUrl={assetForm.photo_url}
                    attachmentName={assetForm.attachments?.[0]?.name}
                    uploadingPhoto={uploadingPhoto}
                    onPhotoSelect={handlePhotoSelect}
                    onRemovePhoto={handleRemovePhoto}
                />
            </div>
        </details>
    );
}
