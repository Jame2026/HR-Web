import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUnityApps } from "./hooks/useUnityApps";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { UnityStatsCards } from "./components/UnityStatsCards";
import { UnityAppDirectory } from "./components/UnityAppDirectory";
import { UnityActivityFeed } from "./components/UnityActivityFeed";
import { UnityCostBreakdown } from "./components/UnityCostBreakdown";
import AppDetailPanel from "./components/AppDetailPanel";

export default function UnityApps() {
  const $ui = useAppUiText();
  const {
    apps,
    accesses,
    usageLogs,
    employees,
    loading,
    selectedApp,
    setSelectedApp,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    searchTerm,
    setSearchTerm,
    activeTab,
    setActiveTab,
    categories,
    filteredApps,
    getAccessCount,
    getUsageCount,
    getTodayMinutes,
    totalMonthlyCost,
    activeApps,
    totalUsers,
    todayEvents,
    loadAll,
  } = useUnityApps();

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  return (
    <div className="p-3 sm:p-4 lg:p-5 min-h-screen bg-[#F8F9FB] dark:bg-[#0b0f19]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#1A1A1A]">{$ui("Unity Apps")}</h1>
          <p className="text-[13px] text-muted-foreground mt-1">{$ui("Integrated workplace apps &mdash; manage access, track usage, control costs")}</p>
        </div>
      </div>

      <UnityStatsCards
        activeApps={activeApps}
        totalUsers={totalUsers}
        todayEvents={todayEvents}
        totalMonthlyCost={totalMonthlyCost}
      />

      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-xl w-fit max-w-full overflow-x-auto">
        {[
          { key: "directory", label: "App Directory" },
          { key: "activity", label: "Live Activity" },
          { key: "costs", label: "Cost Breakdown" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key as typeof activeTab)}
            className={`px-4 py-2 rounded-lg text-[12px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === t.key ? "bg-white text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {$ui(t.label)}
          </button>
        ))}
      </div>

      {activeTab === "directory" && (
        <UnityAppDirectory
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          categories={categories}
          filteredApps={filteredApps}
          getAccessCount={getAccessCount}
          getUsageCount={getUsageCount}
          getTodayMinutes={getTodayMinutes}
          onSelectApp={setSelectedApp}
        />
      )}

      {activeTab === "activity" && (
        <UnityActivityFeed usageLogs={usageLogs} />
      )}

      {activeTab === "costs" && (
        <UnityCostBreakdown apps={apps} totalMonthlyCost={totalMonthlyCost} />
      )}

      {selectedApp && (
        <AppDetailPanel
          app={selectedApp}
          accesses={accesses}
          usageLogs={usageLogs}
          employees={employees}
          onClose={() => setSelectedApp(null)}
          onRefresh={loadAll}
        />
      )}
    </div>
  );
}
