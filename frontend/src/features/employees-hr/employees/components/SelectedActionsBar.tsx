import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
interface SelectedActionsBarProps {
  selectedCount: number;
  canManage: boolean;
  onBulkInvite: () => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
}

export const SelectedActionsBar = memo(function SelectedActionsBar({selectedCount, canManage, onBulkInvite, onBulkDelete, onClearSelection}: SelectedActionsBarProps) {
  const { t } = useTranslation();
  if (!selectedCount) return null;
  return <div data-motion="panel" className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-accent/50 px-4 py-3 sm:px-5">
    <span role="status" className="text-sm font-medium text-accent-foreground">{t('employees.selected', {count:selectedCount})}</span>
    <div className="flex flex-wrap items-center gap-2">
      {canManage && <><Button type="button" size="sm" variant="outline" onClick={onBulkInvite}>{t('employees.inviteSelected')}</Button><Button type="button" size="sm" variant="outline" onClick={onBulkDelete} className="text-destructive">{t('employees.deleteSelected')}</Button></>}
      <Button type="button" size="sm" variant="ghost" onClick={onClearSelection}>{t('employees.clearSelection')}</Button>
    </div>
  </div>;
});
