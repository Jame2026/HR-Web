/**
 * Inline SVG icons for PDF document generation.
 * Embedded directly as SVG strings so they render instantly during printing
 * without relying on external web fonts or network requests.
 */

export const PDF_ICONS = {
  print: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="6 9 6 2 18 2 18 9"></polyline>
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
    <rect x="6" y="14" width="12" height="8"></rect>
  </svg>`,

  fingerprint: `<svg class="bio-icon" viewBox="0 0 24 24" fill="none" stroke="#253C7D" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"></path>
    <path d="M14 13.12c0 2.38 0 6.38-1 8.88"></path>
    <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"></path>
    <path d="M2 12a10 10 0 0 1 18-6"></path>
    <path d="M2 16h.01"></path>
    <path d="M21.8 16c.2-2 .131-5.354 0-6"></path>
    <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"></path>
    <path d="M8.65 22c.21-.66.45-1.32.57-2"></path>
    <path d="M9 6.8a6 6 0 0 1 9 5.2v2"></path>
  </svg>`,

  calendarCheck: `<svg class="stat-icon" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
    <line x1="16" y1="2" x2="16" y2="6"></line>
    <line x1="8" y1="2" x2="8" y2="6"></line>
    <line x1="3" y1="10" x2="21" y2="10"></line>
    <path d="m9 16 2 2 4-4"></path>
  </svg>`,

  userOut: `<svg class="stat-icon" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
    <circle cx="9" cy="7" r="4"></circle>
    <line x1="17" y1="8" x2="22" y2="13"></line>
    <line x1="22" y1="8" x2="17" y2="13"></line>
  </svg>`,

  clock: `<svg class="stat-icon" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="10"></circle>
    <polyline points="12 6 12 12 16 14"></polyline>
  </svg>`,

  checkCircle: `<svg class="stat-icon" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
    <polyline points="22 4 12 14.01 9 11.01"></polyline>
  </svg>`,

  sort: `<svg class="sort-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <polyline points="7 15 12 20 17 15"></polyline>
    <polyline points="7 9 12 4 17 9"></polyline>
  </svg>`,
} as const;
