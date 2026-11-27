import { uiText as appUiText } from "@/i18n/ui-text";
import { useBranchScope } from "@/context/BranchContext";
import { AssetSelect } from "./components/shared/AssetSelect";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useInventoryRequests } from "./hooks/useInventoryRequests";
import { pendingInventoryPurchases } from "./inventoryRequests";
import { AssetWorkflowForm } from "./components/assignments/AssetWorkflowForm";
import { ITHeader } from "./components/ITHeader";
import { ITTabsBar } from "./components/ITTabsBar";
import { AssetsFilterBar } from "./components/assets/AssetsFilterBar";
import { AssetsTabContent } from "./components/assets/AssetsTabContent";
import { AssetInventorySettings } from "./components/settings/AssetInventorySettings";
import { AssetRequests } from "./components/assignments/AssetRequests";
import { AssetAssignmentsTabContent } from "./components/assignments/AssetAssignmentsTabContent";
import { AssetHistoryTabContent } from "./components/history/AssetHistoryTabContent";
import { TicketsFilterBar } from "./components/tickets/TicketsFilterBar";
import { TicketsTabContent } from "./components/tickets/TicketsTabContent";
import { TicketDetailDrawer } from "./components/tickets/TicketDetailDrawer";
import { SecurityTabContent } from "./components/security/SecurityTabContent";
import { StationeryTabContent } from "./components/stationery/StationeryTabContent";
import { AssetCategoriesTabContent } from "./components/categories/AssetCategoriesTabContent";
import { ITModalsContainer } from "./components/modals/ITModalsContainer";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useITManagement } from "./hooks/useITManagement";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { exportAssetsToExcel, exportToJSON } from "./exportUtils";
import { toast } from "@/components/Toast";
import type { ITAsset, ITTabType } from "./types";
import { DeleteAssetsDialog } from "./components/modals/DeleteAssetsDialog";
import "./asset-ui.css";
import { AssetNavigation } from "./components/navigation/AssetNavigation";
import { AssetOverview } from "./components/assets/AssetOverview";
import { selectedVisibleAssets } from "./inventoryFilters";
import { ImportAssetsDialog } from "./components/modals/ImportAssetsDialog";

