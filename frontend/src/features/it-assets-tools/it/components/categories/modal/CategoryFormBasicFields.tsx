import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo } from 'react';
import { type AssetCategoryType, type AssetCategoryFormData } from '../types';
import { ASSET_STATUS_COLORS, ASSET_STATUS_HEX } from '../../../assetStatuses';

interface CategoryFormBasicFieldsProps {
    formData: AssetCategoryFormData;
    categoryTypes: AssetCategoryType[];
    existingType?: string;
    loading: boolean;
    onChange: (updater: (p: AssetCategoryFormData) => AssetCategoryFormData) => void;
}

export const CategoryFormBasicFields = memo(function CategoryFormBasicFields({
    formData,
    categoryTypes,
    existingType,
    loading,
    onChange,
}: CategoryFormBasicFieldsProps) {
    const $ui = useAppUiText();
    const activeTypes = categoryTypes.filter((type) => type.status === 'Active');
    return (
        <>
            {/* 1. Name Field */}
            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
                <label htmlFor="asset-category-name" className="text-xs font-medium text-foreground sm:text-right pr-1">
                    {$ui('Name')}
                    <span aria-hidden="true" className="text-red-500">
                        *
                    </span>
                </label>
                <div>
                    <input
                        id="asset-category-name"
                        type="text"
                        required
                        placeholder={$ui('Category Name')}
                        value={formData.name}
                        onChange={(e) => onChange((p) => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-lg border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors"
                    />
                </div>
            </div>

            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
                <label htmlFor="asset-category-color" className="text-xs font-medium text-foreground sm:text-right pr-1">
                    {$ui('Color')}
                </label>
                <div className="space-y-3">
                    <div role="group" aria-label={$ui('Color Preset')} className="flex flex-wrap gap-2">
                        {Object.entries(ASSET_STATUS_COLORS).map(([color, styles]) => {
                            const hex = ASSET_STATUS_HEX[color as keyof typeof ASSET_STATUS_HEX];
                            const selected = (formData.color || '#2563eb').toLowerCase() === hex;
                            return <button key={color} type="button" aria-pressed={selected}
                                onClick={() => onChange(previous => ({ ...previous, color: hex }))}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${styles.bg} ${styles.text} ${styles.border} ${selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}>
                                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: hex }} />
                                {$ui(color.charAt(0).toUpperCase() + color.slice(1))}
                            </button>;
                        })}
                    </div>
                    <div className="flex items-center gap-3">
                        <input id="asset-category-color" type="color" value={formData.color || '#2563eb'}
                            onChange={event => onChange(previous => ({ ...previous, color: event.target.value }))}
                            className="h-9 w-12 cursor-pointer rounded-lg border border-input bg-white p-1" />
                        <span className="text-xs font-mono text-muted-foreground">{formData.color || '#2563eb'}</span>
                    </div>
                </div>
            </div>

            {/* 2. Saved Category Type */}
            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-start gap-4">
                <label
                    htmlFor="asset-category-type"
                    className="text-xs font-medium text-foreground sm:text-right pr-1 pt-1.5"
                >
                    {$ui('Type')}
                    <span aria-hidden="true" className="text-red-500">
                        *
                    </span>
                </label>
                <div className="w-full space-y-2">
                    <AssetSelect
                        id="asset-category-type"
                        required
                        disabled={loading}
                        value={formData.type}
                        onChange={(e) => onChange((p) => ({ ...p, type: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-lg border border-input text-xs text-foreground bg-white focus:outline-none focus:border-primary cursor-pointer transition-colors"
                    >
                        <option value="">{$ui('Select')}</option>
                        {existingType && !activeTypes.some((type) => type.name === existingType) && (
                            <option value={existingType} disabled>
                                {existingType}
                            </option>
                        )}
                        {activeTypes.map((type) => (
                            <option key={type.id} value={type.name}>
                                {type.name}
                            </option>
                        ))}
                    </AssetSelect>
                    {!loading && activeTypes.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                            {$ui('No active category types. Add one under Category → Setting.')}
                        </p>
                    )}
                </div>
            </div>

            {/* 3. Tag Field */}
            <div className="asset-form-row grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-4">
                <label htmlFor="asset-category-tag" className="text-xs font-medium text-foreground sm:text-right pr-1">
                    {$ui('Tag')}
                </label>
                <div>
                    <input
                        id="asset-category-tag"
                        type="text"
                        placeholder={$ui('Tag')}
                        value={formData.tag}
                        onChange={(e) => onChange((p) => ({ ...p, tag: e.target.value }))}
                        className="w-full px-3 py-1.5 rounded-lg border border-input text-xs text-foreground placeholder-gray-400 focus:outline-none focus:border-primary bg-white transition-colors font-mono"
                    />
                </div>
            </div>
        </>
    );
});
