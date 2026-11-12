import { memo } from "react";
import type { BranchDrawerHeroProps } from "./types";

export const BranchDrawerHero = memo(function BranchDrawerHero({
  branch,
  deptGroups,
  canManageThisBranch,
  isAdmin,
  onOpenEditModal,
  onDeleteBranch,
  onClose,
}: BranchDrawerHeroProps) {
  return (
    <div className="bg-gradient-to-br from-[#253C7D] to-[#29ABE2] p-6 text-white shrink-0">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          {branch.logo_url && (
            <div className="w-12 h-12 rounded-xl bg-white p-1 shadow-sm shrink-0 flex items-center justify-center overflow-hidden">
              <img src={branch.logo_url} alt={branch.name} className="max-h-full max-w-full object-contain" />
            </div>
          )}
          <div>
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 capitalize">
              {branch.status}
            </span>
            <h2 className="text-lg font-bold mt-1.5 leading-tight">{branch.name}</h2>
            {branch.company_name && branch.company_name !== branch.name && (
              <p className="text-white/80 text-[12px] font-medium">{branch.company_name}</p>
            )}
            <p className="text-white/70 text-[12px] mt-1 flex items-center gap-1.5">
              <i className="ri-map-pin-line" />
              {branch.location}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canManageThisBranch && (
            <button
              type="button"
              onClick={() => onOpenEditModal(branch)}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 transition-colors cursor-pointer"
              title="Edit BU & Profile"
            >
              <i className="ri-edit-line text-white text-sm" />
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onDeleteBranch(branch)}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-red-500/80 transition-colors cursor-pointer"
              title="Delete BU"
            >
              <i className="ri-delete-bin-line text-white text-sm" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/20 hover:bg-white/30 transition-colors cursor-pointer"
          >
            <i className="ri-close-line text-white" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mt-5">
        <div className="bg-white/10 rounded-lg p-2.5 text-center">
          <p className="text-lg font-bold">{branch.employee_count}</p>
          <p className="text-[10px] text-white/70 mt-0.5">Employees</p>
        </div>
        <div className="bg-white/10 rounded-lg p-2.5 text-center">
          <p className="text-lg font-bold">{Object.keys(deptGroups).length}</p>
          <p className="text-[10px] text-white/70 mt-0.5">Departments</p>
        </div>
        <div className="bg-white/10 rounded-lg p-2.5 text-center">
          <p className="text-[12px] font-bold leading-tight">
            {new Date(branch.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
          </p>
          <p className="text-[10px] text-white/70 mt-0.5">Est.</p>
        </div>
      </div>
    </div>
  );
});
