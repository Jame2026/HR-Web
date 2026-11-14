import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { Skeleton } from '@/shared/components/ui/skeleton';

interface EmployeesStatsRowProps {
  stats: { total: number; active: number; onboarding: number; withAccounts: number; invited: number };
  branchCount: number;
  loading?: boolean;
}

export const EmployeesStatsRow = memo(function EmployeesStatsRow({ stats, branchCount, loading }: EmployeesStatsRowProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  const metrics = [
    { key: 'total', value: stats.total, icon: 'ri-team-line', hint: 'scope' },
    { key: 'active', value: stats.active, icon: 'ri-user-line', hint: 'activeHint' },
    { key: 'onboarding', value: stats.onboarding, icon: 'ri-user-add-line', hint: 'onboardingHint' },
    { key: 'branches', value: branchCount, icon: 'ri-building-line', hint: 'branchesHint' },
  ];
  return <section aria-label={t('employees.summary')} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
    {metrics.map(metric => <div key={metric.key} data-motion="card" className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted-foreground sm:text-sm">{t(`employees.${metric.key}`)}</p><AppIcon className={`${metric.icon} size-4 text-muted-foreground`} /></div>
      {loading ? <Skeleton className="my-3 h-8 w-16" /> : <p className="my-2 text-3xl font-semibold tracking-tight text-foreground tabular-nums">{metric.value.toLocaleString()}</p>}
      <p className="text-xs leading-5 text-muted-foreground">{t(`employees.${metric.hint}`)}</p>
    </div>)}
  </section>;
});
