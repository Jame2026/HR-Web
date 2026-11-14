import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import React, { memo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "@/app/providers/ThemeContext";
import { useBranchScope } from "@/context/BranchContext";
import { DRAWER_GROUPS } from "./constants";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  displayName: string;
  avatarUrl?: string;
  userEmail?: string;
  handleLogout: () => void;
  can: (module: string) => boolean;
  isBranchAdmin?: boolean;
  canOpenRecycleBin: boolean;
}

function getVisibleGroups(can: MobileDrawerProps["can"], canOpenRecycleBin: boolean) {
  const groups = DRAWER_GROUPS.map((group) => ({
    ...group,
    items: group.items
      .map((item) => item.children
        ? { ...item, children: item.children.filter((child) => can(child.module || item.module)) }
        : item)
      .filter((item) => item.children ? item.children.length > 0 : can(item.module)),
  })).filter((group) => group.items.length > 0);

  if (canOpenRecycleBin) {
    const systemGroup = groups.find((group) => group.label === "System");
    if (systemGroup && !systemGroup.items.some((item) => item.path === "/recycle-bin")) {
      systemGroup.items.push({ path: "/recycle-bin", label: "Recycle Bin", icon: "ri-delete-bin-6-line", module: "admin" });
    }
  }
  return groups;
}

