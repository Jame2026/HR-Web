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
import { latestAssetLifecycleDates } from "./components/assignments/assignmentRecords";
import { AssetWorkflowForm } from "./components/assignments/AssetWorkflowForm";
import { ITHeader } from "./components/ITHeader";
import { ITTabsBar } from "./components/ITTabsBar";
import { AssetsFilterBar } from "./components/assets/AssetsFilterBar";
import { AssetsTabContent } from "./components/assets/AssetsTabContent";
import { AssetInventorySettings } from "./components/settings/AssetInventorySettings";
import { AssetRequests } from "./components/assignments/AssetRequests";
import { AssetAssignmentsTabContent } from "./components/assignments/AssetAssignmentsTabContent";
import { AssetHistoryTabContent } from "./components/history/AssetHistoryTabContent";
import { AssetMovementPage } from "./components/movement/AssetMovementPage";
import { getInventoryAssetsForDisplay } from "./components/movement/assetTransferLocation";
import { assetToday } from "./assetDates";
import { AssetReportTabContent } from "./components/report/AssetReportTabContent";
import { TicketsFilterBar } from "./components/tickets/TicketsFilterBar";
import { TicketsTabContent } from "./components/tickets/TicketsTabContent";
import { TicketDetailDrawer } from "./components/tickets/TicketDetailDrawer";
import { SecurityTabContent } from "./components/security/SecurityTabContent";
import { StationeryTabContent } from "./components/stationery/StationeryTabContent";
import { AssetCategoriesTabContent } from "./components/categories/AssetCategoriesTabContent";
import { ITModalsContainer } from "./components/modals/ITModalsContainer";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useITManagement } from "./hooks/useITManagement";
import { AssetRouteLoadingSkeleton } from "./components/AssetRouteLoadingSkeleton";
import { exportAssetsToExcel, exportToJSON } from "./exportUtils";
import { toast } from "@/components/Toast";
import type { ITAsset, ITTabType } from "./types";
import { DeleteAssetsDialog } from "./components/modals/DeleteAssetsDialog";
import "./asset-ui.css";
import { AssetNavigation } from "./components/navigation/AssetNavigation";
import { AssetOverview } from "./components/assets/AssetOverview";
import { selectedVisibleAssets, sortInventory, type AssetSort } from "./inventoryFilters";
import { AssetBuScopeContext } from "./components/shared/assetBuScope";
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
    // Business Unit settings, shared by Assets → Settings and Asset Movement → Change Status Setting.
    const businessUnitSettings = canCreateBusinessUnit ? (
        <AssetBusinessUnitSettings
            branches={it.branches}
            onCreated={(id) => {
                void branchScope.refreshBranches();
                if (branchScope.isSuperAdmin || branchScope.isHrDivision) branchScope.setSelectedBranchId(id);
                else void it.loadData();
            }}
            onChanged={() => {
                void branchScope.refreshBranches();
                void it.loadData();
            }}
        />
    ) : undefined;
    const [params, setParams] = useSearchParams();
    const assetAction = params.get("action");
    const requestKind = it.tab === "assets" && (assetAction === "purchase" || assetAction === "repair") ? assetAction : null;
    const registerList = it.tab === "assets" && !requestKind;
    const lifecycleDates = useMemo(
        () => registerList && it.assetViewMode === "table" ? latestAssetLifecycleDates(it.viewHistory) : undefined,
        [registerList, it.assetViewMode, it.viewHistory],
    );
    const assignmentList = assetAction === "assign" ? "Assigned" : assetAction === "return" ? "Returned" : undefined;
    const [requestRevision, setRequestRevision] = useState(0);
    const inventoryRequests = useInventoryRequests(it.targetBranch, it.canManage, requestRevision, it.allBranches);
    const requestChanged = async () => {
        setRequestRevision((value) => value + 1);
        await it.loadData();
    };
    const openRequest = (id: string) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("tab", "requests");
            next.delete("action");
            next.set("detail", `request:${id}`);
            return next;
        });
    };
    const openRepairForm = (assetId?: string) => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("form", "repair");
            next.delete("detail");
            if (assetId) next.set("assetId", assetId);
            else next.delete("assetId");
            return next;
        });
    };
    const closeRequestForm = () => {
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.delete("form");
            next.delete("assetId");
            return next;
        }, { replace: true });
    };
    const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
    const [importOpen, setImportOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{ assets: ITAsset[]; branchId: string | null | undefined } | null>(
        null,
    );
    useEffect(() => {
        setDeleteTarget(null);
        setSelectedAssetIds([]);
        setImportOpen(false);
    }, [it.targetBranch]);

    // "All Business Units" (super admins, default): list pages show it.view* data across every BU.
    const canViewAllBranches = branchScope.isSuperAdmin;
    const buScopeValue = useMemo(
        () => ({ allBranches: it.allBranches, setAllBranches: it.setAllBranches, canViewAll: canViewAllBranches }),
        [it.allBranches, it.setAllBranches, canViewAllBranches],
    );
    const [assetSort, setAssetSort] = useState<AssetSort>(null);
    // One order for the table, cards and export.
    const listAssets = useMemo(() => sortInventory(it.filteredAssets, assetSort), [it.filteredAssets, assetSort]);
    const today = assetToday();
    const registerDisplayById = useMemo(() => new Map(
        (registerList ? getInventoryAssetsForDisplay(it.viewAssets, it.viewHistory, it.branches, today) : [])
            .map(asset => [asset.id, asset]),
    ), [registerList, it.viewAssets, it.viewHistory, it.branches, today]);
    const registerDisplayRows = useMemo(() => listAssets.map(asset => registerDisplayById.get(asset.id) ?? asset), [listAssets, registerDisplayById]);
    const pageResetKey = [it.assetSearch, it.assetTypeFilter, it.assetStatusFilter, it.assetConditionFilter,
        it.dateRangeLabel, it.allBranches ? "all" : it.targetBranch ?? ""].join("|");
    // View, edit and delete work on any BU's asset. A repair request is raised in the asset's BU,
    // so it switches to that BU first and opens once its data has loaded.
    type PendingAssetAction = { branchId: string; kind: "view" | "edit" | "repair" | "delete"; assets: ITAsset[] };
    const [pendingAction, setPendingAction] = useState<PendingAssetAction | null>(null);
    const runAssetAction = (kind: PendingAssetAction["kind"], assets: ITAsset[]) => {
        const [asset] = assets;
        if (!asset) return;
        if (kind === "view") inventoryDetail.open(asset.id);
        else if (kind === "edit") it.openEditAsset(asset);
        else if (kind === "repair") openRepairForm(asset.id);
        else if (it.canManage) setDeleteTarget({ assets, branchId: it.targetBranch });
    };
    const handleAssetAction = (kind: PendingAssetAction["kind"], assets: ITAsset[]) => {
        if (kind !== "repair") return runAssetAction(kind, assets);
        const branchId = assets[0]?.branch_id;
        if (!branchId || branchId === it.targetBranch) return runAssetAction(kind, assets);
        setPendingAction({ branchId, kind, assets });
        branchScope.setSelectedBranchId(branchId);
    };
    useEffect(() => {
        if (!pendingAction || it.loading || it.refreshing || it.targetBranch !== pendingAction.branchId) return;
        const ids = new Set(pendingAction.assets.map((asset) => asset.id));
        const assets = it.assets.filter((asset) => ids.has(asset.id));
        setPendingAction(null);
        runAssetAction(pendingAction.kind, assets);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pendingAction, it.loading, it.refreshing, it.targetBranch, it.assets]);

    const activeBranch = it.branches.find((b) => b.id === (it.targetBranch || it.userBranchId));
    const activeBranchName = activeBranch?.name;

    const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

    const IT_TAB_ORDER: ITTabType[] = [
        "report",
        "categories",
        "assets",
        "assignments",
        "movement",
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
        it.tab === "movement" ||
        it.tab === "history" ||
        it.tab === "report" ||
        it.tab === "requests" ||
        it.tab === "settings";

    // Selection handlers
    const handleToggleSelectAsset = (id: string) => {
        setSelectedAssetIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    /** Header checkbox: toggles the rows on the current page. */
    const handleToggleSelectAllAssets = (ids: string[]) => {
        setSelectedAssetIds((prev) =>
            ids.length > 0 && ids.every((id) => prev.includes(id))
                ? prev.filter((id) => !ids.includes(id))
                : [...new Set([...prev, ...ids])],
        );
    };

    const handleSelectAllAssets = () => {
        setSelectedAssetIds(listAssets.map((a) => a.id));
    };

    const handleClearAssetSelection = () => {
        setSelectedAssetIds([]);
    };

    const handleBulkDeleteAssets = () => {
        if (!it.canManage) return;
        const assets = selectedVisibleAssets(listAssets, selectedAssetIds);
        if (assets.length) handleAssetAction("delete", assets);
    };

    const handleExportAssets = async (format: "pdf" | "excel" | "json") => {
        const selected = selectedVisibleAssets(registerDisplayRows, selectedAssetIds);
        const dataToExport = selected.length ? selected : registerDisplayRows;
        if (!dataToExport.length) {
            toast(appUiText("Nothing to Export"), appUiText("No assets match the current filters."), "info");
            return;
        }
        try {
            if (format === "pdf") {
                const { exportITAssetsPDF } = await import("./exports");
                exportITAssetsPDF(dataToExport);
                toast(appUiText("Export Started"), appUiText("Opening PDF preview..."), "info");
            } else if (format === "excel") {
                await exportAssetsToExcel(dataToExport, lifecycleDates ?? latestAssetLifecycleDates(it.viewHistory));
                toast(appUiText("Export Started"), appUiText("Downloading assets..."), "info");
            } else {
                exportToJSON(dataToExport, "asset_inventory");
                toast(appUiText("Export Started"), appUiText("Downloading assets..."), "info");
            }
        } catch (error) {
            toast(
                appUiText("Error"),
                error instanceof Error ? error.message : appUiText("Failed to export assets"),
                "error",
            );
        }
    };

    const inventoryForm = params.get('form');
    const openingEditor = (inventoryForm === 'create' || inventoryForm === 'edit') && it.canManage &&
        !it.loadError && (it.refreshing || (inventoryForm === 'edit' && !it.editingAsset &&
            it.viewAssets.some(asset => asset.id === params.get('assetId'))));
    if (it.loading || openingEditor) {
        return <AssetRouteLoadingSkeleton />;
    }

    if (it.isPartnerBranchBlocked) {
        return (
            <div className="p-3 sm:p-4 lg:p-5 space-y-6">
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
            <div data-asset-ui="" data-asset-editor="" className="min-h-full w-full bg-background">
                <AssetFormPage
                    key={it.editingAsset?.id ?? "create-asset"}
                    employees={it.viewEmployees}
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
        );
    }

    if (it.canManage && it.targetBranch && (registerList || requestKind === "repair" || it.tab === "requests") && params.get("form") === "repair") {
        const assetId = params.get("assetId") || undefined;
        return (
            <AssetWorkflowForm
                key={`${it.targetBranch}-repair-${assetId || ""}`}
                branchId={it.targetBranch}
                assets={it.assets}
                branches={it.branches}
                accessScope={it.accessScope}
                kind="repair"
                assetId={assetId}
                onClose={closeRequestForm}
                onSaved={requestChanged}
            />
        );
    }

    if (it.canManage && it.targetBranch && (it.tab === "requests" || requestKind === "purchase") && params.get("form") === "purchase") {
        return (
            <AssetWorkflowForm
                key={`${it.targetBranch}-purchase`}
                branchId={it.targetBranch}
                assets={it.assets}
                branches={it.branches}
                accessScope={it.accessScope}
                kind="purchase"
                onClose={closeRequestForm}
                onSaved={requestChanged}
            />
        );
    }

    const detailAsset = it.viewAssets.find((asset) => asset.id === inventoryDetail.id);
    const isInventoryView = registerList;
    if (isInventoryView && it.canManage && detailAsset) {
        return (
            <div data-asset-ui="" className="flex w-full flex-col gap-2 px-4 pb-4 pt-2 sm:px-5 sm:pb-5 lg:px-6 lg:pb-6">
                {assetNavigation}
                <div key={detailAsset.id} className="asset-page-enter">
                    <AssetDetails
                        asset={registerDisplayById.get(detailAsset.id) ?? detailAsset}
                        onClose={inventoryDetail.close}
                        onAttachmentsChange={(attachments) => it.handleUpdateAssetAttachments(detailAsset.id, attachments)}
                    />
                </div>
            </div>
        );
    }

    return (
        <AssetBuScopeContext.Provider value={buScopeValue}>
        <div
            data-asset-ui={isAssetModuleTab ? "" : undefined}
            className={`px-4 pb-4 sm:px-5 sm:pb-5 lg:px-6 lg:pb-6 space-y-4 ${it.tab === "report" ? "pt-2 md:space-y-0" : "pt-4 sm:pt-5 lg:pt-6"} ${isAssetModuleTab ? "w-full" : "max-w-[1440px] mx-auto"}${isInventoryView ? " asset-page-enter" : ""}`}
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

            {registerList && (
                <ITHeader
                    canManage={it.canManage}
                    registerList
                    onOpenAssetModal={() => {
                        it.openCreateAsset();
                    }}
                    onOpenSettings={it.canManageSettings ? () => handleSelectTab("settings") : undefined}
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

            {registerList && (
                <AssetOverview
                    assets={it.viewAssets}
                    loading={it.refreshing}
                />
            )}

            {/* Slide Presentation Transition Container */}
            <div
                key={it.tab}
                className={`w-full ${isInventoryView ? "" : slideDirection === "next" ? "animate-cover-next" : "animate-cover-prev"}`}
            >
                {it.canManageSettings && (it.tab === "settings" || it.tab === "categories") && (
                    <AssetInventorySettings
                        onStatusChanged={it.loadData}
                        key={it.targetBranch}
                        branchId={it.targetBranch}
                        onBack={() => handleSelectTab("assets")}
                        businessUnitSettings={businessUnitSettings}
                        canManage={it.canManageSettings}
                        canManageShared={it.canManageSettings && it.accessScope.tier === "all"}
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
                                assets={it.viewAssets}
                                canManage={it.canManageSettings && it.accessScope.tier === "all"}
                                onSelectCategory={(categoryName) => {
                                    it.setAssetSearch(categoryName);
                                    handleSelectTab("assets");
                                }}
                                onOpenAssetModalForCategory={it.openCreateAsset}
                            />
                        )}
                    />
                )}

                {registerList && (
                    <section className="asset-directory" aria-label={appUiText("Registered Assets")}>
                        <div className="asset-directory-toolbar">
                            <AssetsFilterBar
                                categoryNames={it.categories.map(category => category.name)}
                                canManage={it.canManage}
                                assets={it.viewAssets}
                                statusDefinitions={it.assetStatuses}
                                assetSearch={it.assetSearch}
                                setAssetSearch={it.setAssetSearch}
                                assetTypeFilter={it.assetTypeFilter}
                                setAssetTypeFilter={it.setAssetTypeFilter}
                                assetStatusFilter={it.assetStatusFilter}
                                setAssetStatusFilter={it.setAssetStatusFilter}
                                assetConditionFilter={it.assetConditionFilter}
                                setAssetConditionFilter={it.setAssetConditionFilter}
                                canViewAllBranches={canViewAllBranches}
                                assetBranchFilter={it.allBranches ? 'all' : it.targetBranch || 'all'}
                                setAssetBranchFilter={(id) => {
                                    it.setAssetBranchFilter('all');
                                    handleClearAssetSelection();
                                    if (id === 'all') {
                                        it.setAllBranches(true);
                                        return;
                                    }
                                    it.setAllBranches(false);
                                    branchScope.setSelectedBranchId(id);
                                }}
                                dateRangeLabel={it.dateRangeLabel}
                                setDateRangeLabel={it.setDateRangeLabel}
                                assetViewMode={it.assetViewMode}
                                setAssetViewMode={it.setAssetViewMode}
                                branches={branchScope.visibleBranches}
                                selectedAssetIds={selectedVisibleAssets(listAssets, selectedAssetIds).map(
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
                            lifecycleDates={lifecycleDates}
                            requests={inventoryRequests.rows}
                            onOpenRequest={openRequest}
                            assets={registerDisplayRows}
                            viewMode={it.assetViewMode}
                            canManage={it.canManage}
                            onOpenAssetModal={() => {
                                it.openCreateAsset();
                            }}
                            onViewAsset={(id) => {
                                const asset = listAssets.find((row) => row.id === id);
                                if (asset) handleAssetAction("view", [asset]);
                                else inventoryDetail.open(id);
                            }}
                            onEditAsset={(asset) => handleAssetAction("edit", listAssets.filter(row => row.id === asset.id))}
                            onRequestRepair={(asset) => handleAssetAction("repair", listAssets.filter(row => row.id === asset.id))}
                            onDeleteAsset={(asset) => handleAssetAction("delete", listAssets.filter(row => row.id === asset.id))}
                            selectedAssetIds={selectedVisibleAssets(listAssets, selectedAssetIds).map(
                                (asset) => asset.id,
                            )}
                            onToggleSelect={handleToggleSelectAsset}
                            onToggleSelectAll={handleToggleSelectAllAssets}
                            sort={assetSort}
                            onSortChange={setAssetSort}
                            pageResetKey={pageResetKey}
                        />
                    </section>
                )}

                {(it.tab === "requests" || requestKind) && (
                    <AssetRequests
                        key={`${it.targetBranch}:${requestKind ?? "all"}`}
                        kind={requestKind ?? undefined}
                        branchId={it.targetBranch}
                        allBranches={it.allBranches}
                        management
                        assets={it.viewAssets}
                        branches={it.branches}
                        accessScope={it.accessScope}
                        onChanged={requestChanged}
                        onRequestRepair={() => openRepairForm()}
                        showCreateActions={!!requestKind && it.canManage}
                    />
                )}

                {it.tab === "assignments" && (
                    <AssetAssignmentsTabContent
                        key={assignmentList ?? "all"}
                        loading={it.refreshing}
                        scopeKey={it.targetBranch ?? ''}
                        employees={it.employees}
                        onCreateAsset={() => it.openCreateAsset()}
                        onSaveBatch={it.handleAssetBatch}
                        assets={it.assets}
                        history={it.history}
                        canManage={it.canManage}
                        listTab={assignmentList}
                        onChangeRecord={it.handleChangeAssetRecord}
                        onReload={it.loadData}
                        movedOutAssets={it.allBranches ? undefined : it.movedOutAssets}
                        summaryAssets={it.viewAssets}
                        listData={it.allBranches
                            ? { assets: it.viewAssets, history: it.viewHistory, employees: it.viewEmployees }
                            : undefined}
                    />
                )}

                {it.tab === "movement" && (
                    <AssetMovementPage assets={it.viewAssets} history={it.viewHistory}
                        statusDefinitions={it.assetStatuses}
                        employees={it.viewEmployees} branches={it.branches} canManage={it.canManage}
                        onSaveBatch={it.handleAssetBatch} onChanged={it.loadData}
                        onDeleteAsset={it.handleDeleteAsset}
                        onDeleteFinished={it.finishAssetDeletes}
                        businessUnitSettings={businessUnitSettings}
                        movedOutAssets={it.allBranches ? [] : it.movedOutAssets}
                        loading={it.refreshing} />
                )}

                {it.tab === "history" && (
                    <AssetHistoryTabContent
                        history={it.viewHistory}
                        assets={it.viewAssets}
                        categories={it.categories}
                        employees={it.viewEmployees}
                    />
                )}

                {it.tab === "report" && (
                    <AssetReportTabContent
                        statusDefinitions={it.assetStatuses}
                        canManage={it.canManage}
                        loading={it.refreshing}
                        onAdd={() => it.openCreateAsset()}
                        onEdit={(asset) => handleAssetAction('edit', [asset])}
                        onDelete={(asset) => handleAssetAction('delete', [asset])}
                        onViewDetails={(asset) => setParams((current) => {
                            const next = new URLSearchParams(current);
                            next.set('tab', 'movement');
                            next.set('detail', `movement:${asset.id}`);
                            for (const key of ['action', 'form', 'assetIds', 'assetId', 'record', 'section']) next.delete(key);
                            return next;
                        })}
                        assets={it.viewAssets}
                        history={it.viewHistory}
                        employees={it.viewEmployees}
                        requests={inventoryRequests.rows}
                        requestsLoading={inventoryRequests.loading}
                        showRequests={it.canManage}
                        categoryNames={it.categories.map((category) => category.name)}
                        categoryDefinitions={it.categories}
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
                    statusDefinitions={it.assetStatuses}
                    onClose={() => setImportOpen(false)}
                    onImported={it.loadData}
                />
            )}
            {it.canManage && deleteTarget && deleteTarget.branchId === it.targetBranch && (
                <DeleteAssetsDialog
                    key={deleteTarget.branchId}
                    assets={deleteTarget.assets}
                    onDelete={it.handleDeleteAsset}
                    onFinish={it.finishAssetDeletes}
                    onDeleted={(ids) => setSelectedAssetIds((current) => current.filter((id) => !ids.includes(id)))}
                    onClose={() => setDeleteTarget(null)}
                />
            )}
        </div>
        </AssetBuScopeContext.Provider>
    );
}