export default function ITManagement() {
    const it = useITManagement();
    const branchScope = useBranchScope();
    const [, setParams] = useSearchParams();
    const [requestRevision, setRequestRevision] = useState(0);
    const inventoryRequests = useInventoryRequests(it.targetBranch, it.canManage, requestRevision);
    const requestChanged = async () => {
        setRequestRevision((value) => value + 1);
        await it.loadData();
    };
    const pendingPurchases = pendingInventoryPurchases(inventoryRequests.rows, {
        search: it.assetSearch,
        type: it.assetTypeFilter,
        status: it.assetStatusFilter,
        condition: it.assetConditionFilter,
        branch: it.assetBranchFilter,
        range: it.dateRangeLabel,
    });
    const openRequest = (id: string) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("tab", "requests");
            next.set("highlight", id);
            return next;
        });
    };
    const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
    const [importOpen, setImportOpen] = useState(false);
    const [requestAction, setRequestAction] = useState<{ kind: "purchase" | "repair"; assetId?: string } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<{ assets: ITAsset[]; branchId: string | null | undefined } | null>(
        null,
    );
    useEffect(() => {
        setDeleteTarget(null);
        setSelectedAssetIds([]);
        setImportOpen(false);
        setRequestAction(null);
    }, [it.targetBranch]);

    const activeBranch = it.branches.find((b) => b.id === (it.targetBranch || it.userBranchId));
    const activeBranchName = activeBranch?.name;

    const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

    const IT_TAB_ORDER: ITTabType[] = [
        "categories",
        "assets",
        "assignments",
        "history",
        "requests",
        "settings",
        "tickets",
        "stationery",
        "security",
    ];

    const handleSelectTab = (newTab: ITTabType) => {
        const currentIdx = IT_TAB_ORDER.indexOf(it.tab);
        const targetIdx = IT_TAB_ORDER.indexOf(newTab);
        setSlideDirection(targetIdx >= currentIdx ? "next" : "prev");
        it.setTab(newTab);
    };

    const isAssetModuleTab =
        it.tab === "assets" ||
        it.tab === "categories" ||
        it.tab === "assignments" ||
        it.tab === "history" ||
        it.tab === "requests" ||
        it.tab === "settings";

    // Selection handlers
    const handleToggleSelectAsset = (id: string) => {
        setSelectedAssetIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    const handleToggleSelectAllAssets = () => {
        if (it.filteredAssets.length > 0 && it.filteredAssets.every((asset) => selectedAssetIds.includes(asset.id))) {
            setSelectedAssetIds([]);
        } else {
            setSelectedAssetIds(it.filteredAssets.map((a) => a.id));
        }
    };

    const handleSelectAllAssets = () => {
        setSelectedAssetIds(it.filteredAssets.map((a) => a.id));
    };

    const handleClearAssetSelection = () => {
        setSelectedAssetIds([]);
    };

    const handleBulkDeleteAssets = () => {
        if (!it.canManage) return;
        const assets = selectedVisibleAssets(it.filteredAssets, selectedAssetIds);
        if (assets.length) setDeleteTarget({ assets, branchId: it.targetBranch });
    };

    const handleExportAssets = async (format: "excel" | "json") => {
        const selected = selectedVisibleAssets(it.filteredAssets, selectedAssetIds);
        const dataToExport = selected.length ? selected : it.filteredAssets;
        try {
            if (format === "excel") await exportAssetsToExcel(dataToExport);
            else exportToJSON(dataToExport, "asset_inventory");
            toast(appUiText("Export Started"), appUiText("Downloading assets..."), "info");
        } catch (error) {
            toast(
                appUiText("Error"),
                error instanceof Error ? error.message : appUiText("Failed to export assets"),
                "error",
            );
        }
    };

    if (it.loading) {
        return <PageLoadingSkeleton />;
    }

    if (it.isPartnerBranchBlocked) {
        return (
            <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
                <ITHeader canManage={false} onOpenAssetModal={() => {}} />
                <PartnerBranchPrivacyShield
                    moduleName="IT Assets &amp; Helpdesk"
                    userBranchName={activeBranchName}
                    hasNoBranch={!it.userBranchId}
                />
            </div>
        );
    }

    const assetNavigation = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
                <AssetNavigation currentTab={it.tab} onSelectTab={handleSelectTab} />
            </div>
            {(branchScope.isSuperAdmin || branchScope.isHrDivision) && (
                <div className="w-full sm:w-72">
                    <label htmlFor="asset-business-unit" className="sr-only">
                        {appUiText("Business Unit (BU)")}
                    </label>
                    <AssetSelect
                        id="asset-business-unit"
                        value={it.targetBranch || ""}
                        onChange={(event) => branchScope.setSelectedBranchId(event.target.value)}
                    >
                        <option value="">{appUiText("Select business unit")}</option>
                        {it.branches.map((branch) => (
                            <option key={branch.id} value={branch.id}>
                                {branch.name}
                            </option>
                        ))}
                    </AssetSelect>
                </div>
            )}
        </div>
    );

    if (isAssetModuleTab && (!it.targetBranch || it.loadError))
        return (
            <div data-asset-ui="" className="space-y-4 p-4 sm:p-5 lg:p-6">
                {assetNavigation}
                <div className="rounded-lg border border-border bg-white p-6">
                    {it.loadError ? (
                        <div role="alert">
                            <p className="text-sm text-destructive">{it.loadError}</p>
                            <button
                                type="button"
                                onClick={() => void it.loadData()}
                                className="mt-3 rounded border border-input px-3 py-2 text-sm text-primary"
                            >
                                {appUiText("Retry")}
                            </button>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {appUiText("Select a business unit to view its assets and categories.")}
                        </p>
                    )}
                </div>
            </div>
        );

    return (
        <div
            data-asset-ui={isAssetModuleTab ? "" : undefined}
            className={`p-4 sm:p-5 lg:p-6 space-y-4 ${isAssetModuleTab ? "w-full" : "max-w-[1440px] mx-auto"}`}
        >
            {isAssetModuleTab && assetNavigation}
            {!isAssetModuleTab && (
                <ITHeader
                    canManage={it.canManage}
                    onOpenAssetModal={() => {
                        it.openCreateAsset();
                    }}
                    onOpenSettings={() => handleSelectTab("settings")}
                    tab={it.tab}
                    onRequestPurchase={() => {
                        setRequestAction({ kind: "purchase" });
                        handleSelectTab("assets");
                    }}
                    onRequestRepair={() => {
                        setRequestAction({ kind: "repair" });
                        handleSelectTab("assets");
                    }}
                />
            )}

            {it.tab === "assets" && (
                <ITHeader
                    canManage={it.canManage}
                    onOpenAssetModal={() => {
                        it.openCreateAsset();
                    }}
                    onOpenSettings={() => handleSelectTab("settings")}
                    tab={it.tab}
                    onRequestPurchase={() => {
                        setRequestAction({ kind: "purchase" });
                        handleSelectTab("assets");
                    }}
                    onRequestRepair={() => {
                        setRequestAction({ kind: "repair" });
                        handleSelectTab("assets");
                    }}
                />
            )}

            {!isAssetModuleTab && (
                <ITTabsBar
                    activeTab={it.tab}
                    setActiveTab={handleSelectTab}
                    assetsCount={it.assets.length}
                    openTicketsCount={it.openTickets}
                    stationeryItemsCount={it.stationery.items.length}
                    pendingRequestsCount={it.stationery.pendingRequestsCount}
                />
            )}

            {(it.tab === "categories" || it.tab === "assets") && (
                <AssetOverview
                    assets={it.assets}
                    requests={it.canManage ? inventoryRequests.rows : undefined}
                    requestsLoading={inventoryRequests.loading}
                    requestsError={inventoryRequests.error}
                />
            )}

            {/* Slide Presentation Transition Container */}
            <div
                key={it.tab}
                className={`w-full ${slideDirection === "next" ? "animate-cover-next" : "animate-cover-prev"}`}
            >
                {it.tab === "settings" && (
                    <AssetInventorySettings
                        key={it.targetBranch}
                        branchId={it.targetBranch}
                        onBack={() => handleSelectTab("assets")}
                        canManage={it.canManage}
                    />
                )}

                {it.tab === "assets" && (
                    <>
                        <AssetsFilterBar
                            canManage={it.canManage}
                            assets={it.assets}
                            assetSearch={it.assetSearch}
                            setAssetSearch={it.setAssetSearch}
                            assetTypeFilter={it.assetTypeFilter}
                            setAssetTypeFilter={it.setAssetTypeFilter}
                            assetStatusFilter={it.assetStatusFilter}
                            setAssetStatusFilter={it.setAssetStatusFilter}
                            assetConditionFilter={it.assetConditionFilter}
                            setAssetConditionFilter={it.setAssetConditionFilter}
                            assetBranchFilter={it.assetBranchFilter}
                            setAssetBranchFilter={it.setAssetBranchFilter}
                            dateRangeLabel={it.dateRangeLabel}
                            setDateRangeLabel={it.setDateRangeLabel}
                            assetViewMode={it.assetViewMode}
                            setAssetViewMode={it.setAssetViewMode}
                            branches={it.branches}
                            selectedAssetIds={selectedVisibleAssets(it.filteredAssets, selectedAssetIds).map(
                                (asset) => asset.id,
                            )}
                            onSelectAll={handleSelectAllAssets}
                            onClearSelection={handleClearAssetSelection}
                            onBulkDelete={handleBulkDeleteAssets}
                            onExport={handleExportAssets}
                            onImport={() => {
                                if (it.canManage && it.targetBranch) setImportOpen(true);
                            }}
                        />
                        {inventoryRequests.error && (
                            <p role="alert" className="mb-3 text-sm text-destructive">
                                {appUiText("Failed to load asset request statuses.")} {inventoryRequests.error}
                                <button
                                    type="button"
                                    className="ml-2 underline"
                                    onClick={() => setRequestRevision((value) => value + 1)}
                                >
                                    {appUiText("Retry")}
                                </button>
                            </p>
                        )}
                        <AssetsTabContent
                            requests={inventoryRequests.rows}
                            pendingPurchases={pendingPurchases}
                            onOpenRequest={openRequest}
                            assets={it.filteredAssets}
                            assetTypeStats={it.assetTypeStats}
                            totalAssetsCount={it.assets.length}
                            viewMode={it.assetViewMode}
                            canManage={it.canManage}
                            onOpenAssetModal={() => {
                                it.openCreateAsset();
                            }}
                            onEditAsset={it.openEditAsset}
                            onRequestRepair={(asset) => {
                                setRequestAction({ kind: "repair", assetId: asset.id });
                                handleSelectTab("assets");
                            }}
                            onDeleteAsset={(asset) => {
                                if (it.canManage) setDeleteTarget({ assets: [asset], branchId: it.targetBranch });
                            }}
                            selectedAssetIds={selectedVisibleAssets(it.filteredAssets, selectedAssetIds).map(
                                (asset) => asset.id,
                            )}
                            onToggleSelect={handleToggleSelectAsset}
                            onToggleSelectAll={handleToggleSelectAllAssets}
                        />
                    </>
                )}

                {it.tab === "requests" && (
                    <AssetRequests
                        key={it.targetBranch}
                        branchId={it.targetBranch}
                        management
                        assets={it.assets}
                        branches={it.branches}
                        onChanged={requestChanged}
                        showCreateActions={false}
                    />
                )}

                {it.tab === "categories" && (
                    <AssetCategoriesTabContent
                        key={it.targetBranch}
                        categories={it.categories}
                        onSaveCategories={it.saveCategories}
                        assets={it.assets}
                        canManage={it.canManage}
                        onSelectCategory={(categoryName) => {
                            it.setAssetSearch(categoryName);
                            handleSelectTab("assets");
                        }}
                        onOpenAssetModalForCategory={it.openCreateAsset}
                    />
                )}

                {it.tab === "assignments" && (
                    <AssetAssignmentsTabContent
                        key={it.targetBranch}
                        employees={it.employees}
                        onCreateAsset={() => it.openCreateAsset()}
                        onSaveBatch={it.handleAssetBatch}
                        assets={it.assets}
                        history={it.history}
                        canManage={it.canManage}
                        onChangeRecord={it.handleChangeAssetRecord}
                    />
                )}

                {it.tab === "history" && (
                    <AssetHistoryTabContent
                        key={it.targetBranch}
                        history={it.history}
                        assets={it.assets}
                        categories={it.categories}
                    />
                )}

                {it.tab === "tickets" && (
                    <>
                        <TicketsFilterBar
                            ticketSearch={it.ticketSearch}
                            setTicketSearch={it.setTicketSearch}
                            ticketStatusFilter={it.ticketStatusFilter}
                            setTicketStatusFilter={it.setTicketStatusFilter}
                            ticketPriorityFilter={it.ticketPriorityFilter}
                            setTicketPriorityFilter={it.setTicketPriorityFilter}
                            ticketCategoryFilter={it.ticketCategoryFilter}
                            setTicketCategoryFilter={it.setTicketCategoryFilter}
                        />
                        <TicketsTabContent
                            tickets={it.filteredTickets}
                            onSelectTicket={it.setSelectedTicket}
                            onUpdateStatus={it.updateTicketStatus}
                            onDeleteTicket={it.handleDeleteTicket}
                            onOpenTicketModal={() => it.setTicketModal(true)}
                        />
                    </>
                )}

                {it.tab === "stationery" && (
                    <StationeryTabContent stationery={it.stationery} canManage={it.canManage} />
                )}

                {it.tab === "security" && <SecurityTabContent />}
            </div>

            {it.canManage && it.targetBranch && requestAction && (
                <AssetWorkflowForm
                    key={`${it.targetBranch}-${requestAction.kind}-${requestAction.assetId || ""}`}
                    branchId={it.targetBranch}
                    assets={it.assets}
                    branches={it.branches}
                    kind={requestAction.kind}
                    assetId={requestAction.assetId}
                    onClose={() => setRequestAction(null)}
                    onSaved={requestChanged}
                />
            )}
            <TicketDetailDrawer
                selectedTicket={it.selectedTicket}
                onClose={() => it.setSelectedTicket(null)}
                onUpdateStatus={it.updateTicketStatus}
                onDeleteTicket={it.handleDeleteTicket}
            />

            <ITModalsContainer
                categories={it.categories}
                assetModal={it.assetModal}
                setAssetModal={it.setAssetModal}
                editingAsset={it.editingAsset}
                setEditingAsset={it.setEditingAsset}
                assetForm={it.assetForm}
                setAssetForm={it.setAssetForm}
                savingAsset={it.savingAsset}
                employees={it.employees}
                branches={it.branches}
                activeBranchId={it.targetBranch || it.userBranchId || activeBranch?.id || null}
                activeBranchName={activeBranchName || null}
                handleSaveAssetEdit={it.handleSaveAssetEdit}
                handleCreateAsset={it.handleCreateAsset}
                ticketModal={it.ticketModal}
                setTicketModal={it.setTicketModal}
                ticketForm={it.ticketForm}
                setTicketForm={it.setTicketForm}
                savingTicket={it.savingTicket}
                handleCreateTicket={it.handleCreateTicket}
            />
            {it.canManage && importOpen && it.targetBranch && (
                <ImportAssetsDialog
                    key={it.targetBranch}
                    branchId={it.targetBranch}
                    branchName={activeBranchName || ""}
                    assets={it.assets}
                    categories={it.categories}
                    onClose={() => setImportOpen(false)}
                    onImported={it.loadData}
                />
            )}
            {it.canManage && deleteTarget && deleteTarget.branchId === it.targetBranch && (
                <DeleteAssetsDialog
                    key={deleteTarget.branchId}
                    assets={deleteTarget.assets}
                    onDelete={it.handleDeleteAsset}
                    onDeleted={(ids) => setSelectedAssetIds((current) => current.filter((id) => !ids.includes(id)))}
                    onClose={() => setDeleteTarget(null)}
                />
            )}
        </div>
    );
}
