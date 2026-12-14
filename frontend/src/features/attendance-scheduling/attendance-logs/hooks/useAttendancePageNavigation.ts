import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { uiText as appUiText } from "@/i18n/ui-text";
import { toast } from "@/components/Toast";

const MAIN_TAB_ORDER = ["attendance", "attendance-schedule", "schedule-templates", "shifts", "working-hours"] as const;
type AttendanceMainTab = (typeof MAIN_TAB_ORDER)[number];
type AttendanceSubView = "records" | "time-requests" | "request" | "request-for" | "request-new" | "request-settings";

interface NavigationPermissions {
  canAttendance: boolean;
  canShifts: boolean;
  canCreateTimeRequest: boolean;
  canAutoApproveTimeRequest?: boolean;
}

export function getMainTabIndex(tab: string): number {
  return Math.max(0, MAIN_TAB_ORDER.indexOf(tab as AttendanceMainTab));
}

function resolveMainTab(rawTab: string | null, canAttendance: boolean, canShifts: boolean): AttendanceMainTab {
  const requestedTab = MAIN_TAB_ORDER.find((tab) => tab === rawTab) || "attendance";
  if (requestedTab === "attendance" && !canAttendance && canShifts) return "attendance-schedule";
  if (requestedTab !== "attendance" && !canShifts && canAttendance) return "attendance";
  return requestedTab;
}

function isRequestForm(view: string): boolean {
  return view === "request" || view === "request-for" || view === "request-new";
}

function isSubView(view: unknown): view is AttendanceSubView {
  return view === "request-settings" || view === "records" || view === "time-requests" || view === "request" || view === "request-for" || view === "request-new";
}

export function useAttendancePageNavigation({ canAttendance, canShifts, canCreateTimeRequest, canAutoApproveTimeRequest = false }: NavigationPermissions) {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeMainTab = resolveMainTab(searchParams.get("tab"), canAttendance, canShifts);
  const tabIdx = getMainTabIndex(activeMainTab);
  const prevTabIdxRef = useRef(tabIdx);
  const [slideDirection, setSlideDirection] = useState<"next" | "prev">("next");
  const [isTimeRequestDetailOpen, setIsTimeRequestDetailOpen] = useState(false);

  useEffect(() => {
    if (tabIdx > prevTabIdxRef.current) {
      setSlideDirection("next");
    } else if (tabIdx < prevTabIdxRef.current) {
      setSlideDirection("prev");
    }
    prevTabIdxRef.current = tabIdx;
  }, [tabIdx]);

  const viewParam = searchParams.get("view");
  const requestedSubView = isSubView(viewParam) ? viewParam : "records";
  const requiresSuperAdmin = requestedSubView === "request-settings" || requestedSubView === "request-new";
  const activeSubView = (requiresSuperAdmin && !canAutoApproveTimeRequest) || (isRequestForm(requestedSubView) && !canCreateTimeRequest)
    ? "time-requests" : requestedSubView;
  const isTimeRequestForm = isRequestForm(activeSubView);

  const handleSelectSubView = useCallback((view: AttendanceSubView) => {
    setIsTimeRequestDetailOpen(false);
    if (view === "request-settings" && !canAutoApproveTimeRequest) return;
    if (isRequestForm(view) && (!canCreateTimeRequest || (view === "request-new" && !canAutoApproveTimeRequest))) {
      toast(appUiText("Access Denied"), appUiText("Employees cannot create Time Requests. Please contact HR."), "error");
      return;
    }
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (view !== "records") {
        next.set("view", view);
        next.delete("tab");
      } else {
        next.delete("view");
      }
      return next;
    });
  }, [setSearchParams, canCreateTimeRequest, canAutoApproveTimeRequest]);

  useEffect(() => {
    const handleNavEvent = (event: Event) => {
      const targetView = (event as CustomEvent<unknown>).detail || new URLSearchParams(window.location.search).get("view") || "records";
      if (isSubView(targetView)) handleSelectSubView(targetView);
    };
    window.addEventListener("navigate-attendance-view", handleNavEvent);
    return () => window.removeEventListener("navigate-attendance-view", handleNavEvent);
  }, [handleSelectSubView]);

  const handleTabChange = useCallback((tab: AttendanceMainTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (tab === "attendance") {
        next.delete("tab");
      } else {
        next.set("tab", tab);
      }
      return next;
    });
  }, [setSearchParams]);

  return {
    searchParams,
    activeMainTab,
    activeSubView,
    isTimeRequestForm,
    isTimeRequestDetailOpen,
    setIsTimeRequestDetailOpen,
    slideDirection,
    handleSelectSubView,
    handleTabChange,
  };
}
