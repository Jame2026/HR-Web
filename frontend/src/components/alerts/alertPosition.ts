export type AlertAnchor = "top" | "bottom";

/**
 * Shared positioning for floating alert stacks.
 *
 * Mobile: edge-to-edge with a 12px gutter so the card never overflows a 320px
 * screen, and safe-area aware so it clears the notch / home indicator.
 * Desktop (sm+): pinned to the right, capped at 400px.
 * Bottom-anchored stacks sit above the mobile bottom navigation, and drop back
 * down on lg+ where that bar is not rendered.
 */
const BASE =
  "fixed left-3 right-3 z-[9999] flex flex-col gap-2 pointer-events-none items-stretch " +
  "sm:left-auto sm:right-5 sm:w-full sm:max-w-[400px]";

const ANCHOR: Record<AlertAnchor, string> = {
  top: "top-[calc(env(safe-area-inset-top,0px)+8px)] md:top-[calc(env(safe-area-inset-top,0px)+14px)]",
  bottom: "bottom-[calc(env(safe-area-inset-bottom,0px)+6rem)] lg:bottom-5",
};

export function alertStackClasses(anchor: AlertAnchor = "top"): string {
  return `${BASE} ${ANCHOR[anchor]}`;
}
