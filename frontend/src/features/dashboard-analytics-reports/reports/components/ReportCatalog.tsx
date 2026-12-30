import { useSearchParams } from "react-router-dom";
import { usePermissions } from "@/features/auth";
import { visibleGroups } from "../reportCatalog";
import { ReportCards } from "./ReportCards";

export function ReportCatalog() {
  const { can } = usePermissions();
  const [searchParams] = useSearchParams();
  return <ReportCards groups={visibleGroups(can, searchParams.get("group"))} />;
}
