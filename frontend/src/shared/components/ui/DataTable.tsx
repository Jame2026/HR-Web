import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { ReactNode } from 'react';
import { Button } from './button';
import { Skeleton } from './skeleton';
import { PaginationMeta } from '../../types/api.types';

export interface Column<T> {
  header: ReactNode;
  accessorKey?: keyof T;
  cell?: (row: T, index: number) => ReactNode;
  className?: string;
  ariaSort?: 'ascending' | 'descending' | 'none';
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  pagination?: PaginationMeta;
  onPageChange?: (page: number) => void;
  /** Pin the header row while the table body scrolls (needs maxHeight to take effect). */
  stickyHeader?: boolean;
  /** Caps the scroll area height so stickyHeader can stick inside the container. */
  maxHeight?: string;
  /** Makes rows clickable with keyboard support (Enter/Space). */
  onRowClick?: (row: T) => void;
  /** Renders list-style cards below the md breakpoint instead of the table. */
  mobileCard?: (row: T) => ReactNode;
  /** Omits the outer card border/radius/shadow when embedded inside an existing bordered card. */
  frameless?: boolean;
  /** Fits all columns within 100% width on desktop (lg+) without horizontal scrolling. */
  fitScreen?: boolean;
}

const SKELETON_ROW_COUNT = 5;

export function DataTable<T extends { id?: string | number }>({
  columns,
  data,
  isLoading = false,
  emptyMessage = 'No records found',
  pagination,
  onPageChange,
  stickyHeader = false,
  maxHeight,
  onRowClick,
  mobileCard,
  frameless = false,
  fitScreen = false,
}: DataTableProps<T>) {
  const $ui = useAppUiText();
  const hasCardView = Boolean(mobileCard);
  const cellPad = fitScreen ? 'px-2 xl:px-3' : 'px-4';

  const renderTable = () => (
    <div className={`${frameless ? 'bg-card text-card-foreground' : 'overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sm'} ${hasCardView ? 'hidden md:block' : ''}`}>
      {isLoading && <span role="status" className="sr-only">{$ui("Loading records")}</span>}
      <div
        role={maxHeight ? 'region' : undefined}
        aria-label={maxHeight ? $ui('Table') : undefined}
        tabIndex={maxHeight ? 0 : undefined}
        className={`overflow-x-auto ${fitScreen ? 'lg:overflow-x-hidden' : ''} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset`}
        style={maxHeight ? { maxHeight, overflowY: 'auto' } : undefined}
      >
        <table aria-busy={isLoading} className={`w-full text-left text-table-cell ${fitScreen ? 'lg:table-fixed' : ''} ${stickyHeader ? 'border-separate border-spacing-0' : ''}`}>
          <thead className={`text-table-header text-muted-foreground ${stickyHeader ? '' : 'border-b border-border bg-muted/60'}`}>
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  scope="col"
                  aria-sort={col.ariaSort}
                  className={`${cellPad} py-2.5 align-middle ${stickyHeader ? 'sticky top-0 z-10 bg-muted whitespace-nowrap shadow-[inset_0_-1px_0_hsl(var(--border))]' : ''} ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={stickyHeader ? '[&_tr:not(:last-child)>td]:border-b [&_tr:not(:last-child)>td]:border-border' : 'divide-y divide-border'}>
            {isLoading ? (
              <>
                {Array.from({ length: SKELETON_ROW_COUNT }, (_, index) => (
                  <tr key={index} aria-hidden="true">
                    {columns.map((_, col) => <td key={col} className={`${cellPad} py-4`}><Skeleton className="h-4 w-3/4" /></td>)}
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
                  className={`hover:bg-accent/60 transition-colors ${onRowClick ? 'cursor-pointer focus-visible:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset' : ''}`}
                  {...(onRowClick
                    ? {
                        tabIndex: 0,
                        onClick: () => onRowClick(row),
                        onKeyDown: (event: React.KeyboardEvent) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        },
                      }
                    : {})}
                >
                  {columns.map((col, colIdx) => (
                    <td key={colIdx} className={`${cellPad} py-3 align-middle ${fitScreen ? 'overflow-hidden' : ''} ${col.className || ''}`}>
                      {col.cell
                        ? col.cell(row, rowIdx)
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
    </div>
  );

  return (
    <div>
      {renderTable()}
      {hasCardView && (
        <div className="md:hidden" aria-busy={isLoading}>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="rounded-lg border border-border bg-card p-4 space-y-3" aria-hidden="true">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ))}
            </div>
          ) : data.length === 0 ? (
            <div className="rounded-lg border border-border bg-card px-4 py-12 text-center text-muted-foreground">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-muted"><i aria-hidden="true" className="ri-inbox-2-line text-xl" /></div>
              <p className="font-medium text-foreground">{$ui(emptyMessage)}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.map((row, idx) => (
                <div
                  key={row.id ? String(row.id) : idx}
                  role={onRowClick ? 'button' : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick
                      ? (event: React.KeyboardEvent) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={`rounded-lg border border-border bg-card p-4 ${onRowClick ? 'cursor-pointer transition-colors hover:bg-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring' : ''}`}
                >
                  {mobileCard!(row)}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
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
