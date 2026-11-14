import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { ReactNode } from 'react';
import { Button } from './button';
import { Skeleton } from './skeleton';
import { PaginationMeta } from '../../types/api.types';

export interface Column<T> {
  header: string;
  accessorKey?: keyof T;
  cell?: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  pagination?: PaginationMeta;
  onPageChange?: (page: number) => void;
}

export function DataTable<T extends { id?: string | number }>({
  columns,
  data,
  isLoading = false,
  emptyMessage = 'No records found',
  pagination,
  onPageChange,
}: DataTableProps<T>) {
  const $ui = useAppUiText();
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm">
      {isLoading && <span role="status" className="sr-only">{$ui("Loading records")}</span>}
      <div className="overflow-x-auto">
        <table aria-busy={isLoading} className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/60 text-xs font-medium text-muted-foreground">
            <tr>
              {columns.map((col, idx) => (
                <th key={idx} scope="col" className={`px-4 py-3 ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <>
                {Array.from({ length: 5 }, (_, index) => (
                  <tr key={index} aria-hidden="true">
                    {columns.map((_, col) => <td key={col} className="px-4 py-4"><Skeleton className="h-4 w-3/4" /></td>)}
                  </tr>
                ))}
              </>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted"><i aria-hidden="true" className="ri-inbox-2-line text-xl" /></div>
                  <p className="font-medium text-foreground">{$ui(emptyMessage)}</p>
                </td>
              </tr>
            ) : (
              data.map((row, rowIdx) => (
                <tr
                  data-motion="row"
                  key={row.id ? String(row.id) : rowIdx}
                  className="hover:bg-accent/60 transition-colors"
                >
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} className={`px-4 py-3 ${col.className || ''}`}>
                      {col.cell
                        ? col.cell(row)
                        : col.accessorKey
                        ? String(row[col.accessorKey] ?? '')
                        : null}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 sm:px-6">
          <div className="text-xs text-muted-foreground tabular-nums">{$ui("Showing Page")}<span className="font-semibold text-foreground">{pagination.page}</span>{" "}{$ui("of")}{' '}
            <span className="font-semibold text-foreground">{pagination.totalPages}</span> ({pagination.total}{$ui("total)")}</div>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" size="sm"
              onClick={() => onPageChange?.(pagination.page - 1)}
              disabled={isLoading || !pagination.hasPrev || !onPageChange}
            >{$ui("Previous")}</Button>
            <Button type="button" variant="outline" size="sm"
              onClick={() => onPageChange?.(pagination.page + 1)}
              disabled={isLoading || !pagination.hasNext || !onPageChange}
            >{$ui("Next")}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
