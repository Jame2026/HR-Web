export interface MenuCoords {
  top: number;
  left: number;
}

/**
 * Calculates a viewport-aware, flexible position for floating dropdown menus.
 * Automatically chooses upward or downward placement based on available space,
 * and strictly clamps the menu within viewport boundaries so it is never clipped.
 */
export function calculateFlexibleMenuPosition(
  buttonEl: HTMLElement,
  menuWidth = 160,
  menuHeight = 120,
  margin = 8
): MenuCoords {
  const rect = buttonEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceBelow = vh - rect.bottom;
  const spaceAbove = rect.top;

  let top: number;
  if (spaceBelow < menuHeight + margin && spaceAbove >= menuHeight + margin) {
    // Open upwards when more space is available above
    top = rect.top - menuHeight - 4;
  } else if (spaceBelow >= menuHeight + margin) {
    // Open downwards
    top = rect.bottom + 4;
  } else {
    // Neither direction has full room: pick side with more space and clamp
    if (spaceAbove > spaceBelow) {
      top = Math.max(margin, rect.top - menuHeight - 4);
    } else {
      top = Math.min(vh - menuHeight - margin, rect.bottom + 4);
    }
  }

  // Strictly clamp vertically within viewport
  top = Math.max(margin, Math.min(top, vh - menuHeight - margin));

  // Horizontal positioning: align right edge with button right edge, clamped
  let left = rect.right - menuWidth;
  if (left + menuWidth > vw - margin) {
    left = vw - menuWidth - margin;
  }
  if (left < margin) {
    left = margin;
  }

  return { top, left };
}

