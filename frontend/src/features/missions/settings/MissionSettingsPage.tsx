import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Link, useNavigate } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { canManageMissionSettings } from "../utils/missionSettingsAccess";
import { useMissionSettings } from "../hooks/useMissionSettings";
import { MissionTypeTable } from "./components/MissionTypeTable";
import { MissionTypeFormModal } from "./components/MissionTypeFormModal";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

function getStatusFilterLabel(statusFilter: string, $ui: (key: string) => string) {
  if (statusFilter === "all") return $ui("Status");
  if (statusFilter === "active") return $ui("Active");
  return $ui("Disabled");
}

export default function MissionSettingsPage() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { role, loading: permsLoading } = usePermissions();

  const {
    filteredTypes,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    modalOpen,
    setModalOpen,
    editingType,
    code,
    setCode,
    name,
    setName,
    remark,
    setRemark,
    status,
    setStatus,
    handleOpenAdd,
    handleOpenEdit,
    handleSave,
    handleToggleStatus,
    handleDelete,
  } = useMissionSettings();

  if (permsLoading) return <p role="status" className="p-6 text-sm text-muted-foreground">{$ui("Loading...")}</p>;

  if (!canManageMissionSettings(role)) {
    return (
      <div className="min-h-screen bg-background p-3 sm:p-4 lg:p-5 font-sans">
        <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
          <i className="ri-shield-keyhole-line text-3xl text-destructive" aria-hidden="true" />
          <h3 className="text-base font-bold text-foreground">{$ui("Permission Denied")}</h3>
          <p className="text-xs text-muted-foreground">
            {$ui("Only Administrators have permission to modify mission settings.")}
          </p>
          <Button asChild size="sm">
            <Link to="/missions">{$ui("Back to Missions")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const hasActiveFilters = Boolean(search.trim() || statusFilter !== "all");

  return (
    <div className="min-h-screen w-full space-y-5 bg-background p-3 sm:p-4 lg:p-5 font-sans">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <h1 className="text-sm font-bold uppercase tracking-wider text-primary">
          {$ui("MISSION TYPE INFO")}
        </h1>

        <div className="flex items-center gap-2.5">
          <Button type="button" size="sm" onClick={handleOpenAdd}>
            <AppIcon className="ri-add-circle-line size-4" />
            <span>{$ui("Add More Mission Type")}</span>
          </Button>

          <Button type="button" variant="outline" size="sm" onClick={() => navigate("/missions")}>
            <AppIcon className="ri-arrow-left-line size-4" />
            <span>{$ui("Back")}</span>
          </Button>
        </div>
      </div>

      {/* Filter Bar with Search + Status dropdown */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <i
            aria-hidden="true"
            className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={$ui("Search...")}
            placeholder={$ui("Search...")}
            className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={$ui("Status")}
                className="flex h-10 min-w-[140px] shrink-0 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-card px-3.5 text-[13px] font-medium text-foreground transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:border-primary/40 data-[state=open]:bg-accent/50"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  {statusFilter !== "all" && (
                    <span
                      aria-hidden="true"
                      className={`size-2 shrink-0 rounded-full ${
                        statusFilter === "active" ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                  )}
                  <span>{getStatusFilterLabel(statusFilter, $ui)}</span>
                </span>
                <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={6}
              className="z-[60] min-w-[180px] rounded-lg border border-border bg-card p-1 shadow-lg"
            >
              <DropdownMenuRadioGroup value={statusFilter} onValueChange={setStatusFilter}>
                <DropdownMenuRadioItem value="all" className="rounded-md text-[13px]">
                  {$ui("All Status")}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="active" className="rounded-md text-[13px]">
                  <span aria-hidden="true" className="mr-2 inline-block size-2 shrink-0 rounded-full bg-emerald-500" />
                  {$ui("Active")}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="disabled" className="rounded-md text-[13px]">
                  <span aria-hidden="true" className="mr-2 inline-block size-2 shrink-0 rounded-full bg-rose-500" />
                  {$ui("Disabled")}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="h-10 shrink-0 cursor-pointer rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {$ui("Clear filters")}
            </button>
          )}
        </div>
      </div>

      {/* Mission Types Table */}
      <MissionTypeTable
        types={filteredTypes}
        onEdit={handleOpenEdit}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDelete}
      />

      {/* Modal Dialog */}
      <MissionTypeFormModal
        isOpen={modalOpen}
        editingType={editingType}
        code={code}
        setCode={setCode}
        name={name}
        setName={setName}
        remark={remark}
        setRemark={setRemark}
        status={status}
        setStatus={setStatus}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
