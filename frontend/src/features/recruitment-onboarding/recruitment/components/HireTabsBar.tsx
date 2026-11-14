import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useRef, useState, useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { HireTab } from "../types";

interface HireTabsBarProps {
  activeTab?: HireTab;
  setActiveTab?: (tab: HireTab) => void;
  tab?: HireTab;
  setTab?: (tab: HireTab) => void;
  jobsCount: number;
  candidatesCount: number;
  interviewsCount: number;
  requestsCount?: number;
  pendingRequestsCount?: number;
  actionsCount?: number;
  offersCount?: number;
  isHrDivisionScope?: boolean;
  isChairman?: boolean;
}

export const HireTabsBar = memo(function HireTabsBar({
  activeTab,
  setActiveTab,
  tab,
  setTab,
  jobsCount,
  candidatesCount,
  interviewsCount,
  requestsCount,
  pendingRequestsCount = 0,
  actionsCount = 0,
  offersCount = 0,
  isHrDivisionScope = true,
}: HireTabsBarProps) {
  const $ui = useAppUiText();
  const currentTab = activeTab || tab || "requests";
  const { t } = useTranslation();
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const tabButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });

  const handleSelectTab = (tKey: HireTab) => {
    if (setActiveTab) setActiveTab(tKey);
    else if (setTab) setTab(tKey);
  };

  const totalReqCount = requestsCount ?? pendingRequestsCount ?? 0;

  const tabs: Array<{
    key: HireTab;
    label: string;
    icon: string;
    count: number | null;
    isBadge?: boolean;
    highlight?: boolean;
  }> = useMemo(
    () => [
      ...(isHrDivisionScope
        ? [
            {
              key: "actions" as HireTab,
              label: t("recruitment.tab.actions"),
              icon: "ri-checkbox-circle-line",
              count: actionsCount,
              isBadge: true,
              highlight: true,
            },
          ]
        : []),
      { key: "requests" as HireTab, label: t("recruitment.tab.requests"), icon: "ri-file-list-3-line", count: totalReqCount, isBadge: true },
      { key: "jobs" as HireTab, label: t("recruitment.tab.jobs"), icon: "ri-briefcase-line", count: jobsCount },
      { key: "candidates" as HireTab, label: t("recruitment.tab.candidates"), icon: "ri-user-search-line", count: candidatesCount },
      { key: "interviews" as HireTab, label: t("recruitment.tab.interviews"), icon: "ri-calendar-todo-line", count: interviewsCount },
      { key: "offers" as HireTab, label: t("recruitment.tab.offers"), icon: "ri-mail-check-line", count: offersCount, isBadge: true },
      { key: "pipeline" as HireTab, label: t("recruitment.tab.pipeline"), icon: "ri-kanban-view", count: null },
    ],
    [t, isHrDivisionScope, actionsCount, totalReqCount, jobsCount, candidatesCount, interviewsCount, offersCount]
  );

  useEffect(() => {
    const el = tabButtonRefs.current.get(currentTab);
    if (el) {
      setIndicator({
        left: el.offsetLeft,
        width: el.offsetWidth,
        ready: true,
      });
    }
  }, [currentTab, tabs]);

  return (
    <div
      ref={tabsContainerRef}
      className="relative flex items-center gap-1 border-b border-border mb-6 overflow-x-auto no-scrollbar pb-px"
    >
      {/* Sliding PowerPoint-style active indicator bar */}
      {indicator.ready && (
        <div
          className="absolute bottom-0 h-[2.5px] bg-primary rounded-full pointer-events-none shadow-xs"
          style={{
            left: `${indicator.left}px`,
            width: `${indicator.width}px`,
            transition: "left 500ms cubic-bezier(0.22, 1, 0.36, 1), width 500ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      )}

      {tabs.map((t) => {
        const isActive = currentTab === t.key;
        return (
          <button
            key={t.key}
            ref={(el) => {
              if (el) tabButtonRefs.current.set(t.key, el);
              else tabButtonRefs.current.delete(t.key);
            }}
            type="button"
            onClick={() => handleSelectTab(t.key)}
            className={`relative flex items-center gap-1.5 px-3 py-2.5 sm:px-3.5 sm:py-3 text-xs sm:text-sm font-bold transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
              isActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <i className={`${t.icon} text-base`} />
            <span>{$ui(t.label)}</span>
            {t.count !== null && (
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full transition-colors ${
                  t.highlight && t.count > 0
                    ? isActive
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : isActive
                    ? "bg-primary/10 text-primary"
                    : "bg-muted text-foreground"
                }`}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
});
