import { useBranchScope } from '@/context/BranchContext';
import { useUiText } from '@/hooks/useUiText';
import { AssetSelect } from './AssetSelect';
import { useAssetBuScope } from './assetBuScope';

/**
 * Business Unit (BU) switcher for the asset pages' toolbars. Super admins start on
 * "All Business Units"; picking a BU switches the app-wide selected BU and shows only it.
 * Hidden when only one BU is visible.
 */
export function AssetBusinessUnitSelect({ className = 'w-full sm:w-56', onChange, labelClassName }: {
    className?: string;
    /** Shows a visible "Business Unit (BU)" label above the dropdown, styled with this class. */
    labelClassName?: string;
    /** Called before the BU switches, e.g. to clear a selection. */
    onChange?: (branchId: string) => void;
}) {
    const $ui = useUiText();
    const { visibleBranches, setSelectedBranchId, targetBranch, isSuperAdmin, userBranchId } = useBranchScope();
    const buScope = useAssetBuScope();
    const canViewAll = !!buScope?.canViewAll;
    if (visibleBranches.length < 2 && !canViewAll) return null;
    const value = canViewAll && buScope?.allBranches ? 'all' : targetBranch || (isSuperAdmin ? userBranchId : null) || '';
    const select = (
        <AssetSelect
            id={labelClassName ? 'asset-bu-select' : undefined}
            aria-label={$ui('Business Unit (BU)')}
            value={value}
            onChange={(event) => {
                const next = event.target.value;
                if (!next) return;
                onChange?.(next);
                if (next === 'all') {
                    buScope?.setAllBranches(true);
                    return;
                }
                buScope?.setAllBranches(false);
                setSelectedBranchId(next);
            }}
            className={`${className} [&_.asset-select-trigger]:!rounded-lg`}
        >
            {canViewAll
                ? <option value="all">{$ui('All Business Units (BU)')}</option>
                : <option value="" disabled>{$ui('Select Business Unit (BU)')}</option>}
            {visibleBranches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name}</option>
            ))}
        </AssetSelect>
    );
    if (!labelClassName) return select;
    return (
        <div>
            <label htmlFor="asset-bu-select" className={labelClassName}>{$ui('Business Unit (BU)')}</label>
            {select}
        </div>
    );
}
