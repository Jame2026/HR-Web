import { useUiText } from '@/hooks/useUiText';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { Button } from '@/shared/components/ui/button';
import { FilterToolbar } from '@/shared/components/ui/filter-toolbar';

export interface WorkingOutsideFilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  onExportExcel: () => void;
}

export function WorkingOutsideFilterBar({
  search,
  onSearchChange,
  onExportExcel,
}: WorkingOutsideFilterBarProps) {
  const tx = useUiText();

  return (
    <FilterToolbar
      className="rounded-xl border border-border bg-white p-3 shadow-2xs"
      searchValue={search}
      onSearchChange={onSearchChange}
      searchPlaceholder={tx('Search...')}
      searchAriaLabel={tx('Search working outside records')}
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onExportExcel}
          title={tx('Export to Excel')}
        >
          <AppIcon aria-hidden="true" className="ri-download-2-line size-4" />
          {tx('Export')}
        </Button>
      }
    />
  );
}
