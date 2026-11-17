import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useAnnouncements } from "./hooks/useAnnouncements";
import { AnnouncementHeader } from "./components/AnnouncementHeader";
import { FilterBar } from "./components/FilterBar";
import { AnnouncementCardsView } from "./components/AnnouncementCardsView";
import { AnnouncementTableView } from "./components/AnnouncementTableView";
import { Pagination } from "./components/Pagination";
import { AnnouncementDrawer } from "./components/AnnouncementDrawer";
import { AnnouncementComposerModal } from "./components/AnnouncementComposerModal";
import { MobileAnnouncementsView } from "./components/MobileAnnouncementsView";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";

export default function Announcements() {
  const $ui = useAppUiText();
  const {
    canManage, isSuperAdmin, userBranchName, userBranchId,
    selectedId, setSelectedId, selectedItem,
    showCreateModal, setShowCreateModal, editingId, setEditingId,
    composerMode, setComposerMode, form, setForm,
    data, mutations, filters, openCreateModal, openEditModal, handleFormSubmit,
  } = useAnnouncements();

  if (data.loading && data.announcements.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background dark:bg-slate-900">
        <div className="w-9 h-9 border-3 border-primary border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-xs font-semibold text-muted-foreground">{$ui("Loading company announcements...")}</p>
      </div>
    );
  }

  if (data.isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-background p-5 font-sans dark:bg-slate-900 sm:p-7 lg:p-8">
        <AnnouncementHeader canManage={false} onOpenCreateModal={() => {}} />
        <PartnerBranchPrivacyShield moduleName="Announcements & Bulletins" userBranchName={userBranchName} hasNoBranch={!userBranchId} />
      </div>
    );
  }

  return (
    <>
      <div className="block md:hidden">
        <MobileAnnouncementsView
          announcements={filters.filtered}
          canManage={canManage}
          timeAgo={filters.timeAgo}
          onOpen={mutations.openAnnouncement}
          onOpenCreateModal={openCreateModal}
          onOpenEditModal={openEditModal}
          onTogglePin={mutations.handleTogglePin}
          onCopyLink={filters.handleCopyLink}
          onDelete={mutations.deleteAnnouncement}
        />
      </div>

      <div className="hidden min-h-screen bg-[#f8f9fc] p-6 font-sans dark:bg-background md:block lg:p-8">
        <AnnouncementHeader canManage={canManage} onOpenCreateModal={openCreateModal} />

        <FilterBar
          announcements={data.announcements}
          mainTab={filters.mainTab}
          setMainTab={filters.setMainTab}
          urgentCount={data.urgentCount}
          pinnedCount={data.pinnedCount}
          searchTerm={filters.searchTerm}
          setSearchTerm={filters.setSearchTerm}
          filterCat={filters.filterCat}
          setFilterCat={filters.setFilterCat}
          filterPriority={filters.filterPriority}
          setFilterPriority={filters.setFilterPriority}
          filterAudience={filters.filterAudience}
          setFilterAudience={filters.setFilterAudience}
          viewMode={filters.viewMode}
          setViewMode={filters.setViewMode}
          onFilterChange={() => filters.setPage(1)}
        />

        <section className={filters.viewMode === "table" ? "overflow-hidden rounded-lg border border-border/70 bg-card" : "space-y-4"} aria-label={$ui("Announcements")}>
        {filters.filtered.length === 0 ? (
          <div className="bg-card py-20 text-center">
            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-muted text-2xl text-muted-foreground">
              <i className="ri-megaphone-line" />
            </div>
            <h3 className="text-base font-semibold text-foreground">{$ui("No Announcements Found")}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{$ui("No announcements match your selected tab, category filter, priority, or search term.")}</p>
            {canManage && (
              <button type="button" onClick={openCreateModal} className="mt-5 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90">
                {$ui("New Announcement")}
              </button>
            )}
          </div>
        ) : filters.viewMode === "cards" ? (
          <AnnouncementCardsView
            announcements={filters.pagedAnnouncements}
            selectedId={selectedId}
            canManage={canManage}
            mustAcceptUrgentAnnouncements={data.mustAcceptUrgentAnnouncements}
            acceptedUrgentIds={data.acceptedUrgentIds}
            timeAgo={filters.timeAgo}
            onOpen={mutations.openAnnouncement}
            onTogglePin={mutations.handleTogglePin}
            onCopyLink={filters.handleCopyLink}
          />
        ) : (
          <AnnouncementTableView
            announcements={filters.pagedAnnouncements}
            canManage={canManage}
            onOpen={mutations.openAnnouncement}
            onCopyLink={filters.handleCopyLink}
            onOpenEditModal={openEditModal}
            onDeleteAnnouncement={mutations.deleteAnnouncement}
          />
        )}

        <Pagination
          totalCount={filters.filtered.length}
          pageSize={filters.pageSize}
          setPageSize={filters.setPageSize}
          page={filters.page}
          setPage={filters.setPage}
          totalPages={filters.totalPages}
        />
        </section>
      </div>

      <AnnouncementDrawer
        selectedItem={selectedItem}
        onClose={() => setSelectedId(null)}
        canManage={canManage}
        mustAcceptUrgentAnnouncements={data.mustAcceptUrgentAnnouncements}
        acceptedUrgentIds={data.acceptedUrgentIds}
        acceptingUrgent={mutations.acceptingUrgent}
        acceptUrgentError={mutations.acceptUrgentError}
        timeAgo={filters.timeAgo}
        onAcceptUrgent={mutations.acceptUrgentAnnouncement}
        onTogglePin={mutations.handleTogglePin}
        onCopyLink={filters.handleCopyLink}
        onOpenEditModal={openEditModal}
        onDeleteAnnouncement={mutations.deleteAnnouncement}
      />

      <AnnouncementComposerModal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setEditingId(null); }}
        editingId={editingId}
        form={form}
        setForm={setForm}
        submitting={mutations.submitting}
        composerMode={composerMode}
        setComposerMode={setComposerMode}
        onSubmit={handleFormSubmit}
        isSuperAdmin={isSuperAdmin}
        userBranchName={userBranchName}
        userBranchId={userBranchId}
      />
    </>
  );
}
