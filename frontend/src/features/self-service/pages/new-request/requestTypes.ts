import type { ComponentType, SVGProps } from "react";
import {
  CalendarDaysIcon,
  ClockIcon,
  CubeIcon,
  PaperAirplaneIcon,
} from "@heroicons/react/24/outline";

export type HeroIcon = ComponentType<SVGProps<SVGSVGElement>>;

export type RequestTypeId = "leave" | "attendance" | "asset" | "overtime";

export interface ActiveRequestOption {
  id: RequestTypeId;
  title: string;
  subtitle: string;
  badgeText: string;
  icon: HeroIcon;
  accentBg: string;
  accentText: string;
  badgeClasses: string;
  module: "leave" | "attendance";
}

export interface UpcomingRequestOption {
  id: RequestTypeId;
  title: string;
  subtitle: string;
  icon: HeroIcon;
  module?: "it-management" | "overtime";
}

export const ACTIVE_REQUESTS: ActiveRequestOption[] = [
  {
    id: "leave",
    title: "Leave Request",
    subtitle: "Annual, sick, unpaid, and other leave types",
    badgeText: "days left",
    icon: PaperAirplaneIcon,
    accentBg: "bg-indigo-500/10 dark:bg-indigo-400/15",
    accentText: "text-indigo-600 dark:text-indigo-400",
    badgeClasses:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
    module: "leave",
  },
  {
    id: "attendance",
    title: "Attendance",
    subtitle: "Correct a missed or incorrect check-in/out",
    badgeText: "Quick fix",
    icon: CalendarDaysIcon,
    accentBg: "bg-amber-500/10 dark:bg-amber-400/15",
    accentText: "text-amber-600 dark:text-amber-400",
    badgeClasses:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
    module: "attendance",
  },
];

export const UPCOMING_REQUESTS: UpcomingRequestOption[] = [
  {
    id: "asset",
    title: "Asset Request",
    subtitle: "Request equipment or inventory items",
    icon: CubeIcon,
    module: "it-management",
  },
  {
    id: "overtime",
    title: "Overtime",
    subtitle: "Request overtime approval",
    icon: ClockIcon,
    module: "overtime",
  },
];

export const REQUEST_ROUTES: Record<RequestTypeId, string | null> = {
  leave: "/leave",
  attendance: "/attendance?view=request",
  asset: null,
  overtime: null,
};
