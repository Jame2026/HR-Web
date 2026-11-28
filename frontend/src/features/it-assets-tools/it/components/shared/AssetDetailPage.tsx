import { useEffect, useRef, type ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";

export function AssetDetailPage({ title, onBack, children, actions }: {
    title: string;
    onBack: () => void;
    children: ReactNode;
    actions?: ReactNode;
}) {
    const tx = useUiText();
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, [title]);

    return (
        <section className="min-w-0 space-y-4">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 ref={heading} tabIndex={-1} className="asset-directory-heading text-2xl font-semibold focus:outline-none">{title}</h1>
                <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm hover:bg-muted">
                    <i className="ri-arrow-left-line" aria-hidden="true" />
                    {tx("Back")}
                </button>
            </header>
            <div className="asset-directory space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">{children}</div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </section>
    );
}
