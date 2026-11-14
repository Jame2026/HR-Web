export interface TimeRequestRowItem {
  id: string;
  date: string;
  schedule: string;
  originalClockIn: string;
  originalClockOut: string;
  newClockIn: string;
  newClockOut: string;
  remark: string;
}

export function matchesBrowseFilter(filter: string, values: string[], allIsUnfiltered = true): boolean {
  if (!filter || (allIsUnfiltered && filter === "all")) return true;
  const allowed = filter.split(",").map((value) => value.trim().toLowerCase());
  return values.some((value) => allowed.includes(value.toLowerCase()));
}

export const formatClockTimeString = (raw: string | null | undefined): string => {
    if (!raw) return "N/A";
    let s = raw;
    if (s.includes("T")) {
      s = s.split("T")[1];
    }
    return s.slice(0, 5);
  };

export const getShiftDetailsForDate = (dateStr: string) => {
    const d = new Date(dateStr + "T00:00:00");
    const isSaturday = d.getDay() === 6;

    if (isSaturday) {
      // Saturday: Half day 8:00 AM to 12:00 PM (4.00 Hours)
      return {
        title: "FP - Shift 1 - 8:00AM - 12:00PM (Scan Breaks)",
        badges: [
          { label: "08:00 AM - 12:00 PM", color: "bg-[#00a896]" },
          { label: "4.00 Hours", color: "bg-[#06b6d4]" },
        ],
        defaultIn: "08:00",
        defaultOut: "12:00",
        hours: 4.0,
      };
    }

    // Standard Shift 1: 8:00 AM to 5:00 PM (8.00 Hours)
    return {
      title: "FP - Shift 1 - 8:00AM - 5:00PM (Scan Breaks)",
      badges: [
        { label: "08:00 AM - 12:00 PM", color: "bg-[#eb5757]" },
        { label: "01:00 PM - 05:00 PM", color: "bg-[#eb5757]" },
        { label: "8.00 Hours", color: "bg-[#eb5757]" },
      ],
      defaultIn: "08:00",
      defaultOut: "17:00",
      hours: 8.0,
    };
  };

