import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { NotificationsHeader } from "./components/NotificationsHeader";
import { NotificationsFilterBar } from "./components/NotificationsFilterBar";
import { NotificationsGroupList } from "./components/NotificationsGroupList";
import { NotificationsEmptyState } from "./components/NotificationsEmptyState";
import { MobileNotificationsView } from "./components/MobileNotificationsView";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useNotifications } from "./hooks/useNotifications";

export default function Notifications() {
  const {
    loading,
    permLoading,
    realtimeEnabled,
    unreadCount,
    search,
    setSearchQuery,
    groups,
    filtersActive,
    resetFilters,
    loadNotifications,
    markRead,
    markAllRead,
    deleteNotification,
    openNotification,
    isNavigable,
    isPartnerBranchBlocked,
    userBranchName,
    userBranchId,
    filtered,
  } = useNotifications();

  if (loading || permLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] dark:bg-slate-900">
        <PageLoadingSkeleton />
      </div>
    );
  }

  if (isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] p-3 sm:p-4 lg:p-5 font-sans">
        <NotificationsHeader
          realtimeEnabled={false}
          unreadCount={0}
          onRefresh={() => {}}
          onMarkAllRead={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="Notifications & Alerts"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  return (
    <>
      {/* ── Mobile View: Clean iOS/Android style matching Mockup (< md) ── */}
      <div className="block md:hidden">
        <MobileNotificationsView
          notifications={filtered}
          unreadCount={unreadCount}
          onRefresh={loadNotifications}
          onMarkAllRead={markAllRead}
          onMarkRead={markRead}
          onDeleteNotification={deleteNotification}
          onOpenNotification={openNotification}
          isNavigable={isNavigable}
        />
      </div>

      {/* ── Desktop View (>= md) ── */}
      <div className="hidden md:block min-h-screen bg-[#F8F9FB] p-3 sm:p-4 lg:p-5 font-sans">
        {/* Header */}
        <NotificationsHeader
          realtimeEnabled={realtimeEnabled}
          unreadCount={unreadCount}
          onRefresh={loadNotifications}
          onMarkAllRead={markAllRead}
        />

        {/* Filters & Search Bar */}
        <NotificationsFilterBar
          search={search}
          setSearch={setSearchQuery}
        />

        {/* Chronological Notifications List */}
        <NotificationsGroupList
          groups={groups}
          isNavigable={isNavigable}
          onOpenNotification={openNotification}
          onMarkRead={markRead}
          onDeleteNotification={deleteNotification}
        />

        {/* Empty State */}
        {groups.length === 0 && (
          <NotificationsEmptyState
            filtersActive={filtersActive}
            onResetFilters={resetFilters}
          />
        )}
      </div>
    </>
  );
}
