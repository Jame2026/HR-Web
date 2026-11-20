import { uiText as appUiText } from "@/i18n/ui-text";
import { useEffect, useState } from "react";
import { ITHeader } from "./components/ITHeader";
import { ITTabsBar } from "./components/ITTabsBar";
import { AssetsFilterBar } from "./components/assets/AssetsFilterBar";
import { AssetsTabContent } from "./components/assets/AssetsTabContent";
import { AssetInventorySettings } from "./components/settings/AssetInventorySettings";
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

export default function ITManagement() {
  const it = useITManagement();
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<{ assets: ITAsset[]; branchId: string | null | undefined } | null>(null);
  useEffect(() => {
    setDeleteTarget(null);
    setSelectedAssetIds([]);
  }, [it.targetBranch]);
  const [assetConditionFilter, setAssetConditionFilter] = useState("all");
  const [dateRangeLabel, setDateRangeLabel] = useState("01/01/2026 - 31/12/2026");

  const activeBranch = it.branches.find((b) => b.id === (it.targetBranch || it.userBranchId));
  const activeBranchName = activeBranch?.name;

  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");

  const IT_TAB_ORDER: ITTabType[] = [
    "categories",
    "assets",
    "assignments",
    "history",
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
    it.tab === "settings";

  // Selection handlers
  const handleToggleSelectAsset = (id: string) => {
    setSelectedAssetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAllAssets = () => {
    if (selectedAssetIds.length === it.filteredAssets.length) {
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
    const assets = it.assets.filter(asset => selectedAssetIds.includes(asset.id));
    if (assets.length) setDeleteTarget({ assets, branchId: it.targetBranch });
  };

  const handleExportAssets = (format: "excel" | "json") => {
    const dataToExport =
      selectedAssetIds.length > 0
        ? it.assets.filter((a) => selectedAssetIds.includes(a.id))
        : it.filteredAssets;

    if (format === "excel") {
      exportAssetsToExcel(dataToExport);
      toast(appUiText("Export Started"), appUiText("Downloading assets Excel spreadsheet..."), "info");
    } else {
      exportToJSON(dataToExport, "asset_inventory");
      toast(appUiText("Export Started"), appUiText("Downloading assets JSON file..."), "info");
    }
  };

  if (it.loading) {
    return <PageLoadingSkeleton />;
  }

  if (it.isPartnerBranchBlocked) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
        <ITHeader
          canManage={false}
          onOpenAssetModal={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="IT Assets &amp; Helpdesk"
          userBranchName={activeBranchName}
          hasNoBranch={!it.userBranchId}
        />
      </div>
    );
  }

  return (
    <div data-asset-ui={isAssetModuleTab ? "" : undefined} className={`p-4 sm:p-5 lg:p-6 space-y-4 ${isAssetModuleTab ? "w-full" : "max-w-[1440px] mx-auto"}`}>
      {isAssetModuleTab && <AssetNavigation currentTab={it.tab} onSelectTab={handleSelectTab} />}
      {!isAssetModuleTab && (
        <ITHeader
          canManage={it.canManage}
          onOpenAssetModal={() => {
            it.openCreateAsset();
          }}
          onOpenSettings={() => handleSelectTab("settings")}
          tab={it.tab}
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

      {(it.tab === "categories" || it.tab === "assets") && <AssetOverview assets={it.assets} />}

      {/* Slide Presentation Transition Container */}
      <div
        key={it.tab}
        className={`w-full ${
          slideDirection === "next" ? "animate-cover-next" : "animate-cover-prev"
        }`}
      >
        {it.tab === "settings" && (
          <AssetInventorySettings
            onBack={() => handleSelectTab("assets")}
            canManage={it.canManage}
          />
        )}

        {it.tab === "assets" && (
          <>
            <AssetsFilterBar
              assets={it.assets}
              assetSearch={it.assetSearch}
              setAssetSearch={it.setAssetSearch}
              assetTypeFilter={it.assetTypeFilter}
              setAssetTypeFilter={it.setAssetTypeFilter}
              assetStatusFilter={it.assetStatusFilter}
              setAssetStatusFilter={it.setAssetStatusFilter}
              assetConditionFilter={assetConditionFilter}
              setAssetConditionFilter={setAssetConditionFilter}
              assetBranchFilter={it.assetBranchFilter}
              setAssetBranchFilter={it.setAssetBranchFilter}
              dateRangeLabel={dateRangeLabel}
              setDateRangeLabel={setDateRangeLabel}
              assetViewMode={it.assetViewMode}
              setAssetViewMode={it.setAssetViewMode}
              branches={it.branches}
              selectedAssetIds={selectedAssetIds}
              onSelectAll={handleSelectAllAssets}
              onClearSelection={handleClearAssetSelection}
              onBulkDelete={handleBulkDeleteAssets}
              onExport={handleExportAssets}
              onImport={() => {
                it.openCreateAsset();
              }}
            />
            <AssetsTabContent
              assets={it.filteredAssets.filter((a) =>
                assetConditionFilter === "all" ? true : a.condition === assetConditionFilter
              )}
              assetTypeStats={it.assetTypeStats}
              totalAssetsCount={it.assets.length}
              viewMode={it.assetViewMode}
              canManage={it.canManage}
              onOpenAssetModal={() => {
                it.openCreateAsset();
              }}
              onEditAsset={it.openEditAsset}
              onDeleteAsset={asset => { if (it.canManage) setDeleteTarget({ assets: [asset], branchId: it.targetBranch }); }}
              selectedAssetIds={selectedAssetIds}
              onToggleSelect={handleToggleSelectAsset}
              onToggleSelectAll={handleToggleSelectAllAssets}
            />
          </>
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
            onAssignAsset={it.handleAssignAsset}
            assets={it.assets}
            history={it.history}
            canManage={it.canManage}
            onReturnAsset={it.handleReturnAsset}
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
          <StationeryTabContent
            stationery={it.stationery}
            canManage={it.canManage}
          />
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
      {it.canManage && deleteTarget && deleteTarget.branchId === it.targetBranch && (
        <DeleteAssetsDialog
          key={deleteTarget.branchId}
          assets={deleteTarget.assets}
          onDelete={it.handleDeleteAsset}
          onDeleted={ids => setSelectedAssetIds(current => current.filter(id => !ids.includes(id)))}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
