import type { InputHTMLAttributes } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { AssetSearchClear } from './AssetSearchClear';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'className'> {
    value: string;
    onValueChange: (value: string) => void;
    onClear?: () => void;
}

/** Standard list search: 384px on desktop, full width on mobile, with an inset Clear action. */
export function AssetSearchInput({ value, onValueChange, onClear, placeholder, ...props }: Props) {
    const $ui = useUiText();
    return <div data-asset-search="" className="relative w-full min-w-0 sm:max-w-sm">
        <input {...props} value={value} onChange={(event) => onValueChange(event.target.value)}
            placeholder={placeholder || $ui('Search...')}
            className="h-10 w-full !rounded-lg border border-input bg-muted/40 px-3 pr-20 text-sm focus:border-primary focus:outline-none [&::-webkit-search-cancel-button]:appearance-none" />
        {value ? <AssetSearchClear onClear={onClear || (() => onValueChange(''))}
            className="absolute right-1 top-1/2 -translate-y-1/2" />
            : <i className="ri-search-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />}
    </div>;
}
