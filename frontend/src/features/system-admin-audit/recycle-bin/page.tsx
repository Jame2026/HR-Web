import { useCallback, useMemo, useState } from "react";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useUiText } from "@/hooks/useUiText";
import { RecycleBinBranchSelect } from "./components/RecycleBinBranchSelect";
import { RecycleBinConfirmModal } from "./components/RecycleBinConfirmModal";
import { RecycleBinDetailDrawer } from "./components/RecycleBinDetailDrawer";
import { RecycleBinFilterChips } from "./components/RecycleBinFilterChips";
import { RecycleBinHeader } from "./components/RecycleBinHeader";
import { RecycleBinListView } from "./components/RecycleBinListView";
import { useRecycleBin } from "./hooks/useRecycleBin";
import { ALL_BRANCHES } from "./hooks/useRecycleBinData";
import type { BinItem } from "./types";

const TABLE_LIMIT = 500;
const pageClassName = "min-h-screen min-w-0 max-w-full space-y-4 bg-[#f5f7fb] p-3 font-sans text-[#1a2233] sm:space-y-5 sm:p-4 lg:p-5";

export default function RecycleBinPage() {
  const $ui = useUiText();
  const {
    isAdmin, items, loading, loadError, announcement, filter, setFilter, filteredItems,
    counts, loadItems, confirming, setConfirming, working, deletingKey, restore,
    handleConfirmDeleteSingle, handleExecuteDelete, isPartnerBranchBlocked,
    userBranchName, userBranchId, canPickBranch, binBranch, setBinBranch, branchOptions,
  } = useRecycleBin();
  const [viewing, setViewing] = useState<BinItem | null>(null);
  const closeDetail = useCallback(() => setViewing(null), []);
  const branchNames = useMemo(() => new Map(branchOptions.map((branch) => [branch.id, branch.name])), [branchOptions]);

  if (isPartnerBranchBlocked) {
    return (
      <div className={pageClassName}>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{$ui("Recycle Bin")}</h1>
        <PartnerBranchPrivacyShield
          moduleName="Recycle Bin"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <div className={pageClassName}>
      <RecycleBinHeader
        totalCount={items.length}
        moduleCount={counts.length}
        loading={loading}
        working={working}
        onRefresh={loadItems}
      />

      <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <RecycleBinFilterChips
          filter={filter}
          setFilter={setFilter}
          totalCount={items.length}
          counts={counts}
        />
        {canPickBranch && (
          <fieldset disabled={working} className="flex min-w-0 max-w-full shrink-0 [&>label]:max-w-full [&_select]:min-w-0 [&_select]:border-[#dfe3ec] [&_select]:text-[#1a2233]">
            <RecycleBinBranchSelect
              value={binBranch ?? ALL_BRANCHES}
              allValue={ALL_BRANCHES}
              branches={branchOptions}
              onChange={setBinBranch}
            />
          </fieldset>
        )}
      </div>

      {counts.some(({ count }) => count >= TABLE_LIMIT) && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <i aria-hidden="true" className="ri-alert-line" />
          <p>{$ui("Only {{limit}} deleted items per module are shown. Some items may be missing.", { limit: TABLE_LIMIT })}</p>
        </div>
      )}

      <div role="status" className="sr-only">{announcement}</div>
      {loadError && !loading && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe3ec] bg-white p-4">
          <p className="min-w-0 break-words text-sm text-red-700">{loadError}</p>
          <button
            type="button"
            disabled={working}
            onClick={loadItems}
            className="d-btn d-btn-sm border-[#2b52d1] bg-[#2b52d1] text-white hover:border-blue-800 hover:bg-blue-800"
          >
            {$ui("Retry")}
          </button>
        </div>
      )}
      {(!loadError || filteredItems.length > 0) && (
        <RecycleBinListView
          key={`${binBranch}:${filter}`}
          items={filteredItems}
          loading={loading}
          working={working}
          deletingKey={deletingKey}
          isAdmin={isAdmin}
          onView={setViewing}
          onRestore={restore}
          onConfirmDelete={handleConfirmDeleteSingle}
        />
      )}

      <RecycleBinDetailDrawer
        item={viewing}
        isAdmin={isAdmin}
        working={working}
        branchNames={branchNames}
        onClose={closeDetail}
        onRestore={restore}
        onConfirmDelete={handleConfirmDeleteSingle}
      />
      <RecycleBinConfirmModal
        confirming={confirming}
        working={working}
        onCancel={() => setConfirming(null)}
        onConfirm={handleExecuteDelete}
      />

      <p className="pt-2 text-center text-xs text-slate-600">
        {$ui("Personal notifications and system configuration records are permanently purged by design and do not appear in Recycle Bin.")}
      </p>
    </div>
  );
}
