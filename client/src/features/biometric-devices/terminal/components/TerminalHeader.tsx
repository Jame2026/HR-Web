import type { TerminalDevice, ClockLocation, TerminalEmployee } from "../types";

interface TerminalHeaderProps {
  devices: TerminalDevice[];
  locations: ClockLocation[];
  employees: TerminalEmployee[];
  branches: { id: string; name: string }[];
  selectedBranchId: string;
  setSelectedBranchId: (id: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  onOpenAddDevice: () => void;
  onRefresh: () => void;
  loading: boolean;
}

export function TerminalHeader({
  devices,
  locations,
  employees,
  branches,
  selectedBranchId,
  setSelectedBranchId,
  searchTerm,
  setSearchTerm,
  onOpenAddDevice,
  onRefresh,
  loading,
}: TerminalHeaderProps) {
  const onlineDevicesCount = devices.filter((d) => d.status === "online").length;
  const enrolledEmployeesCount = employees.filter((e) => Boolean(e.biometric_user_id)).length;

  return (
    <div className="space-y-3 rounded-xl border border-gray-200/90 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:space-y-4 sm:p-6">
      {/* Title & Stats */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#253C7D] to-[#1E40AF] dark:from-slate-800 dark:to-slate-700 text-white flex items-center justify-center shadow-xs">
              <i className="ri-calculator-line text-lg" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white tracking-tight">
                  Terminal
                </h1>
                <span className="bg-blue-50 dark:bg-blue-950/60 text-[#253C7D] dark:text-sky-300 border border-blue-200/60 dark:border-blue-800/60 text-[10px] font-semibold px-1.5 py-0.2 rounded-full">
                  ZKTeco & Cloud Push
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-slate-400">
                Manage biometric punch machines, clock locations, user enrollments & migration
              </p>
            </div>
          </div>
        </div>

        {/* Action button */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh data"
            className="px-2.5 py-1 text-xs font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700 rounded-md shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddDevice}
            className="px-3 py-1 text-xs font-semibold text-white bg-[#253C7D] hover:bg-[#1E3166] dark:bg-[#29ABE2] dark:hover:bg-[#2092c4] dark:text-slate-950 rounded-md shadow-2xs transition-all duration-150 flex items-center gap-1.5 cursor-pointer"
          >
            <i className="ri-add-line text-sm font-bold" />
            <span>Register Device</span>
          </button>
        </div>
      </div>

      {/* Stats Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5">
        <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Terminals</span>
            <div className="w-5 h-5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#253C7D] dark:text-[#29ABE2] flex items-center justify-center">
              <i className="ri-device-line text-[11px]" />
            </div>
          </div>
          <p className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mt-0.5">{devices.length}</p>
          <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">
            <span className="text-emerald-600 font-semibold">{onlineDevicesCount} online</span> · {devices.length - onlineDevicesCount} offline
          </p>
        </div>

        <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Clock Locations</span>
            <div className="w-5 h-5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <i className="ri-map-pin-2-line text-[11px]" />
            </div>
          </div>
          <p className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mt-0.5">{locations.length}</p>
          <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">Geofenced punch sites</p>
        </div>

        <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Enrolled Users</span>
            <div className="w-5 h-5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <i className="ri-user-shared-line text-[11px]" />
            </div>
          </div>
          <p className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mt-0.5">{enrolledEmployeesCount}</p>
          <p className="text-[10px] text-gray-400 mt-0.5 leading-tight">Biometric PIN configured</p>
        </div>

        <div className="px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-100 dark:border-slate-800 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-gray-500 dark:text-slate-400">Cloud ADMS</span>
            <div className="w-5 h-5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <i className="ri-cloud-line text-[11px]" />
            </div>
          </div>
          <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate">Active (443)</p>
          <p className="text-[10px] text-emerald-600 font-semibold mt-0.5 leading-tight">Auto-push ready</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg border border-gray-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search terminals, serial, IP, location..."
              className="w-full pl-8 pr-2.5 py-1 text-xs rounded-md border border-gray-200 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-800 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#253C7D] dark:focus:ring-[#29ABE2]"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
              >
                <i className="ri-close-line" />
              </button>
            )}
          </div>
        </div>

        {/* Branch selector */}
        {branches.length > 0 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-gray-500 dark:text-slate-400 font-medium hidden sm:inline">
              BU:
            </span>
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="text-xs px-2 py-1 rounded-md border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 dark:text-white font-medium focus:outline-none focus:ring-1 focus:ring-[#253C7D] cursor-pointer"
            >
              <option value="all">All BUs ({devices.length})</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
}

