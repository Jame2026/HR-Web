import { useId, useState, type ReactNode } from 'react';
import { useUiText } from '@/hooks/useUiText';

export function CollapsibleMovementRecord({ children, className }: { children: ReactNode; className: string }) {
    const $ui = useUiText();
    const [expanded, setExpanded] = useState(false);
    const contentId = useId();
    const label = $ui(expanded ? 'Show less' : 'Show more');

    return <li className={`group/movement ${className}`} data-expanded={expanded}>
        <div id={contentId}>{children}</div>
        <div className="mt-2 flex justify-end">
            <button type="button" aria-expanded={expanded} aria-controls={contentId} aria-label={label} title={label}
                onClick={() => setExpanded(value => !value)}
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-blue-200 bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-900/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <i className={expanded ? 'ri-arrow-up-s-line text-lg' : 'ri-arrow-down-s-line text-lg'} aria-hidden="true" />
            </button>
        </div>
    </li>;
}
