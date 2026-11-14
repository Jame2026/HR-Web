import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { AuditLog } from "../types";
import { AuditLogItem } from "./AuditLogItem";
import { Pagination } from "./Pagination";
import { useAuditTimelineSelection } from "./timeline/useAuditTimelineSelection";
import { AuditTimelineHeader } from "./timeline/AuditTimelineHeader";
import { AuditDeleteModals } from "./timeline/AuditDeleteModals";

export interface AuditTimelineProps {
  loading: boolean;
  filteredCount: number;
  pagedLogs: AuditLog[];
  expanded: Set<string>;
  toggleExpand: (id: string) => void;
  selectedIds: Set<string>;
  toggleSelect: (id: string) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  onDeleteLogs: (ids: string[]) => Promise<void>;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
}

export const AuditTimeline = memo(function AuditTimeline({
  loading,
  filteredCount,
  pagedLogs,
  expanded,
  toggleExpand,
  selectedIds,
  toggleSelect,
  selectAll,
  clearSelection,
  onDeleteLogs,
  pageSize,
  setPageSize,
  page,
  setPage,
  totalPages,
}: AuditTimelineProps) {
  const $ui = useAppUiText();
  const {
    logToDelete,
    setLogToDelete,
    showBulkDeleteModal,
    setShowBulkDeleteModal,
    isDeleting,
    isAllPageSelected,
    isSomePageSelected,
    handleToggleSelectPage,
    confirmSingleDelete,
    confirmBulkDelete,
  } = useAuditTimelineSelection({
    pagedLogs,
    selectedIds,
    selectAll,
    clearSelection,
    onDeleteLogs,
  });

  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden shadow-sm">
      <AuditTimelineHeader
        selectedCount={selectedIds.size}
        hasLogs={pagedLogs.length > 0}
        isAllPageSelected={isAllPageSelected}
        isSomePageSelected={isSomePageSelected}
        onToggleSelectPage={handleToggleSelectPage}
        onClearSelection={clearSelection}
        onOpenBulkDeleteModal={() => setShowBulkDeleteModal(true)}
        filteredCount={filteredCount}
      />

      {loading ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredCount === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
          <i className="ri-file-search-line text-3xl mb-2" />
          <p className="text-sm">{$ui("No audit events found")}</p>
        </div>
      ) : (
        <>
          <div className="divide-y divide-gray-50">
            {pagedLogs.map((log) => (
              <AuditLogItem
                key={log.id}
                log={log}
                isExpanded={expanded.has(log.id)}
                onToggleExpand={toggleExpand}
                isSelected={selectedIds.has(log.id)}
                onToggleSelect={toggleSelect}
                onDelete={setLogToDelete}
              />
            ))}
          </div>

          <Pagination
            totalCount={filteredCount}
            pageSize={pageSize}
            setPageSize={setPageSize}
            page={page}
            setPage={setPage}
            totalPages={totalPages}
          />
        </>
      )}

      <AuditDeleteModals
        logToDelete={logToDelete}
        setLogToDelete={setLogToDelete}
        confirmSingleDelete={confirmSingleDelete}
        showBulkDeleteModal={showBulkDeleteModal}
        setShowBulkDeleteModal={setShowBulkDeleteModal}
        confirmBulkDelete={confirmBulkDelete}
        selectedCount={selectedIds.size}
        isDeleting={isDeleting}
      />
    </div>
  );
});
