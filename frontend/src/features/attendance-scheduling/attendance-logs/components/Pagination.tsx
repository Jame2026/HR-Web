import { memo } from "react";
import { RecordPagination } from "@/shared/components/ui/RecordPagination";

interface PaginationProps {
  totalCount: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  recordLabel?: string;
  embedded?: boolean;
}

export const Pagination = memo(function Pagination({ totalCount, pageSize, setPageSize, page, setPage, totalPages, embedded = false }: PaginationProps) {
  return (
    <RecordPagination total={totalCount} page={page} totalPages={totalPages} pageSize={pageSize}
      onPage={setPage} onPageSize={setPageSize} sizes={[10, 20, 50, 100, 500, 999999]}
      className={`bg-card ${embedded ? "border-t border-border rounded-b-xl" : "mt-4 border border-border rounded-2xl"}`} />
  );
});
