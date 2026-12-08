import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useRef, useCallback } from "react";
import { exportToExcel, exportToPDF } from "../exportUtils";
import { EXPORT_FORMAT_LABEL } from "../constants";
import type { ReportRow } from "../types";

interface ExportMenuProps {
  activeModule: string;
  reportColumns: string[];
  reportData: ReportRow[];
  dateFrom: string;
  dateTo: string;
  isDateScoped: boolean;
}

type Format = "pdf" | "xlsx";

