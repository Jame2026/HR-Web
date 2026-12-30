import { useUiText } from "@/hooks/useUiText";
import { buttonClass, inputClass } from "../form/formShared";
import { LoadError } from "./LoadError";
import type { EnrollStaffState } from "./useEnrollStaff";

const note = "py-8 text-center text-sm text-muted-foreground";
const linkClass = "min-h-11 px-2 text-sm font-semibold text-[#2F57DA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F57DA] disabled:opacity-60";

export function StaffPicker({ form }: { form: EnrollStaffState }) {
  const $ui = useUiText();
  const { eligible, course, shown, selected } = form;

  if (!form.courseId) return <p className={note}>{$ui("Choose a course to see who can join.")}</p>;
  if (eligible.error) return <LoadError message="Could not load staff." onRetry={eligible.retry} />;
  if (!eligible.data) return <p role="status" className={note}>{$ui("Loading staff...")}</p>;

  const { staff, alreadyEnrolled } = eligible.data;

  return (
    <section className="space-y-2">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{$ui("Who should join?")}</h3>
        <p className="text-xs text-muted-foreground">
          {$ui("{{value0}}, {{value1}} already enrolled", { value0: course?.branchName || $ui("All branches"), value1: alreadyEnrolled })}
        </p>
      </div>
      {staff.length === 0 ? (
        <p className={note}>{$ui("No staff left to enroll.")}</p>
      ) : (
        <>
          <input
            type="search"
            className={inputClass}
            value={form.search}
            onChange={(e) => form.setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
            placeholder={$ui("Search by name or department")}
            aria-label={$ui("Search by name or department")}
          />
          <div className={`${buttonClass} !block !p-0 overflow-hidden font-normal`}>
            <div className="flex flex-wrap items-center gap-x-2 border-b border-[#C3CADD] px-3 dark:border-slate-700">
              <p aria-live="polite" className="mr-auto text-sm font-semibold">
                {$ui("{{value0}} of {{value1}} selected", { value0: selected.size, value1: staff.length })}
              </p>
              <button type="button" className={linkClass} disabled={shown.length === 0} onClick={form.selectAll}>{$ui("Select all")}</button>
              <button type="button" className={linkClass} disabled={selected.size === 0} onClick={form.clear}>{$ui("Clear")}</button>
            </div>
            {shown.length === 0 ? (
              <p className={note}>{$ui("No staff match your search.")}</p>
            ) : (
              <ul className="max-h-64 overflow-y-auto">
                {shown.map((person) => (
                  <li key={person.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1 hover:bg-muted">
                      <input type="checkbox" className="h-4 w-4 shrink-0 accent-[#2F57DA]" checked={selected.has(person.id)} onChange={() => form.toggle(person.id)} />
                      <span className="min-w-0 flex-1 truncate text-left text-sm font-medium">{person.name}</span>
                      <span className="max-w-[50%] truncate text-right text-xs text-muted-foreground">
                        {[person.department, person.branch].filter(Boolean).join(", ")}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
}
