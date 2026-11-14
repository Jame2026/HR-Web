import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
interface PaginationProps {
  totalCount: number; pageSize: number; setPageSize: (size: number) => void;
  page: number; setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number; pageStart: number; pageEnd: number;
}
export const Pagination = memo(function Pagination({totalCount, pageSize, setPageSize, page, setPage, totalPages, pageStart, pageEnd}: PaginationProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  const id = useId();
  if (totalCount === 0) return null;
  const safePage = Math.max(1, Math.min(page, totalPages));
  const pages = Array.from(new Set([1, ...[safePage - 1, safePage, safePage + 1].filter(p => p > 1 && p < totalPages), totalPages])).sort((a,b) => a-b);
  return <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border px-4 py-4 sm:px-5">
    <p className="text-xs text-muted-foreground tabular-nums">{t('employees.range', {start: pageStart, end: pageEnd, total: totalCount})}</p>
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2"><label htmlFor={id} className="text-xs text-muted-foreground">{t('employees.perPage')}</label>
        <select id={id} value={pageSize >= 999999 ? 999999 : pageSize} onChange={e => {setPageSize(Number(e.target.value));setPage(1);}}
          className="h-9 rounded-md border border-input bg-card px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {[10,20,50,100,500,999999].map(size => <option key={size} value={size}>{size === 999999 ? t('employees.all') : size}</option>)}
        </select>
      </div>
      <nav aria-label={t('employees.directory')} className="flex items-center gap-1">
        <Button type="button" size="icon-sm" variant="outline" aria-label={t('employees.previous')} disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}><AppIcon className="ri-arrow-left-s-line size-4" /></Button>
        <span className="px-2 text-xs text-muted-foreground sm:hidden">{t('employees.page', {page: safePage, total: totalPages})}</span>
        <div className="hidden items-center gap-1 sm:flex">{pages.map((p,i) => <span key={p} className="inline-flex items-center gap-1">
          {i > 0 && p - pages[i-1] > 1 && <span aria-hidden="true" className="px-2 text-muted-foreground">…</span>}
          <Button type="button" size="icon-sm" variant={p === safePage ? 'secondary' : 'ghost'} aria-current={p === safePage ? 'page' : undefined} aria-label={t('employees.page', {page:p,total:totalPages})} onClick={() => setPage(p)}>{p}</Button>
        </span>)}</div>
        <Button type="button" size="icon-sm" variant="outline" aria-label={t('employees.next')} disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}><AppIcon className="ri-arrow-right-s-line size-4" /></Button>
      </nav>
    </div>
  </footer>;
});
