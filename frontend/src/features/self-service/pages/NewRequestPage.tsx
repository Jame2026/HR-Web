import { useNavigate } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { usePermissions } from "@/features/auth";

interface RequestOption {
  id: string;
  title: string;
  description: string;
  icon: string;
  accent: string;
  to: string;
  module?: string;
}

const OPTIONS: RequestOption[] = [
  {
    id: "leave",
    title: "Leave Request",
    description: "Annual, sick, unpaid, and other leave types",
    icon: "ri-flight-takeoff-line",
    accent: "bg-indigo-100 text-indigo-600",
    to: "/leave",
    module: "leave",
  },
  {
    id: "attendance-amendment",
    title: "Attendance Amendment",
    description: "Correct a missed or incorrect check-in/out",
    icon: "ri-calendar-check-line",
    accent: "bg-amber-100 text-amber-600",
    to: "/attendance?view=request",
    module: "attendance",
  },
];

const COMING_SOON: RequestOption[] = [
  {
    id: "asset",
    title: "Asset Request",
    description: "Request equipment or inventory items",
    icon: "ri-archive-2-line",
    accent: "bg-amber-100 text-amber-600",
    to: "/it-management",
    module: "it-management",
  },
];

export default function NewRequestPage() {
  const $ui = useUiText();
  const navigate = useNavigate();
  const { can } = usePermissions();

  const visible = OPTIONS.filter((option) => !option.module || can(option.module));
  const upcoming = COMING_SOON.filter((option) => !option.module || can(option.module));

  const goBack = () => navigate("/self-service");

  const renderOption = (option: RequestOption, disabled = false) => (
    <button
      key={option.id}
      type="button"
      disabled={disabled}
      onClick={() => navigate(option.to)}
      className={`flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-sm transition-colors ${
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-accent active:bg-accent/80"
      }`}
    >
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${option.accent}`}>
        <i aria-hidden="true" className={`${option.icon} text-xl`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-foreground">{$ui(option.title)}</span>
        <span className="mt-0.5 block break-words text-[11px] leading-snug text-muted-foreground">
          {$ui(option.description)}
        </span>
      </span>
      <i
        aria-hidden="true"
        className={`ri-arrow-right-s-line shrink-0 text-lg ${disabled ? "text-muted-foreground/50" : "text-muted-foreground"}`}
      />
    </button>
  );

  return (
    <div className="space-y-3 font-sans text-foreground antialiased">
      <header className="flex items-center gap-3 pb-1">
        <button
          type="button"
          onClick={goBack}
          aria-label={$ui("Back")}
          title={$ui("Back")}
          className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent"
        >
          <i aria-hidden="true" className="ri-arrow-left-line text-lg" />
        </button>
        <h1 className="text-sm font-semibold text-foreground">{$ui("New Request")}</h1>
      </header>

      <div className="pb-2">
        <h2 className="text-xl font-bold tracking-tight text-foreground">{$ui("What do you need approved?")}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{$ui("Select a request type to get started.")}</p>
      </div>

      <div className="space-y-3">{visible.map((option) => renderOption(option))}</div>

      {/* Overtime requests are not available yet, so the section is informational. */}
      {upcoming.length > 0 && (
        <section className="space-y-3 pt-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {$ui("Coming Soon")}
          </h3>
          {upcoming.map((option) => renderOption(option))}
          {renderOption(
            {
              id: "overtime",
              title: "Overtime",
              description: "Request overtime approval",
              icon: "ri-time-line",
              accent: "bg-muted text-muted-foreground",
              to: "",
            },
            true,
          )}
        </section>
      )}
    </div>
  );
}
