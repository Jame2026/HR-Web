import type { ReactNode } from 'react';

/** Keep the action label stable while its request is pending. */
export function AssetActionLabel({ loading, children }: { loading: boolean; children: ReactNode }) {
    return <span className="inline-flex items-center justify-center gap-1.5">
        {loading && <svg className="shrink-0 animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
            <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>}
        <span>{children}</span>
    </span>;
}
