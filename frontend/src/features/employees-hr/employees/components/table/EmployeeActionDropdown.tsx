import { useUiText } from "@/hooks/useUiText";
import { memo } from 'react';
import { Link } from 'react-router-dom';
import type { Employee } from '../../types';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/shared/components/ui/dropdown-menu';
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
  const itemClass = "cursor-pointer gap-2.5 text-sm";
  return <DropdownMenu><DropdownMenuTrigger asChild>
    <button type="button" title={tx('Actions')} aria-label={tx('Actions for {{name}}', { name: e.display_name || e.first_name || tx('Employee') })}
      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="5" r="2" />
        <circle cx="12" cy="12" r="2" />
        <circle cx="12" cy="19" r="2" />
      </svg>
    </button>
  </DropdownMenuTrigger><DropdownMenuContent align="end" side="bottom" sideOffset={6} avoidCollisions={false} className="z-[60] min-w-56 rounded-lg bg-card shadow-lg">
    <DropdownMenuItem asChild><Link to={`/employees/${e.id}`} className={itemClass}><i className="ri-user-line text-base" aria-hidden="true" />{tx("View profile")}</Link></DropdownMenuItem>
    {canManage && <>
      {onEdit && <DropdownMenuItem onSelect={() => onEdit(e)} className={itemClass}><i className="ri-edit-line text-base" aria-hidden="true" />{tx("Edit employee")}</DropdownMenuItem>}
      {onChangeStatus && <DropdownMenuItem onSelect={() => onChangeStatus(e)} className={itemClass}><i className="ri-refresh-line text-base" aria-hidden="true" />{tx("Change status")}</DropdownMenuItem>}
      {onSetUpPhoneAccount && <DropdownMenuItem onSelect={() => onSetUpPhoneAccount(e)} className={itemClass}><i className="ri-smartphone-line text-base" aria-hidden="true" />{tx("Update user account")}</DropdownMenuItem>}
      {isInactive ? onDeactivate && <DropdownMenuItem onSelect={() => onDeactivate(e)} className={itemClass}><i className="ri-checkbox-circle-line text-base" aria-hidden="true" />{tx("Activate employee")}</DropdownMenuItem> : <>
        {onDisable && <DropdownMenuItem onSelect={() => onDisable(e)} className={itemClass}><i className="ri-forbid-line text-base" aria-hidden="true" />{tx("Disable employee")}</DropdownMenuItem>}
        {onDeactivate && <DropdownMenuItem onSelect={() => onDeactivate(e)} className={itemClass}><i className="ri-logout-box-r-line text-base" aria-hidden="true" />{tx("Exit / deactivate")}</DropdownMenuItem>}
      </>}
      <DropdownMenuItem onSelect={() => onDelete(e)} className="cursor-pointer gap-2.5 text-sm text-destructive focus:text-destructive focus:bg-destructive/10"><i className="ri-delete-bin-6-line text-base" aria-hidden="true" />{tx("Delete employee")}</DropdownMenuItem>
    </>}
  </DropdownMenuContent></DropdownMenu>;
});
