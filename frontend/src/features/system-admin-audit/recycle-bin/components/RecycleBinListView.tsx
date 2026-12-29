import { memo, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import { useUiText } from "@/hooks/useUiText";
import { isPhoneSyntheticEmail, syntheticEmailToPhone } from "@/lib/phoneUtils";
import { recordKey, timelineDays, timelineRecords } from "../timeline";
import type { BinItem } from "../types";
import { RecycleBinItemRow } from "./RecycleBinItemRow";

interface RecycleBinListViewProps {
  items: BinItem[];
  loading: boolean;
  working: boolean;
  deletingKey?: string | null;
  isAdmin: boolean;
  onView: (item: BinItem) => void;
  onRestore: (item: BinItem) => void;
  onConfirmDelete: (item: BinItem) => void;
}

const PAGE_SIZE = 20;

export const RecycleBinListView = memo(function RecycleBinListView({
  items, loading, deletingKey, ...rowProps
}: RecycleBinListViewProps) {
  const $ui = useUiText();
  const { i18n } = useTranslation();
  const locale = i18n.language?.startsWith("km") ? "km-KH" : "en-GB";
  const [limit, setLimit] = useState(PAGE_SIZE);
  const records = useMemo(() => timelineRecords(items), [items]);
  const days = useMemo(() => timelineDays(records, limit, locale), [records, limit, locale]);

  if (loading) return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{$ui("Scanning soft-deleted records across modules...")}</span>
      {[1, 2, 3].map(n => <div key={n} className="d-skeleton h-28 rounded-[14px]" />)}
    </div>
  );

  if (!records.length) return (
    <div className="rounded-[14px] border border-[#dfe3ec] bg-white p-10 text-center">
      <Trash2 aria-hidden className="mx-auto mb-3 text-muted-foreground" />
      <h3 className="text-sm font-semibold">{$ui("Recycle Bin is empty")}</h3>
      <p className="mt-1 text-xs text-muted-foreground">{$ui("There are no soft-deleted records available to restore.")}</p>
    </div>
  );

  return (
    <div className="min-w-0 space-y-6 text-sm text-[#1f2433] [overflow-wrap:anywhere]">
      {days.map(({ heading, groups }) => (
        <section key={heading}>
          <h3 className="mb-3 font-semibold">{heading || $ui("Unknown date")}</h3>
          <div className="divide-y divide-[#dfe3ec] overflow-hidden rounded-xl border border-[#dfe3ec] bg-white">
            {groups.map(group => {
              const { items: visible, user: actor } = group;
              const n = visible.length;
              const user = !actor ? $ui("Unknown user") : isPhoneSyntheticEmail(actor) ? syntheticEmailToPhone(actor) : actor;
              return (
                <article key={group.key}>
                  <header className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 bg-slate-50 px-3 py-2 text-xs text-muted-foreground sm:px-5">
                    <strong className="tabular-nums">{group.time}</strong>
                    <span>{n === 1 ? $ui("{{user}} deleted {{n}} record", { user, n }) : $ui("{{user}} deleted {{n}} records", { user, n })}</span>
                  </header>
                  <ul className="divide-y divide-slate-100">
                    {visible.map(item => {
                      const key = recordKey(item);
                      const canView = !rowProps.working || (!!deletingKey && key !== deletingKey);
                      return <RecycleBinItemRow key={key} item={item} deleting={key === deletingKey} canView={canView} {...rowProps} />;
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
      ))}
      {records.length > limit && (
        <button type="button" onClick={() => setLimit(current => current + PAGE_SIZE)}
          className="mx-auto block rounded-lg border border-[#dfe3ec] bg-white px-4 py-2 font-semibold text-[#2b52d1] hover:bg-blue-50">
          {$ui("Show older deletions")}
        </button>
      )}
    </div>
  );
});
