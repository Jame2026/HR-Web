import { memo } from "react";
import { RecordPagination } from "@/shared/components/ui/RecordPagination";

interface PaginationProps {
  totalCount: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
}

export const Pagination = memo(function Pagination({ totalCount, pageSize, setPageSize, page, setPage, totalPages }: PaginationProps) {
  return (
    <RecordPagination total={totalCount} page={page} totalPages={totalPages} pageSize={pageSize}
      onPage={setPage} onPageSize={setPageSize} sizes={[6, 9, 18, 36]}
      className="rounded-2xl border border-border bg-card" />
  );
});
