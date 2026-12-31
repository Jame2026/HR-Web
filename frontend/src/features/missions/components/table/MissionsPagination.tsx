import { memo } from "react";
import { RecordPagination } from "@/shared/components/ui/RecordPagination";

interface MissionsPaginationProps {
  pageStart: number;
  pageEnd: number;
  totalRows: number;
  page: number;
  totalPages: number;
  setPage: (page: number) => void;
  pageSize: number;
  setPageSize: (size: number) => void;
}

export const MissionsPagination = memo(function MissionsPagination({ totalRows, page, totalPages, setPage, pageSize, setPageSize }: MissionsPaginationProps) {
  return (
    <RecordPagination total={totalRows} page={page} totalPages={totalPages} pageSize={pageSize}
      onPage={setPage} onPageSize={setPageSize} sizes={[10, 20, 50, 100, 500, 999999]} />
  );
});
