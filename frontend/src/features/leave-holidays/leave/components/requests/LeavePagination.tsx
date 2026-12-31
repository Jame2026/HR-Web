import { memo } from "react";
import { RecordPagination } from "@/shared/components/ui/RecordPagination";

interface LeavePaginationProps {
  pageStart: number;
  pageEnd: number;
  totalRows: number;
  safePage: number;
  totalPages: number;
  setPage: (p: number) => void;
  pageSize?: number;
  setPageSize?: (size: number) => void;
}

export const LeavePagination = memo(function LeavePagination({ totalRows, safePage, totalPages, setPage, pageSize = 10, setPageSize }: LeavePaginationProps) {
  return (
    <RecordPagination total={totalRows} page={safePage} totalPages={totalPages} pageSize={pageSize}
      onPage={setPage} onPageSize={setPageSize} sizes={[10, 20, 50, 100, 500, 999999]}
      className="rounded-b-2xl border-t border-border bg-card max-md:hidden" />
  );
});
