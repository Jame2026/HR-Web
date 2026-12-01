import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo } from 'react';
import type { AssetCategoryCardConfig } from '../../../constants';
import type { AssetSettingData } from '../types';
import { taggingNumberPattern } from './taggingNumberPattern';

interface AssetSettingEditFormProps {
    formData: AssetSettingData;
    setFormData: React.Dispatch<React.SetStateAction<AssetSettingData>>;
    categories: AssetCategoryCardConfig[];
    onSave: () => void;
    onDiscard: () => void;
}

export const AssetSettingEditForm = memo(function AssetSettingEditForm({
    formData,
    setFormData,
    categories,
    onSave,
    onDiscard,
}: AssetSettingEditFormProps) {
    const $ui = useAppUiText();
    const handleCategoryTagChange = (categoryId: string, tagVal: string) => {
        setFormData((prev) => ({
            ...prev,
            categoryTags: {
                ...prev.categoryTags,
                [categoryId]: tagVal,
            },
        }));
    };

    return (
        <div className="asset-settings-form space-y-4">
            {/* Header Title */}
            <div className="pt-2">
                <h2 className="text-xl font-normal text-foreground tracking-tight">{$ui('Asset Setting')}</h2>
            </div>

            <div className="bg-white rounded-lg border border-border shadow-none p-4 space-y-4">
                {/* Section Blue Title */}
                <h3 className="text-xs font-medium text-primary tracking-normal">{$ui('ASSET SETTING INFO')}</h3>

                {/* Form Fields */}
                <div className="space-y-4 max-w-5xl">
                    {/* Property Of */}
                    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-4">
                        <label className="text-xs font-medium text-foreground sm:text-right">
                            {$ui('Property Of')}
                            <span className="text-rose-500">*</span>
                        </label>
                        <div>
                            <input
                                type="text"
                                required
                                placeholder={$ui('Property Of')}
                                value={formData.propertyOf}
                                onChange={(e) => setFormData((p) => ({ ...p, propertyOf: e.target.value }))}
                                className="w-full max-w-md px-3 py-2 rounded-lg border border-input text-xs text-foreground placeholder-slate-400 focus:outline-none focus-visible:!outline-none focus:border-primary focus:ring-0 bg-white shadow-none"
                            />
                        </div>
                    </div>

                    {/* Tagging Radio */}
                    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] items-center gap-4">
                        <label className="text-xs font-medium text-foreground sm:text-right">{$ui('Tagging')}</label>
                        <div className="flex items-center gap-6 text-xs text-foreground">
                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                <input
                                    type="radio"
                                    name="taggingMode"
                                    value="Manual"
                                    checked={formData.taggingMode === 'Manual'}
                                    onChange={() => setFormData((p) => ({ ...p, taggingMode: 'Manual' }))}
                                    className="w-3.5 h-3.5 text-primary focus:ring-primary"
                                />
                                <span>{$ui('Manual')}</span>
                            </label>

                            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                <input
                                    type="radio"
                                    name="taggingMode"
                                    value="Auto"
                                    checked={formData.taggingMode === 'Auto'}
                                    onChange={() => setFormData((p) => ({ ...p, taggingMode: 'Auto' }))}
                                    className="w-3.5 h-3.5 text-primary focus:ring-primary"
                                />
                                <span>{$ui('Auto')}</span>
                            </label>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-[140px_1fr]">
                        <label className="pt-2 text-xs font-medium text-foreground sm:text-right">
                            {$ui('Tagging Number')}
                        </label>
                        <div className="w-full max-w-md space-y-1.5">
                            <div className="flex items-center overflow-hidden rounded-lg border border-input bg-white focus-within:border-primary">
                                <input
                                    aria-label={$ui('Prefix')}
                                    type="text"
                                    maxLength={40}
                                    placeholder="OPS"
                                    value={formData.prefix}
                                    onChange={(e) => setFormData((p) => ({ ...p, prefix: e.target.value }))}
                                    className="min-w-0 flex-1 bg-white px-3 py-2 text-xs outline-none"
                                />
                                <AssetSelect
                                    aria-label={$ui('Category Code')}
                                    value={formData.tagSegment}
                                    onChange={(e) =>
                                        setFormData((p) => ({
                                            ...p,
                                            tagSegment: e.target.value as AssetSettingData['tagSegment'],
                                        }))
                                    }
                                    className="w-28 shrink-0 text-xs"
                                >
                                    <option value="Tag">{$ui('Tag')}</option>
                                    <option value="None">{$ui('None')}</option>
                                </AssetSelect>
                                <span className="px-2 text-muted-foreground" aria-hidden="true">
                                    -
                                </span>
                                <input
                                    aria-label={$ui('Starting Number')}
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={10}
                                    placeholder="001"
                                    value={formData.sequenceNumber}
                                    onChange={(e) => setFormData((p) => ({ ...p, sequenceNumber: e.target.value }))}
                                    className="w-20 shrink-0 border-l border-border bg-white px-3 py-2 font-mono text-xs outline-none sm:w-28"
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                {$ui('Example :')} {taggingNumberPattern(formData)}
                            </p>
                        </div>
                    </div>

                    {/* Categories Tag Table */}
                    <div className="pt-3">
                        <div className="border border-border rounded-lg overflow-x-auto bg-white">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-muted border-b border-border text-foreground font-medium">
                                    <tr>
                                        <th className="py-2.5 px-3 w-12 text-center">{$ui('No.')}</th>
                                        <th className="py-2.5 px-4">{$ui('Name')}</th>
                                        <th className="py-2.5 px-4 min-w-36">{$ui('Category Code')}</th>
                                        <th className="py-2.5 px-4 min-w-52">{$ui('Generated Tag Preview')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {categories.map((c, idx) => (
                                        <tr key={c.id} className="hover:bg-accent">
                                            <td className="py-2 px-3 text-center text-muted-foreground font-medium">
                                                {idx + 1}
                                            </td>
                                            <td className="py-2 px-4 font-medium text-foreground">{c.name}</td>
                                            <td className="py-2 px-4">
                                                <input
                                                    type="text"
                                                    value={formData.categoryTags[c.id] ?? c.tag ?? ''}
                                                    onChange={(e) => handleCategoryTagChange(c.id, e.target.value)}
                                                    aria-label={`${$ui('Category Code')}: ${c.name}`}
                                                    placeholder="LAP"
                                                    maxLength={100}
                                                    className="w-full px-2.5 py-1 rounded-lg border border-input text-xs text-foreground placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary bg-white font-mono"
                                                />
                                            </td>
                                            <td className="py-2 px-4 font-mono text-sm text-primary">
                                                {(formData.categoryTags[c.id] ?? c.tag ?? '').trim()
                                                    ? taggingNumberPattern(
                                                          formData,
                                                          formData.categoryTags[c.id] ?? c.tag ?? '',
                                                      )
                                                    : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Bottom Footer Actions */}
                <div className="pt-4 border-t border-border flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onSave}
                        className="px-4 py-2 rounded-lg bg-primary hover:bg-primary text-primary-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-none"
                    >
                        <i className="ri-save-line" />
                        <span>{$ui('Save')}</span>
                    </button>

                    <button
                        type="button"
                        onClick={onDiscard}
                        className="px-3.5 py-2 rounded-lg border border-input hover:bg-accent text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        <i className="ri-close-line" />
                        <span>{$ui('Discard')}</span>
                    </button>
                </div>
            </div>
        </div>
    );
});
