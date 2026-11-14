import { useUiText } from "@/hooks/useUiText";
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '../../types';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/shared/components/ui/dropdown-menu';
interface EmployeeActionDropdownProps {
  employee: Employee;
  canManage: boolean;
  onEdit?: (e: Employee) => void;
  onChangeStatus?: (e: Employee) => void;
  onSetUpPhoneAccount?: (e: Employee) => void;
  onDelete: (e: Employee) => void;
  onDisable?: (e: Employee) => void;
  onDeactivate?: (e: Employee) => void;
}

export const EmployeeActionDropdown = memo(function EmployeeActionDropdown({ employee: e, canManage, onEdit, onChangeStatus, onSetUpPhoneAccount, onDelete, onDisable, onDeactivate }: EmployeeActionDropdownProps) {
  const tx = useUiText();
  const isInactive = e.status === 'inactive' || e.status === 'exited' || e.status === 'deactivated';
  return <DropdownMenu><DropdownMenuTrigger asChild>
    <Button type="button" variant="ghost" size="icon-sm" aria-label={tx('Actions for {{name}}', { name: e.display_name || e.first_name || tx('Employee') })}><AppIcon className="ri-more-line" /></Button>
  </DropdownMenuTrigger><DropdownMenuContent align="end" sideOffset={6} className="w-56 rounded-lg">
    <DropdownMenuItem asChild><Link to={`/employees/${e.id}`}><AppIcon className="ri-user-line size-4" />{tx("View profile")}</Link></DropdownMenuItem>
    {canManage && <>
      <DropdownMenuSeparator />
      {onEdit && <DropdownMenuItem onSelect={() => onEdit(e)}>{tx("Edit employee")}</DropdownMenuItem>}
      {onChangeStatus && <DropdownMenuItem onSelect={() => onChangeStatus(e)}>{tx("Change status")}</DropdownMenuItem>}
      {onSetUpPhoneAccount && <DropdownMenuItem onSelect={() => onSetUpPhoneAccount(e)}>{tx("Update user account")}</DropdownMenuItem>}
      <DropdownMenuSeparator />
      {isInactive ? onDeactivate && <DropdownMenuItem onSelect={() => onDeactivate(e)}>{tx("Activate employee")}</DropdownMenuItem> : <>
        {onDisable && <DropdownMenuItem onSelect={() => onDisable(e)}>{tx("Disable employee")}</DropdownMenuItem>}
        {onDeactivate && <DropdownMenuItem onSelect={() => onDeactivate(e)}>{tx("Exit / deactivate")}</DropdownMenuItem>}
      </>}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={() => onDelete(e)} className="text-destructive focus:text-destructive focus:bg-destructive/10"><AppIcon className="ri-delete-bin-6-line size-4" />{tx("Delete employee")}</DropdownMenuItem>
    </>}
  </DropdownMenuContent></DropdownMenu>;
});
