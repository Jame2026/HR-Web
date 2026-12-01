import { AssetSearchClear } from './AssetSearchClear';
import { Children, isValidElement, useId, useRef, useState, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import { useUiText } from '@/hooks/useUiText';

type Props = SelectHTMLAttributes<HTMLSelectElement>;
type Option = { value: string; label: string; disabled: boolean };
function text(node: ReactNode): string {
    return Children.toArray(node)
        .map((child) => (isValidElement<{ children?: ReactNode }>(child) ? text(child.props.children) : String(child)))
        .join('');
}
function optionsFrom(children: ReactNode, disabled = false): Option[] {
    return Children.toArray(children).flatMap((child) => {
        if (
            !isValidElement<{ children?: ReactNode; value?: string | number; disabled?: boolean; label?: string }>(
                child,
            )
        )
            return [];
        if (child.type === 'option')
            return [
                {
                    value: String(child.props.value ?? text(child.props.children)),
                    label: child.props.label || text(child.props.children),
                    disabled: disabled || !!child.props.disabled,
                },
            ];
        return optionsFrom(child.props.children, disabled || !!child.props.disabled);
    });
}

/** Searchable asset dropdown retaining native form validation and change events. */
export function AssetSelect({
    children,
    className = 'w-full',
    id,
    value,
    defaultValue,
    disabled,
    required,
    onChange,
    ...props
}: Props) {
    const $ui = useUiText();
    const generated = useId();
    const [open, setOpen] = useState(false),
        [query, setQuery] = useState('');
    const [fallback, setFallback] = useState(String(defaultValue ?? ''));
    const native = useRef<HTMLSelectElement>(null),
        trigger = useRef<HTMLButtonElement>(null);
    const options = optionsFrom(children);
    const selected = String(value ?? fallback);
    const visible = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
    const choose = (option: Option) => {
        if (option.disabled || disabled || !native.current || native.current.matches(':disabled')) return;
        native.current.value = option.value;
        native.current.dispatchEvent(new Event('change', { bubbles: true }));
        setFallback(option.value);
        setOpen(false);
    };
    const move = (event: React.KeyboardEvent<HTMLElement>) => {
        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(
            event.currentTarget
                .closest('[data-asset-select-menu]')
                ?.querySelectorAll<HTMLButtonElement>('[role=option]:not(:disabled)') || [],
        );
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    };
    return (
        <span
            data-asset-select=""
            className={`relative inline-flex min-w-0 max-w-full ${className} !border-0 !bg-transparent !p-0 !shadow-none`}
        >
            <select
                {...props}
                ref={native}
                id={`${id || generated}-native`}
                value={value}
                defaultValue={defaultValue}
                disabled={disabled}
                required={required}
                onChange={onChange}
                className="asset-select-native"
                tabIndex={-1}
                aria-hidden="true"
                onInvalid={(event) => {
                    event.preventDefault();
                    trigger.current?.focus();
                }}
            >
                {children}
            </select>
            <Popover
                open={open}
                onOpenChange={(next) => {
                    setOpen(next);
                    if (next) setQuery('');
                }}
            >
                <PopoverTrigger asChild>
                    <button
                        ref={trigger}
                        id={id}
                        type="button"
                        disabled={disabled}
                        aria-label={props['aria-label']}
                        aria-labelledby={props['aria-labelledby']}
                        aria-required={required}
                        aria-haspopup="listbox"
                        className="asset-select-trigger flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-white px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <span className="truncate">
                            {options.find((option) => option.value === selected)?.label ||
                                options[0]?.label ||
                                $ui('Select an option...')}
                        </span>
                        <i className={`ri-arrow-down-s-line shrink-0 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                </PopoverTrigger>
                <PopoverContent data-asset-popup=""
                    data-asset-select-menu=""
                    align="start"
                    className="!z-[100] !w-[var(--radix-popover-trigger-width)] !min-w-[200px] !max-w-[calc(100vw-16px)] !rounded-lg !p-1.5"
                    onKeyDown={move}
                >
                    <div className="relative border-b border-border pb-1.5">
                        <i
                            className="ri-search-line pointer-events-none absolute left-3 top-3 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <input
                            aria-label={$ui('Type to search...')}
                            placeholder={$ui('Type to search...')}
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                    event.preventDefault();
                                    const first = visible.find((option) => !option.disabled);
                                    if (first) choose(first);
                                }
                            }}
                            className="h-10 w-full rounded-lg border border-input bg-muted !pl-9 pr-20 text-sm outline-none focus:border-primary"
                        />
                        {query && <AssetSearchClear onClear={() => setQuery('')} className="absolute right-1 top-1" />}
                    </div>
                    <div
                        role="listbox"
                        aria-label={props['aria-label'] || options[0]?.label || $ui('Select an option...')}
                        className="max-h-56 overflow-y-auto py-1"
                    >
                        {visible.map((option, index) => (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="option"
                                aria-selected={selected === option.value}
                                disabled={option.disabled}
                                onClick={() => choose(option)}
                                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-accent focus:bg-accent focus:outline-none disabled:opacity-50"
                            >
                                <span>{option.label}</span>
                                {selected === option.value && (
                                    <i className="ri-check-line text-primary" aria-hidden="true" />
                                )}
                            </button>
                        ))}
                        {!visible.length && (
                            <p className="px-3 py-4 text-sm text-muted-foreground">
                                {$ui('No matching options found')}
                            </p>
                        )}
                    </div>
                </PopoverContent>
            </Popover>
        </span>
    );
}
