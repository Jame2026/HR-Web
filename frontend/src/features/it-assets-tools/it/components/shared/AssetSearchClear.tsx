import { useUiText } from '@/hooks/useUiText';

export function AssetSearchClear({ onClear, className = '' }: { onClear: () => void; className?: string }) {
    const $ui = useUiText();
    return (
        <button
            type="button"
            aria-label={$ui('Clear search')}
            title={$ui('Clear search')}
            onClick={(event) => {
                const input =
                    event.currentTarget.parentElement?.querySelector<HTMLInputElement>('input:not([type=hidden])');
                onClear();
                input?.focus();
            }}
            className={`asset-search-clear-button inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg bg-primary px-2 text-xs text-primary-foreground hover:bg-primary/90 ${className}`}
        >
            <i className="ri-close-line" aria-hidden="true" />
            <span>{$ui('Clear')}</span>
        </button>
    );
}
