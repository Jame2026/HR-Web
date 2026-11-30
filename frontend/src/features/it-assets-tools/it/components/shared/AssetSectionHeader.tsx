import type { ReactNode } from "react";

export function AssetSectionHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 pt-1">
            <h2 className="text-base font-medium text-foreground tracking-tight">{title}</h2>
            {action}
        </div>
    );
}

export function AssetSectionAction({ icon = "ri-add-circle-line", label, onClick, disabled }: {
    icon?: string;
    label: ReactNode;
    onClick: () => void;
    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="asset-action inline-flex items-center gap-2 rounded-sm bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
            <i className={icon} aria-hidden="true" />
            {label}
        </button>
    );
}
