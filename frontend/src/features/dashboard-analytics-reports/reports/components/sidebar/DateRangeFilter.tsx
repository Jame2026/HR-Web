import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { toYMD, todayYMD } from "@/lib/date";

interface DateRangeFilterProps {
  isDateScoped: boolean;
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
}

