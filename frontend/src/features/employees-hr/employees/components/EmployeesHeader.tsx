import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/shared/components/ui/dropdown-menu';

interface EmployeesHeaderProps {
  branchCount: number;
  canManage: boolean;
  onOpenAddModal: () => void;
  onOpenChangeStatus?: () => void;
  canManageSettings?: boolean;
  onOpenSettings?: () => void;
}

export const EmployeesHeader = memo(function EmployeesHeader({ canManage, onOpenAddModal, onOpenChangeStatus, canManageSettings, onOpenSettings }: EmployeesHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-primary">{t('employees.workspace')}</p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{t('employees.title')}</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{t('employees.subtitle')}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {canManage && <Button type="button" onClick={onOpenAddModal}><AppIcon className="ri-user-add-line size-4" />{t('employees.add')}</Button>}
        {(canManage || canManageSettings) && <DropdownMenu><DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="icon" aria-label={t('employees.moreActions')}><AppIcon className="ri-more-line" /></Button>
        </DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56 rounded-lg">
          {canManage && <DropdownMenuItem asChild><Link to="/hire"><AppIcon className="ri-briefcase-line size-4" />{t('employees.recruit')}</Link></DropdownMenuItem>}
          {canManage && onOpenChangeStatus && <DropdownMenuItem onSelect={onOpenChangeStatus}><AppIcon className="ri-route-line size-4" />{t('employees.changeStatus')}</DropdownMenuItem>}
          {canManageSettings && <DropdownMenuItem onSelect={onOpenSettings}><AppIcon className="ri-settings-3-line size-4" />{t('employees.settings')}</DropdownMenuItem>}
        </DropdownMenuContent></DropdownMenu>}
      </div>
    </header>
  );
});
