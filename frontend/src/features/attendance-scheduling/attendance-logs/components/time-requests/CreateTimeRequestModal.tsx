import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useId, useState, useEffect, useMemo } from "react";
import type { Employee, WorkLocation } from "../../types";
import { createTimeRequest } from "../../services/timeRequestService";
import { toast } from "@/components/Toast";
import { toYMD } from "@/lib/date";
import { api } from "@/shared/lib/apiClient";
import { useCanCreateTimeRequest } from "../../hooks/useCanCreateTimeRequest";
import { CreateTimeRequestDetailsFields, type RequestPunchType } from "./CreateTimeRequestDetailsFields";
import { CreateTimeRequestReasonFields } from "./CreateTimeRequestReasonFields";
import { CreateTimeRequestModalActions, CreateTimeRequestModalHeader } from "./CreateTimeRequestModalChrome";

interface CreateTimeRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  employees: Employee[];
  workLocations: WorkLocation[];
  currentUserId?: string | null;
  actorName?: string;
  actorRole?: string;
  onSaved?: () => void;
}

const COMMON_REASONS = [
  "Forgot to scan fingerprint / biometric",
  "Biometric machine offline / malfunction",
  "On-site client meeting / off-premises work",
  "Card / device lost or damaged",
  "System connectivity error / power outage",
  "Late arrival excused by manager",
  "Early departure with supervisor approval",
  "Other",
];

