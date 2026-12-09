export const DAY_NAMES_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Public holiday mappings for Cambodian calendar highlights
export const CAMBODIA_OCTOBER_HOLIDAYS: Record<number, { code: string; name: string }> = {
  10: { code: "PB", name: "Pchum Ben Day 1" },
  11: { code: "PB", name: "Pchum Ben Day 2" },
  12: { code: "PB", name: "Pchum Ben Day 3" },
  15: { code: "CDKF", name: "King Father Commemoration Day" },
  29: { code: "CKC", name: "King's Coronation Day" },
};

// Default sample shifts roster cycle if no custom template is assigned yet