const MobileDrawer = memo(function MobileDrawer({
  open, onClose, displayName, avatarUrl, userEmail, handleLogout, can, isBranchAdmin, canOpenRecycleBin,
}: MobileDrawerProps) {
  const $ui = useAppUiText();
  const tx = useUiText();
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { visibleBranches, selectedBranchId, setSelectedBranchId, userBranchName, isSuperAdmin, isHrDivision } = useBranchScope();
  const touchStartX = useRef(0), touchCurrentX = useRef(0), isDragging = useRef(false);
  const [dragX, setDragX] = useState(0);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const initials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
  const displayContact = isPhoneSyntheticEmail(userEmail) ? formatDisplayPhone(syntheticEmailToPhone(userEmail)) : userEmail;

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchCurrentX.current = e.touches[0].clientX;
    isDragging.current = true;
    setDragX(0);
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current) return;
    touchCurrentX.current = e.touches[0].clientX;
    const dx = e.touches[0].clientX - touchStartX.current;
    if (dx > 0) setDragX(dx);
  };
  const handleTouchEnd = () => {
    isDragging.current = false;
    if (touchCurrentX.current - touchStartX.current > 60) {
      setConfirmLogout(false);
      onClose();
    }
    setDragX(0);
  };

  const visibleGroups = getVisibleGroups(can, canOpenRecycleBin);
  const canSwitchBranch = isSuperAdmin || isHrDivision || (isBranchAdmin && visibleBranches.length > 1);

  const handleDrawerClose = () => {
    setConfirmLogout(false);
    onClose();
  };

  return (
    <div className={`lg:hidden fixed inset-0 z-[70] transition-all duration-300 ${open ? "pointer-events-auto" : "pointer-events-none invisible"}`}>
      <button type="button" aria-label={tx("Close menu")} tabIndex={open ? 0 : -1} className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity duration-300 ease-out ${open ? "opacity-100" : "opacity-0"}`} onClick={handleDrawerClose} />
      <div
        className={`fixed top-0 right-0 h-full w-1/2 min-w-[190px] max-w-[55vw] flex flex-col overflow-hidden shadow-[-16px_0_40px_rgba(10,30,80,0.5)] transition-transform duration-300 ease-out bg-gradient-to-b from-[#0B2358]/95 via-[#0F2D6B]/95 to-[#071942]/98 backdrop-blur-2xl text-white border-l border-sky-400/30 ${open ? "translate-x-0" : "translate-x-full"}`}
        style={{
          ...(dragX > 0 ? { transform: `translateX(${dragX}px)`, transition: isDragging.current ? "none" : undefined } : {}),
          paddingTop: "env(safe-area-inset-top, 0px)",
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-sky-400/20 bg-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-7 h-7 rounded-md p-0.5 flex items-center justify-center shadow-sm border border-white/80 shrink-0 overflow-hidden"
              style={{ backgroundColor: "#ffffff" }}
            >
              <img src="/logo-mark.png" alt="HRSystem" className="w-full h-full object-contain block" />
            </div>
            <span className="text-xs font-bold tracking-wide text-white truncate">HRSystem</span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={toggleTheme} className="w-6 h-6 flex items-center justify-center rounded-md text-sky-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer" title={isDark ? $ui("Switch to Light Mode") : $ui("Switch to Dark Mode")}>
              <AppIcon className={isDark ? "ri-sun-line text-xs text-amber-300" : "ri-moon-line text-xs text-sky-200"} />
            </button>
            <button type="button" onClick={handleDrawerClose} className="w-6 h-6 flex items-center justify-center rounded-md text-sky-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer" aria-label={tx("Close")}>
              <AppIcon className="ri-close-line text-sm" />
            </button>
          </div>
        </div>

        {/* Branch / BU Switcher */}
        <div className="px-3 py-2 border-b border-sky-400/20 bg-sky-950/40 text-[11px] text-sky-100">
          {canSwitchBranch && (
            <div className="flex items-center gap-1.5">
              <AppIcon className="ri-building-line text-primary text-xs shrink-0" />
              <select value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="w-full rounded-md px-1.5 py-1 text-[11px] font-semibold bg-sky-900/60 text-white border border-sky-400/30 focus:outline-none cursor-pointer truncate">
                {visibleBranches.length === 0 && <option value="">{$ui("No BU")}</option>}
                {visibleBranches.map((b) => (<option key={b.id} value={b.id}>{b.is_site ? $ui("↳ {{value0}} (Site)", { value0: (b.name) }) : b.name}</option>))}
              </select>
            </div>
          )}
          {!canSwitchBranch && userBranchName && (
            <div className="flex items-center gap-1.5 font-medium text-sky-200 truncate">
              <AppIcon className="ri-building-line text-primary text-xs shrink-0" />
              <span className="truncate">{userBranchName}</span>
            </div>
          )}
        </div>

        {/* Modules Navigation List */}
        <div className="flex-1 overflow-y-auto py-2 space-y-2.5 px-2">
          {visibleGroups.map((group) => (
            <div key={tx(group.label)}>
              <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-sky-300/80 px-2 mb-1 block">{tx(group.label)}</span>
              <div className="space-y-1">
                {group.items.map((raw) => {
                  const item = raw.children?.length === 1 ? { ...raw.children[0], module: raw.children[0].module || raw.module } : raw;
                  const hasChildren = item.children && item.children.length > 1;
                  const isActive = location.pathname === item.path;
                  const isWorkingOutsideFlow = location.pathname === "/working-outside/create" || location.pathname === "/working-outside/request";

                  if (hasChildren) {
                    return (
                      <div key={item.path} className="space-y-0.5">
                        <div className="flex items-center gap-2 px-2.5 py-1 text-[11px] font-bold text-sky-200/90">
                          <AppIcon className={`${item.icon} text-xs w-4 h-4 flex items-center justify-center shrink-0 text-primary`} />
                          <span className="truncate">{tx(item.label)}</span>
                        </div>
                        <div className="pl-3 space-y-0.5">
                          {item.children!.map((child) => {
                            const [cPath, cQuery] = child.path.split("?");
                            const isChildActive =
                              (cPath === "/missions" && cQuery === "tab=working-outside" && isWorkingOutsideFlow) ||
                              (location.pathname === cPath &&
                                (cQuery ? location.search === `?${cQuery}` : (!location.search || location.search === "")));
                            return (
                              <Link
                                key={child.path}
                                to={child.path}
                                onClick={handleDrawerClose}
                                className={`flex items-center gap-2 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all ${
                                  isChildActive
                                    ? "bg-white/20 text-white font-bold border border-white/30"
                                    : "text-sky-100/70 hover:bg-white/10 hover:text-white"
                                }`}
                              >
                                <AppIcon className={`${child.icon} text-xs`} />
                                <span className="truncate">{tx(child.label)}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={handleDrawerClose}
                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium transition-all ${
                        isActive
                          ? "bg-white/20 text-white font-bold border border-white/30 shadow-[inset_0_1px_2px_rgba(255,255,255,0.3),0_2px_8px_rgba(41,171,226,0.35)]"
                          : "text-sky-100/80 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <AppIcon className={`${item.icon} text-sm w-4 h-4 flex items-center justify-center shrink-0 ${isActive ? "text-primary" : "text-sky-300/80"}`} />
                      <span className="truncate">{tx(item.label)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* User Profile Footer / In-Place Confirmation (Zero overlap) */}
        <div className="shrink-0 border-t border-sky-400/20 bg-sky-950/80 backdrop-blur-md px-3 py-2.5 min-h-[52px] flex items-center justify-center">
          {confirmLogout ? (
            <div className="w-full flex flex-col items-center animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between w-full mb-1.5 px-0.5">
                <span className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                  <AppIcon className="ri-logout-box-r-line text-xs" />{tx("Sign Out?")}</span>
                <button type="button" onClick={() => setConfirmLogout(false)} className="text-[10px] text-sky-300/70 hover:text-white cursor-pointer">
                  <AppIcon className="ri-close-line text-sm" />
                </button>
              </div>
              <div className="flex items-center gap-2 w-full">
                <button type="button" onClick={() => setConfirmLogout(false)} className="flex-1 py-1 px-1.5 rounded-md border border-sky-400/30 bg-white/10 text-[10px] font-medium text-sky-100 hover:bg-white/20 transition-colors cursor-pointer text-center">{tx("Cancel")}</button>
                <button type="button" onClick={() => { setConfirmLogout(false); onClose(); handleLogout(); }} className="flex-1 py-1 px-1.5 rounded-md bg-gradient-to-r from-rose-500 to-red-600 text-white text-[10px] font-bold shadow-sm shadow-rose-950/50 hover:from-rose-600 hover:to-red-700 transition-all cursor-pointer text-center whitespace-nowrap">{tx("Log Out")}</button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1.5 w-full">
              <Link to="/profile" onClick={handleDrawerClose} className="flex items-center gap-2 min-w-0 flex-1 group">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="w-7 h-7 rounded-lg object-cover shrink-0 ring-1 ring-sky-300/40" />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-primary-foreground text-[10px] font-bold shrink-0">{initials}</div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold truncate text-white group-hover:text-sky-300 transition-colors">{displayName}</p>
                  <p className="text-[9.5px] text-sky-300/70 truncate leading-tight">{displayContact}</p>
                </div>
              </Link>
              <button type="button" onClick={() => setConfirmLogout(true)} className="w-6 h-6 flex items-center justify-center rounded-md text-sky-200 hover:text-rose-400 hover:bg-rose-500/20 cursor-pointer transition-colors shrink-0" title={tx("Sign out")}>
                <AppIcon className="ri-logout-box-r-line text-xs" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default MobileDrawer;
