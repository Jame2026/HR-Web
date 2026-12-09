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
    const search = useRef<HTMLInputElement>(null);
    const listId = `${id || generated}-options`;
    const options = optionsFrom(children);
    const selected = String(value ?? fallback);
    const selectedOption = options.find((option) => option.value === selected) || options[0];
    const visible = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
    const choose = (option: Option) => {
        if (option.disabled || disabled || !native.current || native.current.matches(':disabled')) return;
        native.current.value = option.value;
        native.current.dispatchEvent(new Event('change', { bubbles: true }));
        setFallback(option.value);
        setOpen(false);
    };
    const move = (event: React.KeyboardEvent<HTMLElement>) => {
        const inSearch = event.target === search.current;
        if (!['ArrowDown', 'ArrowUp', ...(!inSearch ? ['Home', 'End'] : [])].includes(event.key)) return;
        event.preventDefault();
        const items = Array.from(
            event.currentTarget
                .closest('[data-asset-select-menu]')
                ?.querySelectorAll<HTMLButtonElement>('[role=option]:not(:disabled)') || [],
        );
        const current = items.indexOf(document.activeElement as HTMLButtonElement);
        const index = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
            current < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1) :
                (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[index]?.focus();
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
                        aria-describedby={props['aria-describedby']}
                        aria-invalid={props['aria-invalid']}
                        aria-controls={open ? listId : undefined}
                        role="combobox"
                        aria-haspopup="listbox"
                        title={props.title || selectedOption?.label}
                        onKeyDown={(event) => {
                            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                                event.preventDefault();
                                setQuery('');
                                setOpen(true);
                            }
                        }}
                        className="asset-select-trigger flex min-h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 py-2 text-left text-sm outline-none transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring/30 aria-[invalid=true]:border-destructive disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        <span className={`min-w-0 flex-1 truncate ${selectedOption?.disabled || !selectedOption?.value ? 'text-muted-foreground' : 'text-foreground'}`}>
                            {selectedOption?.label || $ui('Select an option...')}
                        </span>
                        <i className={`ri-arrow-down-s-line shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                </PopoverTrigger>
                <PopoverContent data-asset-popup=""
                    data-asset-select-menu=""
                    align="start"
                    className="!z-[100] !w-[var(--radix-popover-trigger-width)] !min-w-[240px] !max-w-[calc(100vw-24px)] !rounded-lg !p-1.5 shadow-lg"
                    sideOffset={6}
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        search.current?.focus();
                    }}
                    onKeyDown={move}
                >
                    <div className="relative border-b border-border pb-1.5">
                        <i
                            className="ri-search-line pointer-events-none absolute left-3 top-3 text-muted-foreground"
                            aria-hidden="true"
                        />
                        <input
                            ref={search}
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
                            className="h-10 w-full rounded-lg border border-input bg-muted/40 !pl-9 pr-12 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"
                        />
                        {query && <AssetSearchClear onClear={() => setQuery('')} className="absolute right-1 top-1" />}
                    </div>
                    <div
                        role="listbox"
                        id={listId}
                        aria-label={props['aria-label'] || options[0]?.label || $ui('Select an option...')}
                        className="max-h-64 overflow-y-auto overscroll-contain py-1"
                    >
                        {visible.map((option, index) => (
                            <button
                                key={`${option.value}-${index}`}
                                type="button"
                                role="option"
                                aria-selected={selected === option.value}
                                disabled={option.disabled}
                                onClick={() => choose(option)}
                                className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm outline-none hover:bg-accent focus:bg-accent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-40 ${selected === option.value ? 'bg-primary/5 font-medium text-primary' : 'text-popover-foreground'}`}
                            >
                                <span className="min-w-0 break-words">{option.label}</span>
                                {selected === option.value && (
                                    <i className="ri-check-line shrink-0 text-primary" aria-hidden="true" />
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
