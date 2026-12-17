import { useEffect, useState, type CSSProperties } from "react";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useMobileNavGesture } from "./useMobileNavGesture";
import { usePermissions } from "@/features/auth";

const NON_TEXT_INPUT_TYPES = new Set(["checkbox", "radio", "range", "color", "file", "button", "submit", "reset", "image", "hidden"]);

function opensSoftKeyboard(element: EventTarget | null) {
  if (!(element instanceof HTMLElement)) return false;
  if (element.isContentEditable || element instanceof HTMLTextAreaElement) return true;
  if (element instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(element.type) && !element.readOnly;
  return false;
}

function useSoftKeyboardOpen() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const coarsePointer = window.matchMedia("(pointer: coarse)");
    const sync = () => setOpen(coarsePointer.matches && opensSoftKeyboard(document.activeElement));
    const syncAfterFocusMoves = () => window.setTimeout(sync, 0);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", syncAfterFocusMoves);
    return () => {
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", syncAfterFocusMoves);
    };
  }, []);

  return open;
}

export default function BottomNav() {
  const tx = useUiText();
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = usePermissions();
  const currentTab = new URLSearchParams(location.search).get("tab");

  // One source of truth: every tab's active flag is derived from the current
  // route only. The centre tab is always "Home" (never "Check In"); punch
  // actions live on the Home dashboard, not in the dock.
  // Each tab has a single outline icon used in every state; active styling comes
  // from the sliding highlight, icon colour and bold label only.
  const items = [
    {
      id: "home",
      path: can("self-service") ? "/self-service" : "/dashboard",
      label: "Home",
      shortLabel: "Home",
      icon: "ri-home-5-line",
      visible: true,
      active:
        location.pathname.startsWith("/dashboard") ||
        (location.pathname === "/self-service" && !currentTab),
    },
    {
      id: "working-outside",
      path: "/working-outside",
      label: "Working Outside",
      shortLabel: "Outside",
      icon: "ri-map-pin-time-line",
      visible: can("working-outside"),
      active: location.pathname.startsWith("/working-outside"),
    },
    {
      id: "attendance",
      path: "/self-service?tab=attendance",
      label: "My Attendance",
      shortLabel: "Attendance",
      icon: "ri-fingerprint-line",
      visible: true,
      active: location.pathname === "/self-service" && currentTab === "attendance",
    },
    {
      id: "leave",
      path: "/leave",
      label: "My Leave",
      shortLabel: "Leave",
      icon: "ri-calendar-line",
      visible: can("leave"),
      active: location.pathname.startsWith("/leave"),
    },
    {
      id: "profile",
      path: "/profile",
      label: "My Profile",
      shortLabel: "Profile",
      icon: "ri-user-line",
      visible: true,
      active: location.pathname.startsWith("/profile"),
    },
  ].filter((item) => item.visible);

  const columns = Math.max(items.length, 1);

  // Single source of truth for the active index: derived from the route-based
  // `active` flags above. Drives both the highlight pill and the bold styling.
  const activeIndex = items.findIndex((item) => item.active);
  const resolvedActiveIndex = activeIndex >= 0 ? activeIndex : 0;
  const showPill = activeIndex >= 0;

  const { preview, position, handlers } = useMobileNavGesture(columns, (index) => {
    const item = items[index];
    if (item) navigate(item.path);
  });

  const pill = preview ? position : resolvedActiveIndex;
  const isTyping = useSoftKeyboardOpen();

  return (
    <div className="mobile-bottom-nav mobile-glass-dock" data-keyboard-open={isTyping}>
      <nav
        className="mobile-glass-nav"
        aria-label={tx("Mobile Navigation")}
        data-interacting={preview !== null}
        {...handlers}
        style={{ "--glass-count": columns, "--glass-active": pill } as CSSProperties}
      >
        <span aria-hidden="true" className="mobile-glass-selection" data-visible={showPill} />
        {items.map((item, index) => (
          <Link
            key={item.id}
            to={item.path}
            aria-label={tx(item.label)}
            title={tx(item.label)}
            aria-current={item.active ? "page" : undefined}
            data-preview={preview?.index === index}
            className="mobile-glass-item"
          >
            <AppIcon aria-hidden="true" className={`${item.icon} mobile-glass-icon`} />
            <span className="mobile-glass-label">{tx(item.shortLabel)}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}