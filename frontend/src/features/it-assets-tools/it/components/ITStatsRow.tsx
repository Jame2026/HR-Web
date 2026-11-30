import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ITTabType } from "../types";

interface ITStatsRowProps {
    activeAssets: number;
    inInventory: number;
    openTickets: number;
    criticalTickets: number;
    onSelectTab: (tab: ITTabType) => void;
}

export const ITStatsRow = memo(function ITStatsRow({
    activeAssets,
    inInventory,
    openTickets,
    criticalTickets,
    onSelectTab,
}: ITStatsRowProps) {
    const $ui = useAppUiText();
    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 mb-6">
            {/* Active Assets */}
            <div
                onClick={() => onSelectTab("assets")}
                className="bg-white border border-border rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer relative overflow-hidden group"
            >
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                        {$ui("Active Assets")}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                        <i className="ri-macbook-line text-sm" />
                    </div>
                </div>
                <p className="text-2xl font-black text-primary mt-2">{activeAssets}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Deployed to employees")}</p>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-primary" />
            </div>

            {/* In Inventory */}
            <div
                onClick={() => onSelectTab("assets")}
                className="bg-white border border-border rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer relative overflow-hidden group"
            >
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-foreground uppercase tracking-wider">
                        {$ui("In Stock / Pool")}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-muted text-foreground flex items-center justify-center">
                        <i className="ri-archive-line text-sm" />
                    </div>
                </div>
                <p className="text-2xl font-black text-foreground mt-2">{inInventory}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Available for deployment")}</p>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-muted-foreground" />
            </div>

            {/* Open Helpdesk Tickets */}
            <div
                onClick={() => onSelectTab("tickets")}
                className="bg-white border border-border rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer relative overflow-hidden group"
            >
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
                        {$ui("Open Tickets")}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                        <i className="ri-customer-service-2-line text-sm" />
                    </div>
                </div>
                <p className="text-2xl font-black text-amber-700 mt-2">{openTickets}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("Pending IT resolution")}</p>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
            </div>

            {/* Urgent / Critical Tickets */}
            <div
                onClick={() => onSelectTab("tickets")}
                className="bg-white border border-border rounded-2xl p-4 shadow-2xs hover:shadow-xs transition-all cursor-pointer relative overflow-hidden group"
            >
                <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
                        {$ui("Urgent Incidents")}
                    </span>
                    <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                        <i className="ri-alarm-warning-line text-sm" />
                    </div>
                </div>
                <p className="text-2xl font-black text-rose-700 mt-2">{criticalTickets}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("High/Critical priority")}</p>
                <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
            </div>
        </div>
    );
});
