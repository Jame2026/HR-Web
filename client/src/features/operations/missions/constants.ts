import type { MissionTypeOption } from "./types";

export const MISSION_TYPES_STORAGE_KEY = "hrm_custom_mission_types";

export const DEFAULT_MISSION_TYPES: MissionTypeOption[] = [
  {
    id: "1",
    code: "PRO",
    name: "Mission in Province",
    remark: "The employee is on duty in other provinces.",
    status: "Disabled",
  },
  {
    id: "2",
    code: "CLO",
    name: "បិទហាង/Closing Store",
    remark: "When the finger scan machine is removed or electric cut off during closing store.",
    status: "Active",
  },
  {
    id: "3",
    code: "RDO",
    name: "Replace Day Off",
    remark: "",
    status: "Disabled",
  },
  {
    id: "4",
    code: "SP",
    name: "Suspension",
    remark: "",
    status: "Disabled",
  },
  {
    id: "5",
    code: "OBT",
    name: "ចុះបេសកកម្ម/Official Business Trip",
    remark: "",
    status: "Active",
  },
  {
    id: "6",
    code: "TRN",
    name: "ចូលរួមវគ្គបណ្តុះបណ្តាល/Training",
    remark: "The employee is attending training where there is no finger scan.",
    status: "Active",
  },
  {
    id: "7",
    code: "MTG",
    name: "ចូលរួមកិច្ចប្រជុំ/Meeting",
    remark: "The employee is attending a meeting where there is no finger scan.",
    status: "Active",
  },
  {
    id: "8",
    code: "SVY",
    name: "ចុះប្រមូលទិន្នន័យ/Survey",
    remark: "The employee is on a mission to conduct a survey.",
    status: "Active",
  },
  {
    id: "9",
    code: "ENT",
    name: "ចូលរួមព្រឹត្តិការណ៍របស់ក្រុមហ៊ុន/Company Event",
    remark: "The employee is attending a company event where there is no finger scan.",
    status: "Active",
  },
  {
    id: "10",
    code: "NSO",
    name: "ហាងទើបបើកថ្មី/New Store Opening",
    remark: "",
    status: "Active",
  },
];

export const MISSION_FILTER_LABELS: Record<string, string> = {
  all: "All Missions",
  daily: "Daily",
  hourly: "Hourly",
  half_day: "Half Day",
};

export const MISSION_STATUS_LABELS: Record<string, string> = {
  all: "All Status",
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
  voided: "Voided",
};

