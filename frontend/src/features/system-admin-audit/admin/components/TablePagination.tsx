import { RecordPagination } from "@/shared/components/ui/RecordPagination";
import { PAGE_SIZES } from "../utils/pagination";

interface TablePaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

/** Shared by the admin tables, which report page counts but no record total. */
export function TablePagination({ page, totalPages, pageSize, onPage, onPageSize }: Readonly<TablePaginationProps>) {
  return (
    <RecordPagination page={page} totalPages={totalPages} pageSize={pageSize}
      onPage={onPage} onPageSize={onPageSize} sizes={PAGE_SIZES} className="!px-0" />
  );
}
