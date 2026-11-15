import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { useSidebar } from '../SidebarContext';
import { DRAWER_GROUPS } from './constants';

const entries = DRAWER_GROUPS.flatMap(group => group.items.flatMap(item => [
  { path: item.path, label: item.label, group: group.label },
  ...(item.children ?? []).map(child => ({ ...child, group: item.label })),
]));

export default function WorkspaceNavigation() {
  const tx = useUiText();
  const { pathname } = useLocation();
  const { collapsed, toggle } = useSidebar();
  const { t } = useTranslation();
  const current = entries.filter(entry => {
    const path = entry.path.split('?')[0];
    return pathname === path || pathname.startsWith(`${path}/`);
  }).sort((a, b) => b.path.length - a.path.length)[0];

  return (
    <div className="topbar-desktop-nav min-w-0 items-center gap-3">
      <Button variant="ghost" size="icon-sm" onClick={toggle}
        aria-label={t(collapsed ? 'nav.expand' : 'nav.collapse')}
        aria-expanded={!collapsed}>
        <AppIcon aria-hidden="true" className="ri-side-bar-line text-lg" />
      </Button>
      <span aria-hidden="true" className="hidden lg:block h-5 w-px shrink-0 bg-border" />
      <nav aria-label={t('nav.breadcrumb')} className="hidden lg:block min-w-0">
        <ol className="flex min-w-0 items-center gap-2 text-sm">
          {current && current.group !== current.label && <>
            <li className="hidden max-w-32 truncate text-muted-foreground xl:block">{tx(current.group)}</li>
            <li aria-hidden="true" className="hidden text-muted-foreground/60 xl:block">/</li>
          </>}
          <li aria-current="page" className="max-w-40 truncate font-medium text-foreground">{current?.label ? tx(current.label) : t('nav.workspace')}</li>
        </ol>
      </nav>
    </div>
  );
}
