/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface SidebarContextType {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  toggle: () => void;
}

const SidebarContext = createContext<SidebarContextType>({
  collapsed: true,
  setCollapsed: () => {},
  toggle: () => {},
});

const STORAGE_KEY = "hrsystem-sidebar-collapsed";

/** Rail widths used by `.workspace-sidebar`; overlays on top of the page must match. */
export const SIDEBAR_WIDTH = { collapsed: 72, expanded: 280 } as const;

/** The sidebar is hidden below this width (see `.desktop-sidebar` breakpoints). */
export const SIDEBAR_BREAKPOINT = 768;

function getInitialCollapsed(): boolean {
  if (typeof window === "undefined") return true;
  const saved = window.localStorage.getItem(STORAGE_KEY);
  return saved === null ? true : saved === "1";
}

export function useSidebar() {
  return useContext(SidebarContext);
}

export function SidebarProvider({ children }: Readonly<{ children: ReactNode }>) {
  // Remembers the user's expand/collapse choice across reloads instead of
  // always resetting to collapsed — one less click every session.
  const [isCollapsed, setIsCollapsed] = useState(getInitialCollapsed);

  const setCollapsed = useCallback((v: boolean) => {
    setIsCollapsed(v);
    window.localStorage.setItem(STORAGE_KEY, v ? "1" : "0");
  }, []);
  const toggle = useCallback(() => setCollapsed(!isCollapsed), [isCollapsed, setCollapsed]);
  const value = useMemo(() => ({ collapsed: isCollapsed, setCollapsed, toggle }), [isCollapsed, setCollapsed, toggle]);

  return (
    <SidebarContext.Provider value={value}>
      {children}
    </SidebarContext.Provider>
  );
}
