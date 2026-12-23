import { useState } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useUiText } from "@/hooks/useUiText";
import { getUiLocale } from "@/i18n/locale";
import { Button } from "@/shared/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";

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
const field = "relative min-w-0";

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
        <div className={field + " w-full sm:w-52"}>
            <label htmlFor="turnover-month" className="sr-only">{t("Month")}</label>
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

// Search names here because SearchableSelect would also match the hidden branch ids.
function BranchPicker({ branch, branches, onBranch }: Pick<Props, "branch" | "branches" | "onBranch">) {
    const t = useUiText();
    const [query, setQuery] = useState("");
    const options = [
        { value: "", label: t("All Branches") },
        ...branches.map((item) => ({ value: item.id, label: t(item.name) })),
    ];
    const search = query.trim().toLowerCase();

    return (
        <div className={field + " w-full sm:w-80"}>
            <label htmlFor="turnover-branch" className="sr-only">{t("Branch")}</label>
            <div className="relative">
                <SearchableSelect
                    id="turnover-branch"
                    portalled
                    options={options.filter((item) => item.label.toLowerCase().includes(search))}
                    value={branch}
                    selectedLabel={options.find((item) => item.value === branch)?.label}
                    onChange={onBranch}
                    onSearchChange={setQuery}
                    placeholder={t("All Branches")}
                    searchClassName="!ring-0"
                    buttonClassName="h-10 !ring-0 !rounded-lg !pl-9 !text-sm shadow-sm hover:!border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:!border-primary [&>span]:font-normal"
                />
                <i
                    aria-hidden="true"
                    className="ri-building-2-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-primary"
                />
            </div>
        </div>
    );
}

export function ReportFilters({ month, current, branch, branches, onMonth, onBranch }: Props) {
    const t = useUiText();
    const filtered = month !== current || branch !== "";
    return (
        <>
            <MonthPicker month={month} current={current} onMonth={onMonth} />
            <BranchPicker branch={branch} branches={branches} onBranch={onBranch} />
            {filtered && (
                <Button
                    variant="outline"
                    className="h-10 gap-1.5 px-3 shrink-0 rounded-lg text-muted-foreground hover:text-foreground"
                    aria-label={t("Clear filters")}
                    title={t("Clear filters")}
                    onClick={() => {
                        onMonth(current);
                        onBranch("");
                    }}
                >
                    <i aria-hidden="true" className="ri-close-line text-base" />
                    {t("Clear")}
                </Button>
            )}
        </>
    );
}
