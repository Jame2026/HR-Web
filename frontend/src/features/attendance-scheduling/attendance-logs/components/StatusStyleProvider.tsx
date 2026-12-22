import { useAuth } from "@/features/auth";
import { requestColumns, type RequestModule } from "./recordAppearance";
import "./recordFilters.css";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { RecordVisibilityFields } from "./RecordVisibilityFields";
import { createContext, useCallback, useContext, useId, useState, type ReactNode } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useUiText } from "@/hooks/useUiText";
import * as Dialog from "@radix-ui/react-dialog";
import { ColumnFields } from "./RecordSettingsFields";
import { FilterFields } from "./FilterFields";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/shared/components/ui/tabs";
import { StatusBadge } from "@/shared/components/ui/StatusBadge";
import { BORDERED_STATUS_CLASS, NOT_WORKING_CHIP_CLASS, STATUS_CHIP_CLASS } from "./attendanceStatusChipStyles";
import { DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import {
  badgeStyle, isShape, normalizePreferences, readPreferences, requestStatuses, shapes, statusColors, statuses, statusTextLimit, StatusPreferences,
  type BadgePreference, type Preferences, type Status,
} from "./attendanceStatusPreferences";

const searchHints: Record<RequestModule, string> = {
  employees: "Search employee...",
  "change-statuses": "Search...",
  "attendance-schedule": "Search employee...",
  shifts: "Search...",
  "schedule-templates": "Search...",
  overtime: "Search...",
  timeRequest: "Search employee or reason...",
  leave: "Search employee or reason...",
  mission: "Search employee or subject...",
  exit: "Search exits...",
  warnings: "Search warnings...",
  complaints: "Search complaints or suggestions...",
  devices: "Search devices...",
  "clock-locations": "Search clock locations...",
};

const recordTabs = [
  ["columns", "Columns"],
  ["filters", "Filters"],
  ["status", "Status Styles"],
  ["visibility", "Visibility"],
] as const;

const defaultClasses: Partial<Record<Status, string>> = {
  "Outside Checkout": "text-emerald-700 dark:text-emerald-400",
  Holiday: `${STATUS_CHIP_CLASS} ${BORDERED_STATUS_CLASS.Holiday}`,
  "Not Working": `${STATUS_CHIP_CLASS} ${NOT_WORKING_CHIP_CLASS}`,
};

const columns = "grid grid-cols-[minmax(0,1fr)_2.5rem_7rem_2rem] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_3rem_9rem_2rem] sm:gap-2";
const matrixColumns = "grid grid-cols-[minmax(0,1fr)_2.5rem_7rem_2rem] items-center gap-1 sm:grid-cols-[minmax(0,1fr)_3rem_9rem_2rem] sm:gap-2";
const noPreferences: Preferences = {};
const OpenEditor = createContext<(() => void) | null>(null);

export function RecordSettingsButton() {
  const open = useContext(OpenEditor);
  const ui = useUiText();
  if (!open) return null;
  return (
    <button type="button" aria-label={ui("Record Settings")} title={ui("Record Settings")} onClick={open}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted">
      <i className="ri-settings-3-line text-base" aria-hidden="true" />
    </button>
  );
}

export function StatusStyleMenuItem({ compact = false }: Readonly<{ compact?: boolean }>) {
  const open = useContext(OpenEditor);
  const $ui = useUiText();
  if (!open) return null;
  return (
    <DropdownMenuItem onSelect={open} className={compact ? "gap-2.5 px-3.5 py-2 text-xs font-medium" : undefined}>
      <i className={`ri-settings-3-line text-muted-foreground ${compact ? "text-sm" : "text-base"}`} aria-hidden="true" />
      {$ui("Record Settings")}
    </DropdownMenuItem>
  );
}

export function RequestSettingsProvider({ module, children }: Readonly<{ module: RequestModule; children: ReactNode }>) {
  const { user } = useAuth();
  return (
    <StatusStyleProvider key={`${module}:${user?.id}`} module={module} userId={user?.id} enabled>
      {children}
    </StatusStyleProvider>
  );
}

interface ProviderProps {
  module?: RequestModule;
  children: ReactNode;
  userId?: string;
  enabled: boolean;
}

export function StatusStyleProvider({ children, userId, enabled, module }: Readonly<ProviderProps>) {
  const key = `${module ?? "attendance"}.statusStyles.v1:${userId}`;
  const [saved, setSaved] = useState<Preferences>(() => userId ? readPreferences(key) : {});
  const [open, setOpen] = useState(false);
  const openEditor = useCallback(() => setOpen(true), []);
  const active = enabled && Boolean(userId);
  const editing = active && open;

  function save(next: Preferences) {
    if (Object.keys(next).length) localStorage.setItem(key, JSON.stringify(next));
    else localStorage.removeItem(key);
    setSaved(next);
    setOpen(false);
  }

  return (
    <StatusPreferences value={active ? saved : noPreferences}>
      <OpenEditor value={active ? openEditor : null}>
        <div className={editing ? "hidden" : "contents"} inert={editing}>{children}</div>
      </OpenEditor>
      {editing && <StyleEditor module={module} initial={saved} onCancel={() => setOpen(false)} onSave={save} />}
    </StatusPreferences>
  );
}

interface EditorProps {
  module?: RequestModule;
  initial: Preferences;
  onCancel: () => void;
  onSave: (next: Preferences) => void;
}

function StyleEditor({ module, initial, onCancel, onSave }: Readonly<EditorProps>) {
  const styleOnly = module === "attendance-schedule";
  const $ui = useUiText();
  const [draft, setDraft] = useState(initial);
  const [failed, setFailed] = useState(false);

  function updateStyle(status: Status, preference?: BadgePreference) {
    setDraft(previous => {
      const next = { ...previous };
      if (preference) next[status] = preference;
      else {
        delete next[status];
        next.labels = { ...previous.labels };
        delete next.labels[status];
      }
      return next;
    });
    setFailed(false);
  }

  function save() {
    try {
      onSave(normalizePreferences(draft));
    } catch {
      setFailed(true);
    }
  }

  return (
    <Dialog.Root open modal={false} onOpenChange={visible => { if (!visible) onCancel(); }}>
      <Dialog.Content
        onInteractOutside={event => event.preventDefault()}
        className="w-full space-y-5 bg-background p-3 pb-12 font-sans text-foreground outline-none sm:p-4 lg:p-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
          <Dialog.Title asChild>
            <h1 className="text-xl font-normal tracking-tight sm:text-2xl">{$ui("Record Settings")}</h1>
          </Dialog.Title>
          <Dialog.Close asChild>
            <Button type="button" variant="outline">
              <AppIcon className="ri-arrow-left-line size-4" aria-hidden="true" />
              {$ui("Back")}
            </Button>
          </Dialog.Close>
        </div>
        <Tabs defaultValue="columns" className="min-w-0 space-y-5">
          <TabsList className="flex h-auto w-full justify-start gap-6 overflow-x-auto rounded-none border-b border-border bg-transparent p-0 sm:gap-8">
            {recordTabs.map(([value, label]) => (
              <TabsTrigger key={value} value={value}
                className="shrink-0 bg-transparent px-0 pb-2.5 pt-0.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-inset data-[state=active]:bg-transparent data-[state=active]:font-bold data-[state=active]:text-foreground data-[state=active]:shadow-none sm:text-base">
                {$ui(label)}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex flex-wrap items-center gap-3">
            <Dialog.Description className="mr-auto text-sm text-muted-foreground">
              {$ui(module ? "Changes apply to this list in this browser." : "Changes apply to your attendance view in this browser.")}
            </Dialog.Description>
            <Button type="button" size="sm" variant="outline" onClick={() => setDraft({})}>
              {$ui("Reset All")}
            </Button>
            <Button type="button" size="sm" onClick={save}>
              {$ui("Save Changes")}
            </Button>
          </div>
          {failed && <p role="alert" className="text-xs text-destructive">{$ui("Could not save styles. Allow browser storage and try again.")}</p>}
          <TabsContent value="visibility" className="rounded-xl border bg-card text-card-foreground">
            <RecordVisibilityFields module={module} draft={draft} change={setDraft} />
          </TabsContent>
          <TabsContent value="columns" className="rounded-xl border bg-card text-card-foreground">
            <ColumnFields options={module ? requestColumns[module] : undefined} value={draft.columns} change={columns => setDraft({ ...draft, columns })} />
          </TabsContent>
          <TabsContent value="filters" className="rounded-xl border bg-card text-card-foreground">
            <FilterFields
              module={module}
              searchHint={module && searchHints[module]}
              value={draft.filters} change={filters => setDraft({ ...draft, filters })} />
          </TabsContent>
          <TabsContent value="status" className="rounded-xl border bg-card text-card-foreground">
            <div className={`${styleOnly ? matrixColumns : columns} rounded-t-xl border-b bg-muted px-4 py-3 text-sm font-medium sm:px-6`}>
              <span>{$ui("Preview")}</span>
              {!styleOnly && <span className="hidden sm:block">{$ui("Status text")}</span>}
              <span>{$ui("Color")}</span>
              <span>{$ui("Shape")}</span>
            </div>
            <div className="divide-y px-4 sm:px-6">
              {(module ? requestStatuses[module] : statuses).map(status => (
                <StatusStyleRow
                  key={status}
                  status={status}
                  styleOnly={styleOnly}
                  preference={draft[status]}
                  text={draft.labels?.[status] ?? ""}
                  onTextChange={text => setDraft({ ...draft, labels: { ...draft.labels, [status]: text } })}
                  onChange={updateStyle}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </Dialog.Content>
    </Dialog.Root>
  );
}

function StatusStyleRow({ status, preference, text, onTextChange, onChange, styleOnly }: Readonly<{
  styleOnly: boolean;
  text: string;
  onTextChange: (text: string) => void;
  status: Status;
  preference?: BadgePreference;
  onChange: (status: Status, preference?: BadgePreference) => void;
}>) {
  const $ui = useUiText();
  const shapeId = useId();
  const current: BadgePreference = preference ?? { color: statusColors[status], shape: "Diagonal" };
  const label = $ui(status);
  const previewText = text.trim() || label;
  const defaultClass = defaultClasses[status];
  const previewStyle = preference ?? (defaultClass ? undefined : current);
  const reset = `${$ui("Reset")} ${label}`;
  return (
    <div className={`${styleOnly ? matrixColumns : columns} py-2`}>
      <div className="min-w-0 break-words text-xs font-medium" title={label}>
        {status === "Absent" && !preference ? (
          <StatusBadge status="ABSENT" label={previewText} size="sm" className="[&>span:first-child]:hidden" />
        ) : (
          <span className={previewStyle ? "inline-block py-1" : defaultClass} style={badgeStyle(previewStyle)}>
            {previewText}
          </span>
        )}
      </div>
      {!styleOnly && <label className="col-span-full row-start-2 min-w-0 sm:col-auto sm:row-auto">
        <span className="text-xs text-muted-foreground sm:sr-only">{label} {$ui("Status text")}</span>
        <input
          type="text" maxLength={statusTextLimit} value={text} placeholder={label} title={label}
          className="h-8 w-full rounded-lg border bg-card px-2 text-xs text-foreground"
          onChange={event => onTextChange(event.target.value)}
        />
      </label>}
      <input
        type="color" value={current.color} aria-label={`${label} ${$ui("Color")}`}
        className="h-8 w-9 cursor-pointer rounded-lg border bg-card px-1"
        onChange={event => onChange(status, { ...current, color: event.target.value })}
      />
      <div className="min-w-0">
        <label className="sr-only" htmlFor={shapeId}>{label} {$ui("Shape")}</label>
        <SearchableSelect
          id={shapeId}
          portalled
          value={preference?.shape ?? ""}
          placeholder={$ui("Default")}
          searchPlaceholder="Search styles"
          options={Object.keys(shapes).map(value => ({ value, label: $ui(value) }))}
          buttonClassName="h-8 !rounded-lg !px-2"
          onChange={shape => {
            if (isShape(shape)) onChange(status, { ...current, shape });
          }}
        />
      </div>
      <button
        type="button" title={reset} aria-label={reset} disabled={!preference && !text}
        className="size-8 rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-25"
        onClick={() => onChange(status)}
      >
        <i className="ri-arrow-go-back-line" aria-hidden="true" />
      </button>
    </div>
  );
}
