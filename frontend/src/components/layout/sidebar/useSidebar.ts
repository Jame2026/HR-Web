import { createContext, useContext } from "react";

interface SidebarContextType {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  toggle: () => void;
}

export const SidebarContext = createContext<SidebarContextType>({
  collapsed: true,
  setCollapsed: () => {},
  toggle: () => {},
});

export const SIDEBAR_WIDTH = { collapsed: 0, expanded: 236 } as const;

export const SIDEBAR_BREAKPOINT = 768;

export function useSidebar() {
  return useContext(SidebarContext);
}
