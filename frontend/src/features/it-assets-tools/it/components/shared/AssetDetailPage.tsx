import { useEffect, useRef, type ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";

export function AssetDetailPage({ title, onBack, children, actions, summary }: {
    title: string;
    onBack: () => void;
    children: ReactNode;
    actions?: ReactNode;
    summary?: ReactNode;
}) {
    const tx = useUiText();
    const heading = useRef<HTMLHeadingElement>(null);
    // Passing `summary={null}` keeps the detail layout without a side column.
    const detail = summary !== undefined;
    useEffect(() => {
        heading.current?.focus();
    }, [title]);

    return (
        <section data-asset-detail={detail ? "" : undefined} className="min-w-0 space-y-4">
            <header className={`flex flex-wrap items-center justify-between gap-3${detail ? " asset-detail-header border-b border-border bg-background pt-2 pb-4" : ""}`}>
                <h1 ref={heading} tabIndex={-1} className={`focus:outline-none ${detail ? "asset-detail-title" : "asset-directory-heading text-2xl font-semibold"}`}>{title}</h1>
                <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-lg border border-input bg-card px-4 py-2 text-sm hover:bg-muted">
                    <i className="ri-arrow-left-line" aria-hidden="true" />
                    {tx("Back")}
                </button>
            </header>
            <div className={detail ? "flex flex-wrap items-start gap-6" : undefined}>
                {summary}
                <div className="asset-directory min-w-0 space-y-5 rounded-lg border border-border bg-card p-5 sm:p-6 flex-[1_1_23rem]">
                    {children}
                </div>
            </div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </section>
    );
}
