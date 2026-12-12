import { formatMoney, type ReportBreakdownRow } from './assetReport';
export type ReportCell = string | number;

export interface ReportTable {
    title: string;
    /** Excel sheet name (31 characters at most). */
    sheet: string;
    columns: string[];
    rows: ReportCell[][];
    /** Columns holding money amounts (Excel shows them as #,##0.00). */
    moneyColumns?: number[];
}

/** Everything the Excel and PDF exports show, built once so both stay the same. */
export interface ReportDocument {
    title: string;
    /** Business unit (company) name, or "All Business Units (BU)". */
    organization: string;
    generatedAt: string;
    period: string;
    labels: { filters: string; summary: string; period: string; generated: string; noRecords: string };
    filters: Array<[label: string, value: string]>;
    cards: Array<{ label: string; value: string; caption?: string }>;
    /** Small tables shown on the summary page / first sheet. */
    overview: ReportTable[];
    /** Full lists: each gets its own sheet and its own PDF section. */
    details: ReportTable[];
}

