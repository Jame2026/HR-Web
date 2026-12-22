import { memo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { PageHeader } from '@/shared/components/ui/PageHeader';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/shared/components/ui/dropdown-menu';
import { StatusStyleMenuItem } from '@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider';

interface EmployeesHeaderProps {
  branchCount: number;
  canManage: boolean;
  onOpenAddModal: () => void;
  canManageSettings?: boolean;
}

export const EmployeesHeader = memo(function EmployeesHeader({ canManage, onOpenAddModal, canManageSettings }: EmployeesHeaderProps) {
  const { t } = useTranslation();
  return (
    <PageHeader
      title={t('employees.title')}
      subtitle={t('employees.workspace')}
      breadcrumbs={[
        { label: 'Dashboard', href: '/dashboard' },
        { label: 'Employees' },
      ]}
      actions={
        <>
          {canManage && <Button type="button" onClick={onOpenAddModal}><AppIcon className="ri-user-add-line size-4" />{t('employees.add')}</Button>}
          <DropdownMenu><DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={t('employees.moreActions')}><AppIcon className="ri-more-line" /></Button>
          </DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56 rounded-lg">
            {canManageSettings && <DropdownMenuItem asChild><Link to="/employees/settings"><AppIcon className="ri-settings-3-line size-4" />{t('employees.settings')}</Link></DropdownMenuItem>}
            <StatusStyleMenuItem />
          </DropdownMenuContent></DropdownMenu>
        </>
      }
    />
  );
});
