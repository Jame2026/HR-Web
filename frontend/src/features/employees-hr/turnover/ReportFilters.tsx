import { useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { Button } from "@/shared/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

type Props = {
    month: string;
    current: string;
    branch: string;
    branches: { id: string; name: string }[];
    onMonth: (value: string) => void;
    onBranch: (value: string) => void;
};

const trigger =
    "h-10 w-full min-w-0 justify-start gap-2 rounded-lg border-input bg-card px-3 text-sm font-normal shadow-sm hover:border-primary/60 hover:bg-primary/5 focus-visible:ring-primary/30 data-[state=open]:border-primary data-[state=open]:ring-2 data-[state=open]:ring-primary/15";
const label = "grid min-w-0 gap-1.5 text-sm font-medium";

// Keep the displayed year local until a month is chosen. Browsing years should not fetch reports.
function MonthPicker({ month, current, onMonth }: Pick<Props, "month" | "current" | "onMonth">) {
    const t = useUiText();
    const [open, setOpen] = useState(false);
    const [year, setYear] = useState(Number(month.slice(0, 4)));
    const locale = getUiLocale();
    const monthName = new Intl.DateTimeFormat(locale, { month: "short" });
    const selected = new Date(month + "-01T12:00:00").toLocaleDateString(locale, {
        month: "long",
        year: "numeric",
    });

    return (
        <div className={label + " w-full sm:w-52"}>
            <label htmlFor="turnover-month">{t("Month")}</label>
            <Popover
                open={open}
                onOpenChange={(next) => {
                    if (next) setYear(Number(month.slice(0, 4)));
                    setOpen(next);
                }}
            >
                <PopoverTrigger asChild>
                    <Button id="turnover-month" variant="outline" className={trigger}>
                        <i aria-hidden="true" className="ri-calendar-line text-base text-primary" />
                        <span className="truncate">{selected}</span>
                        <i aria-hidden="true" className="ri-arrow-down-s-line ml-auto text-muted-foreground" />
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    align="start"
                    aria-label={t("Month")}
                    className="max-w-[calc(100vw-1rem)] rounded-xl p-3"
                >
                    <div className="mb-2 flex items-center justify-between">
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Previous year")}
                            disabled={year <= 1000}
                            onClick={() => setYear(year - 1)}
                        >
                            <i className="ri-arrow-left-s-line" />
                        </Button>
                        <strong aria-live="polite">{year}</strong>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t("Next year")}
                            disabled={year >= Number(current.slice(0, 4))}
                            onClick={() => setYear(year + 1)}
                        >
                            <i className="ri-arrow-right-s-line" />
                        </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                        {Array.from({ length: 12 }, (_, index) => {
                            const value = year + "-" + String(index + 1).padStart(2, "0");
                            return (
                                <Button
                                    key={value}
                                    variant={value === month ? "default" : "ghost"}
                                    aria-pressed={value === month}
                                    disabled={value > current}
                                    onClick={() => {
                                        onMonth(value);
                                        setOpen(false);
                                    }}
                                >
                                    {monthName.format(new Date(year, index, 1))}
                                </Button>
                            );
                        })}
                    </div>
                </PopoverContent>
            </Popover>
        </div>
    );
}

// Radix reserves the empty value for its placeholder. The report uses it for all branches.
export function ReportFilters({ month, current, branch, branches, onMonth, onBranch }: Props) {
    const t = useUiText();
    return (
        <>
            <MonthPicker month={month} current={current} onMonth={onMonth} />
            <div className={label + " w-full sm:w-80"}>
                <label htmlFor="turnover-branch">{t("Branch")}</label>
                <Select value={branch || "all"} onValueChange={(value) => onBranch(value === "all" ? "" : value)}>
                    <SelectTrigger
                        id="turnover-branch"
                        className={
                            trigger +
                            " focus:ring-0 focus:ring-offset-0 focus-visible:border-primary data-[state=open]:ring-0 [&>span]:flex-1 [&>span]:text-left"
                        }
                    >
                        <i aria-hidden="true" className="ri-building-2-line text-base text-primary" />
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent
                        align="start"
                        className="w-[var(--radix-select-trigger-width)] rounded-lg [&_[role=option]]:rounded-md [&_[role=option][data-state=checked]]:bg-primary/10 [&_[role=option][data-state=checked]]:text-primary"
                    >
                        <SelectItem value="all">{t("All Branches")}</SelectItem>
                        {branches.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                                {t(item.name)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </>
    );
}
