import { inventoryRequestForAsset } from '../../inventoryRequests';
import { InventoryRequestStatus } from './InventoryRequestStatus';
import type { AssetWorkflowRequest } from '../assignments/workflowTypes';
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import { memo } from 'react';
import type { ITAsset } from '../../types';
import { AssetCard } from './AssetCard';
import { AssetsTableView } from './AssetsTableView';

interface AssetsTabContentProps {
    assets: ITAsset[];
    registeredAssets: boolean;
    returnDates?: ReadonlyMap<string, string>;
    requests?: AssetWorkflowRequest[];
    pendingPurchases?: AssetWorkflowRequest[];
    onOpenRequest?: (id: string) => void;
    viewMode: 'table' | 'cards';
    canManage: boolean;
    onOpenAssetModal: () => void;
    onViewAsset: (id: string) => void;
    onEditAsset: (asset: ITAsset) => void;
    onRequestRepair?: (asset: ITAsset) => void;
    onDeleteAsset: (asset: ITAsset) => void;
    selectedAssetIds?: string[];
    onToggleSelect?: (id: string) => void;
    onToggleSelectAll?: () => void;
}

export const AssetsTabContent = memo(function AssetsTabContent({
    assets,
    registeredAssets,
    returnDates,
    requests = [],
    pendingPurchases = [],
    onOpenRequest,
    viewMode,
    canManage,
    onOpenAssetModal,
    onViewAsset,
    onEditAsset,
    onRequestRepair,
    onDeleteAsset,
    selectedAssetIds = [],
    onToggleSelect,
    onToggleSelectAll,
}: AssetsTabContentProps) {
    const $ui = useAppUiText();
    return (
        <div>
            {viewMode === 'table' ? (
                <AssetsTableView
                    key={registeredAssets ? 'register' : 'inventory'}
                    assets={assets}
                    registeredAssets={registeredAssets}
                    returnDates={returnDates}
                    requests={requests}
                    pendingPurchases={pendingPurchases}
                    onOpenRequest={onOpenRequest}
                    canManage={canManage}
                    onView={onViewAsset}
                    onEdit={onEditAsset}
                    onRequestRepair={onRequestRepair}
                    onDelete={onDeleteAsset}
                    selectedAssetIds={selectedAssetIds}
                    onToggleSelect={onToggleSelect}
                    onToggleSelectAll={onToggleSelectAll}
                />
            ) : assets.length === 0 && pendingPurchases.length === 0 ? (
                <div className="text-center p-8">
                    <div className="w-12 h-12 bg-muted text-muted-foreground rounded-sm flex items-center justify-center text-2xl mx-auto mb-2.5">
                        <i className="ri-macbook-line" />
                    </div>
                    <h3 className="text-sm font-semibold text-foreground">{$ui('No IT Assets Found')}</h3>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                        {$ui('No hardware devices match your filter criteria.')}
                    </p>
                    {canManage && (
                        <button
                            onClick={onOpenAssetModal}
                            className="mt-3 px-3.5 py-1.5 bg-primary text-primary-foreground text-xs font-semibold rounded-sm shadow-2xs hover:bg-[#1E2E5D] transition-all cursor-pointer"
                        >
                            {$ui('+ Register New Asset')}
                        </button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 p-5">
                    {pendingPurchases.map((request) => (
                        <div key={request.id} className="asset-card space-y-3 border border-border bg-white">
                            <p className="text-xs font-medium">
                                {request.asset_name || $ui('Purchase Request')} · {request.category_name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {$ui('Quantity')}: {request.quantity}
                            </p>
                            <InventoryRequestStatus request={request} onOpen={onOpenRequest} />
                        </div>
                    ))}
                    {assets.map((a) => (
                        <AssetCard
                            key={a.id}
                            asset={a}
                            request={inventoryRequestForAsset(a, requests)}
                            onOpenRequest={onOpenRequest}
                            canManage={canManage}
                            onView={onViewAsset}
                            onEdit={onEditAsset}
                            onRequestRepair={onRequestRepair}
                            onDelete={onDeleteAsset}
                        />
                    ))}
                </div>
            )}
        </div>
    );
});
