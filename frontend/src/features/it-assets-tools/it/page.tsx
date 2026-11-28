import { useAssetDetail } from "./hooks/useAssetDetail";
import { AssetDetails } from "./components/assets/AssetDetails";
import { AssetFormPage } from "./components/assets/AssetFormPage";
import type { AssetNavigationAction } from "./assetNavigationItems";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useBranchScope } from "@/context/BranchContext";
import { usePermissions } from "@/features/auth";
import { AssetBusinessUnitSettings } from "./components/settings/AssetBusinessUnitSettings";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useInventoryRequests } from "./hooks/useInventoryRequests";
import { pendingInventoryPurchases } from "./inventoryRequests";
import { latestAssetReturnDates } from "./components/assignments/assignmentRecords";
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
    const inventoryDetail = useAssetDetail("asset");
    const { pathname } = useLocation();
    const usesAssetSidebar = pathname === "/assets" || pathname === "/assets/";
    const branchScope = useBranchScope();
    const { can, role, loading: permissionsLoading } = usePermissions();
    const canCreateBusinessUnit = it.canManageSettings && !permissionsLoading && can("branches") &&
        !!role && !role.branch_id;
    const [params, setParams] = useSearchParams();
    const assetAction = params.get("action");
    const registerList = it.tab === "assets" && assetAction === "register";
    const returnDates = useMemo(
        () => registerList && it.assetViewMode === "table" ? latestAssetReturnDates(it.history) : undefined,
        [registerList, it.assetViewMode, it.history],
    );
    const assignmentList = assetAction === "assign" ? "Assigned" : assetAction === "return" ? "Returned" : undefined;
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
            next.delete("action");
            next.set("detail", `request:${id}`);
            return next;
        });
    };
    const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
    const [importOpen, setImportOpen] = useState(false);
    const [repairAssetId, setRepairAssetId] = useState<string | null>(null);
    const requestKind = it.tab === "assets" && (assetAction === "purchase" || assetAction === "repair") ? assetAction : null;
    const [deleteTarget, setDeleteTarget] = useState<{ assets: ITAsset[]; branchId: string | null | undefined } | null>(
        null,
    );
    useEffect(() => {
        setDeleteTarget(null);
        setSelectedAssetIds([]);
        setImportOpen(false);
        setRepairAssetId(null);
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

    const handleSelectTab = (newTab: ITTabType, action?: AssetNavigationAction) => {
        const currentIdx = IT_TAB_ORDER.indexOf(it.tab);
        const targetIdx = IT_TAB_ORDER.indexOf(newTab);
        setSlideDirection(targetIdx >= currentIdx ? "next" : "prev");
        it.setTab(newTab, action);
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
        <div className={usesAssetSidebar ? "md:hidden" : undefined}>
            <AssetNavigation currentTab={it.tab} currentAction={assetAction} canManage={it.canManage} onSelectTab={handleSelectTab} />
        </div>
    );

    if ((it.tab === "settings" || it.tab === "categories") && !it.canManageSettings) {
        return (
            <div data-asset-ui="" className="space-y-4 p-4 sm:p-5 lg:p-6">
                {assetNavigation}
                <div role="alert" className="rounded-lg border border-border bg-white p-6 space-y-2">
                    <h2 className="text-base font-semibold text-foreground">{appUiText("Access Denied")}</h2>
                    <p className="text-sm text-muted-foreground">
                        {appUiText("Please contact your HR Administrator or System Administrator to grant access.")}
                    </p>
                </div>
            </div>
        );
    }

    if (isAssetModuleTab && ((!it.targetBranch && !(it.tab === "settings" && canCreateBusinessUnit)) || it.loadError))
        return (
            <div data-asset-ui="" className="space-y-4 p-4 sm:p-5 lg:p-6">
                {assetNavigation}
                {!it.targetBranch && canCreateBusinessUnit && it.tab === "assets" && (
                    <button type="button" className="asset-directory-create border border-input bg-card" onClick={() => handleSelectTab("settings")}>
                        {appUiText("Setting")}
                    </button>
                )}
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

    if (it.canManage && it.assetModal) {
        return (
            <div data-asset-ui="" className="w-full space-y-4 p-4 sm:p-5 lg:p-6">
                {assetNavigation}
                <div key={it.editingAsset?.id ?? "create-asset"} className="asset-page-enter">
                    <AssetFormPage
                        categories={it.categories}
                        onClose={() => it.setAssetModal(false)}
                        editingAsset={it.editingAsset}
                        assetForm={it.assetForm}
                        setAssetForm={it.setAssetForm}
                        saving={it.savingAsset}
                        branches={it.branches}
                        activeBranchId={it.targetBranch || it.userBranchId || activeBranch?.id || null}
                        activeBranchName={activeBranchName || null}
                        onSubmit={it.editingAsset ? it.handleSaveAssetEdit : it.handleCreateAsset}
                    />
                </div>
            </div>
        );
    }

    const detailAsset = it.assets.find((asset) => asset.id === inventoryDetail.id);
    const isInventoryView = it.tab === "assets" && !requestKind;
    if (isInventoryView && it.canManage && detailAsset) {
        return (
            <div data-asset-ui="" className="w-full space-y-4 p-4 sm:p-5 lg:p-6">
                {assetNavigation}
                <div key={detailAsset.id} className="asset-page-enter">
                    <AssetDetails asset={detailAsset} onClose={inventoryDetail.close} />
                </div>
            </div>
        );
    }

    return (
        <div
            data-asset-ui={isAssetModuleTab ? "" : undefined}
            className={`p-4 sm:p-5 lg:p-6 space-y-4 ${isAssetModuleTab ? "w-full" : "max-w-[1440px] mx-auto"}${isInventoryView ? " asset-page-enter" : ""}`}
        >
            {isAssetModuleTab && assetNavigation}
            {!isAssetModuleTab && (
                <ITHeader
                    canManage={it.canManage}
                    onOpenAssetModal={() => {
                        it.openCreateAsset();
                    }}
                    onOpenSettings={it.canManageSettings ? () => handleSelectTab("settings") : undefined}
                    tab={it.tab}
                />
            )}

            {it.tab === "assets" && !requestKind && (
                <ITHeader
                    canManage={it.canManage}
                    registerList={registerList}
                    onOpenAssetModal={() => {
                        it.openCreateAsset();
                    }}
                    onOpenSettings={it.canManageSettings ? () => {
                        if (!registerList) return handleSelectTab("settings");
                        setParams((current) => {
                            const next = new URLSearchParams(current);
                            next.set("tab", "settings");
                            next.delete("action");
                            next.set("from", "register");
                            return next;
                        });
                    } : undefined}
                    tab={it.tab}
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

            {it.tab === "assets" && !registerList && !requestKind && (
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
                className={`w-full ${isInventoryView ? "" : slideDirection === "next" ? "animate-cover-next" : "animate-cover-prev"}`}
            >
                {it.canManageSettings && (it.tab === "settings" || it.tab === "categories") && (
                    <AssetInventorySettings
                        key={it.targetBranch}
                        branchId={it.targetBranch}
                        onBack={() => {
                            if (params.get("from") !== "register") return handleSelectTab("assets");
                            setParams((current) => {
                                const next = new URLSearchParams(current);
                                next.set("tab", "assets");
                                next.set("action", "register");
                                next.delete("from");
                                return next;
                            });
                        }}
                        businessUnitSettings={canCreateBusinessUnit ? (
                            <AssetBusinessUnitSettings
                                branches={it.branches}
                                onCreated={(id) => {
                                    void branchScope.refreshBranches();
                                    if (branchScope.isSuperAdmin || branchScope.isHrDivision) branchScope.setSelectedBranchId(id);
                                    else void it.loadData();
                                }}
                            />
                        ) : undefined}
                        canManage={it.canManageSettings}
                        initialSection={
                            params.get("detail")?.startsWith("category-type:") ? "types" :
                            it.tab === "categories" || params.get("detail")?.startsWith("category:") ? "category" : undefined
                        }
                        renderCategorySettings={(section) => (
                            <AssetCategoriesTabContent
                                branchId={it.targetBranch}
                                section={section}
                                categories={it.categories}
                                onSaveCategories={it.saveCategories}
                                assets={it.assets}
                                canManage={it.canManageSettings}
                                onSelectCategory={(categoryName) => {
                                    it.setAssetSearch(categoryName);
                                    handleSelectTab("assets");
                                }}
                                onOpenAssetModalForCategory={it.openCreateAsset}
                            />
                        )}
                    />
                )}

                {it.tab === "assets" && !requestKind && (
                    <section className="asset-directory" aria-labelledby="asset-inventory-list">
                        <h2 id="asset-inventory-list" className="asset-directory-title">
                            {appUiText(registerList ? "Registered Assets" : "Inventory List")}
                        </h2>
                        <div className="asset-directory-toolbar">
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
                        </div>
                        {inventoryRequests.error && (
                            <p role="alert" className="px-5 py-3 text-sm text-destructive">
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
                            registeredAssets={registerList}
                            returnDates={returnDates}
                            requests={inventoryRequests.rows}
                            pendingPurchases={registerList ? [] : pendingPurchases}
                            onOpenRequest={openRequest}
                            assets={it.filteredAssets}
                            viewMode={it.assetViewMode}
                            canManage={it.canManage}
                            onOpenAssetModal={() => {
                                it.openCreateAsset();
                            }}
                            onViewAsset={inventoryDetail.open}
                            onEditAsset={it.openEditAsset}
                            onRequestRepair={(asset) => {
                                setRepairAssetId(asset.id);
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
                    </section>
                )}

                {(it.tab === "requests" || requestKind) && (
                    <AssetRequests
                        key={`${it.targetBranch}:${requestKind ?? "all"}`}
                        kind={requestKind ?? undefined}
                        branchId={it.targetBranch}
                        management
                        assets={it.assets}
                        branches={it.branches}
                        accessScope={it.accessScope}
                        onChanged={requestChanged}
                        showCreateActions={!!requestKind && it.canManage}
                    />
                )}

                {it.tab === "assignments" && (
                    <AssetAssignmentsTabContent
                        key={`${it.targetBranch}:${assignmentList ?? "all"}`}
                        employees={it.employees}
                        onCreateAsset={() => it.openCreateAsset()}
                        onSaveBatch={it.handleAssetBatch}
                        assets={it.assets}
                        history={it.history}
                        canManage={it.canManage}
                        listTab={assignmentList}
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

            {it.canManage && it.targetBranch && it.tab === "assets" && !requestKind && repairAssetId && (
                <AssetWorkflowForm
                    key={`${it.targetBranch}-repair-${repairAssetId}`}
                    branchId={it.targetBranch}
                    assets={it.assets}
                    branches={it.branches}
                    accessScope={it.accessScope}
                    kind="repair"
                    assetId={repairAssetId}
                    onClose={() => setRepairAssetId(null)}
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
