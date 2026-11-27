import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState } from "react";
import { toast } from "@/components/Toast";
import type { MissionRecord } from "./types";
import { useWorkingOutsideData } from "./hooks/useWorkingOutsideData";
import { fetchAllOutsideWork } from "./services/outsideWorkService";
import { WorkingOutsideFilterBar } from "./components/WorkingOutsideFilterBar";
import { OutsideWorkTableView } from "./components/OutsideWorkTableView";
import { OutsideWorkDetailView } from "./components/OutsideWorkDetailView";
import CheckInOutModal from "@/features/working-outside/shared/CheckInOutModal";
import { OutsideWorkActiveBanner, MediaLightboxModal } from "@/features/self-service";
import { RecordsTableSkeleton } from "@/features/missions";
import { WorkingOutsideCheckInActions } from "./components/WorkingOutsideCheckInActions";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

export default function WorkingOutsidePage() {
  const $ui = useAppUiText();
  const {
    loading,
    activeOutsideRecord,
    checkoutContext,
    searchQuery,
    setSearchQuery,
    selectedType,
    setSelectedType,
    selectedFilter,
    setSelectedFilter,
    selectedStatus,
    setSelectedStatus,
    dateRange,
    workTypes,
    handleDateRangePreset,
    handleExportExcel,
    filteredRecords,
    isSupervisorOnly,
    myEmployee,
    setRecords,
    loadData,
    handleDelete,
  } = useWorkingOutsideData();

  const [lightbox, setLightbox] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MissionRecord | null>(null);
  const [checkInOutData, setCheckInOutTask] = useState<{ task: any; mode: "check_in" | "check_out" } | null>(null);

  const handleCheckInOutComplete = async () => {
    setCheckInOutTask(null);
    try {
      const data = await fetchAllOutsideWork();
      setRecords(data);
      if (selectedRecord) {
        const refreshed = data.find((r) => r.id === selectedRecord.id);
        if (refreshed) setSelectedRecord(refreshed);
      }
    } catch {
      await loadData();
    }
  };

  const checkInOutModal = checkInOutData && (
    <CheckInOutModal
      taskId={checkInOutData.task.id}
      task={checkInOutData.task}
      mode={checkInOutData.mode}
      onClose={() => setCheckInOutTask(null)}
      onDone={handleCheckInOutComplete}
      showToast={(type, message) => toast(type === "error" ? appUiText("Error") : appUiText("Success"), message, type as any)}
    />
  );
  const lightboxModal = lightbox && <MediaLightboxModal lightbox={lightbox} onClose={() => setLightbox(null)} />;

  // View opens as its own page (like View Mission Detail) instead of a popup.
  if (selectedRecord) {
    return (
      <div className="min-h-screen bg-white font-sans">
        <OutsideWorkDetailView
          record={selectedRecord}
          onBack={() => setSelectedRecord(null)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onOpenLightbox={(url, type) => setLightbox({ url, type })}
        />
        {checkInOutModal}
        {lightboxModal}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white p-4 sm:p-6 font-sans space-y-4 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between gap-3 pt-1 pb-3">
        <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui("Working Outside")}</h1>
        <Button type="button" variant="outline" size="sm" onClick={loadData} disabled={loading} aria-busy={loading}
          title={$ui("Sync / Refresh")} className="shrink-0 sm:hidden">
          <AppIcon aria-hidden="true" className={`ri-refresh-line size-4 ${loading ? "animate-spin" : ""}`} />
          {$ui("Sync")}
        </Button>
      </div>

      {activeOutsideRecord && <OutsideWorkActiveBanner activeRecord={activeOutsideRecord} />}

      {/* The backend syncs outside-work sessions with daily attendance. */}
      <section aria-label={$ui("Working Outside")} className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">
            <AppIcon className="ri-map-pin-time-line size-5" />
          </span>
          <div className="min-w-0 space-y-1">
          <h2 className="text-sm font-medium text-foreground">{$ui("Check In")} / {$ui("Check Out")}</h2>
        <p className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {$ui("Checked in at the office? Check out here with your location, reason and evidence to finish your workday.")}
        </p>
          </div>
        </div>
        <div className="w-full shrink-0 border-t border-border pt-3 sm:w-auto sm:border-0 sm:pt-0">
        <WorkingOutsideCheckInActions
          checkoutContext={checkoutContext}
          loading={loading}
          separateMobileButtons
          activeRecord={activeOutsideRecord}
          employeeName={myEmployee ? formatKhmerFullName(myEmployee) : ""}
          employeeCode={myEmployee?.employee_code ?? null}
          onRefresh={loadData}
        />
        </div>
        </div>
      </section>

      {/* Filter Bar with Search, Cloud Sync, Excel Export, Dropdowns, and Custom Date Range */}
      <WorkingOutsideFilterBar
        search={searchQuery}
        onSearchChange={setSearchQuery}
        selectedType={selectedType}
        onTypeChange={setSelectedType}
        missionTypes={workTypes}
        selectedFilter={selectedFilter}
        onFilterChange={setSelectedFilter}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        dateRange={dateRange}
        onDateRangeChange={handleDateRangePreset}
        onExportExcel={handleExportExcel}
        onRefresh={loadData}
      />

      {loading ? (
        <RecordsTableSkeleton columns={10} />
      ) : (
        <OutsideWorkTableView
          records={filteredRecords}
          onSelectRecord={(r) => setSelectedRecord(r)}
          onCheckOut={(r) => setCheckInOutTask({ task: r, mode: "check_out" })}
          onDeleteRecord={handleDelete}
          canManage={!isSupervisorOnly || Boolean(myEmployee)}
        />
      )}

      {checkInOutModal}
      {lightboxModal}
    </div>
  );
}
