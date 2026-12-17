/**
 * Stylesheet for Leave & Time-Off PDF generation and preview.
 * Includes @page rules, print color preservation, responsive tables,
 * stat cards, and status pill colors matching the live UI record.
 */

export const PDF_STYLES = `
  @page {
    size: A4 landscape;
    margin: 8mm 10mm;
  }

  * {
    box-sizing: border-box;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    font-family: 'Aptos', 'Open Sans', 'Kantumruy Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    margin: 0;
    padding: 20px 28px;
    color: #0f172a;
    background: #f8fafc;
    font-size: 12px;
    line-height: 1.45;
  }

  /* Interactive Non-Print Toolbar */
  .no-print-bar {
    margin: -20px -28px 20px -28px;
    padding: 12px 28px;
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    position: sticky;
    top: 0;
    z-index: 1000;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  }

  .no-print-title {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .brand-logo-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: #253C7D;
    color: #ffffff;
    font-weight: 800;
    font-size: 11px;
    padding: 4px 8px;
    border-radius: 6px;
    letter-spacing: 0.5px;
  }

  .brand-doc-name {
    font-weight: 700;
    font-size: 14px;
    color: #0f172a;
  }

  .brand-rec-badge {
    font-size: 11px;
    background: #f1f5f9;
    color: #475569;
    padding: 2px 8px;
    border-radius: 12px;
    font-weight: 600;
    border: 1px solid #e2e8f0;
  }

  .no-print-actions {
    display: flex;
    gap: 8px;
  }

  .btn-print {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 7px 18px;
    background: #253C7D;
    color: #ffffff;
    border: none;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 1px 2px rgba(37, 60, 125, 0.2);
    transition: background 0.15s ease;
  }

  .btn-print:hover {
    background: #1d3066;
  }

  .btn-close {
    padding: 7px 14px;
    background: #ffffff;
    color: #475569;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .btn-close:hover {
    background: #f1f5f9;
  }

  /* Print Media Rules */
  @media print {
    .no-print-bar {
      display: none !important;
    }
    body {
      background: #ffffff !important;
      padding: 0 !important;
    }
    .page-canvas {
      box-shadow: none !important;
      border: none !important;
      padding: 0 !important;
      background: transparent !important;
      max-width: 100% !important;
    }
    table {
      page-break-inside: auto;
    }
    tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    thead {
      display: table-header-group;
    }
  }

  .page-canvas {
    max-width: 1240px;
    margin: 0 auto;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03);
  }

  /* Header Section */
  .header-section {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;
    padding-bottom: 14px;
    border-bottom: 1px solid #f1f5f9;
  }

  .crumb-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    margin-bottom: 4px;
  }

  .crumb-portal { color: #94a3b8; }
  .crumb-sep { color: #cbd5e1; font-weight: 400; }
  .crumb-module { color: #475569; }

  .main-title {
    font-size: 23px;
    font-weight: 800;
    color: #0f172a;
    margin: 0;
    letter-spacing: -0.4px;
  }

  .header-meta {
    text-align: right;
    font-size: 11px;
    color: #64748b;
    line-height: 1.5;
  }

  .header-meta strong {
    color: #334155;
  }

  /* Stat Cards Row */
  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 20px;
  }

  .stat-card {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    padding: 12px 14px;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .stat-card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .stat-label {
    font-size: 10px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .stat-icon {
    width: 14px;
    height: 14px;
    flex-shrink: 0;
  }

  .stat-value {
    font-size: 18px;
    font-weight: 900;
    color: #0f172a;
    letter-spacing: -0.3px;
    line-height: 1.1;
  }

  .stat-subtext {
    font-size: 10px;
    color: #64748b;
    margin-top: 4px;
    font-weight: 500;
  }

  /* Table Card */
  .table-card {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    overflow: hidden;
    background: #ffffff;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    text-align: left;
    font-size: 12px;
  }

  thead th {
    background: #ffffff;
    border-bottom: 1px solid #e2e8f0;
    padding: 11px 14px;
    font-size: 12px;
    font-weight: 600;
    color: #475569;
    user-select: none;
    white-space: nowrap;
  }

  .sort-icon {
    width: 10px;
    height: 10px;
    vertical-align: middle;
    margin-left: 3px;
    opacity: 0.6;
  }

  tbody tr {
    border-bottom: 1px solid #f1f5f9;
  }

  tbody tr:nth-child(even) {
    background: #fafbfc;
  }

  tbody td {
    padding: 12px 14px;
    vertical-align: middle;
  }

  /* Columns & Badges */
  .col-no {
    width: 44px;
    text-align: center;
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
  }

  .col-type {
    min-width: 220px;
  }

  .leave-fullname {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
    line-height: 1.35;
  }

  .type-badges {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 6px;
    flex-wrap: wrap;
  }

  .badge-daily {
    display: inline-block;
    padding: 2px 7px;
    background: #3b82f6;
    color: #ffffff;
    font-size: 10px;
    font-weight: 600;
    border-radius: 4px;
  }

  .badge-daytype {
    display: inline-block;
    padding: 2px 7px;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    color: #475569;
    font-size: 10px;
    font-weight: 500;
    border-radius: 4px;
  }

  .col-emp {
    min-width: 190px;
    white-space: nowrap;
  }

  .emp-cell {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .emp-avatar-circle {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: #e2e8f0;
    color: #334155;
    font-weight: 700;
    font-size: 11px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .emp-avatar-img {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    object-fit: cover;
    border: 1px solid #e2e8f0;
    flex-shrink: 0;
  }

  .emp-name {
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    line-height: 1.25;
  }

  .emp-bio-wrap {
    margin-top: 3px;
  }

  .badge-biometric {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1.5px 6px;
    background: #f1f5f9;
    border: 1px solid #e2e8f0;
    color: #475569;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 9.5px;
    font-weight: 600;
    border-radius: 4px;
  }

  .bio-icon {
    width: 11px;
    height: 11px;
    flex-shrink: 0;
  }

  .badge-code {
    display: inline-block;
    padding: 1.5px 6px;
    border: 1px solid #cbd5e1;
    color: #64748b;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 9.5px;
    border-radius: 4px;
  }

  .col-date {
    min-width: 190px;
    white-space: nowrap;
  }

  .date-range-text {
    font-size: 12px;
    font-weight: 600;
    color: #1e293b;
  }

  .date-badges {
    display: flex;
    align-items: center;
    gap: 5px;
    margin-top: 6px;
    flex-wrap: wrap;
  }

  .badge-duration {
    display: inline-block;
    padding: 2px 7px;
    background: #3b82f6;
    color: #ffffff;
    font-size: 10px;
    font-weight: 600;
    border-radius: 4px;
  }

  .badge-deduction {
    display: inline-block;
    padding: 2px 7px;
    background: #7e22ce;
    color: #ffffff;
    font-size: 10px;
    font-weight: 600;
    border-radius: 4px;
  }

  .col-reason {
    min-width: 180px;
    max-width: 280px;
  }

  .reason-text {
    font-size: 12px;
    color: #334155;
    font-weight: 500;
    line-height: 1.35;
    word-break: break-word;
  }

  .reason-sub {
    font-size: 10.5px;
    color: #64748b;
    margin-top: 3px;
  }

  .author-name {
    font-weight: 600;
    color: #334155;
  }

  .col-remark {
    min-width: 140px;
    max-width: 220px;
  }

  .remark-text {
    font-size: 12px;
    color: #475569;
    font-weight: 500;
    line-height: 1.35;
    word-break: break-word;
  }

  .col-status {
    text-align: center;
    white-space: nowrap;
    width: 110px;
  }

  .status-pill {
    display: inline-block;
    padding: 4px 14px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 600;
    color: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
    min-width: 72px;
    text-align: center;
  }

  .status-approved { background: #14b8a6; }
  .status-recorded { background: #0284c7; }
  .status-pending { background: #38bdf8; }
  .status-rejected { background: #f43f5e; }
  .status-cancelled { background: #94a3b8; }

  /* Footer */
  .report-footer {
    margin-top: 20px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 10px;
    color: #94a3b8;
  }
`;
