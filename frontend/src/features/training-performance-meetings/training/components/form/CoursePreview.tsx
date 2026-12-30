import { useUiText } from "@/hooks/useUiText";
import { CourseCover } from "../catalog/CourseCover";
import { formatDay } from "../catalog/dates";
import { COMPANY_WIDE, durationMinutes } from "./courseFormModel";
import { CoverField } from "./CoverField";
import { LOCATION_LABELS, useDurationText } from "./formShared";
import type { CourseForm } from "./useCourseForm";

export function CoursePreview({ form, branches }: { form: CourseForm; branches: Array<{ id: string; name: string }> }) {
  const $ui = useUiText();
  const durationText = useDurationText();
  const { values, rooms, cover } = form;
  const scope = values.branch === COMPANY_WIDE ? $ui("Company-wide") : branches.find((b) => b.id === values.branch)?.name;
  const place = {
    room: rooms.find((room) => room.id === values.roomId)?.name,
    online: values.url.trim(),
    offsite: values.address.trim(),
  }[values.locationType];
  const day = values.date ? formatDay(values.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "";

  return (
    <aside className="min-w-0 space-y-3" aria-label={$ui("Course preview")}>
      <div className="overflow-hidden rounded-[16px] border border-[#C3CADD] dark:border-slate-700">
        <CourseCover category={values.category} coverUrl={cover.url} />
        <div className="space-y-1 break-words p-4">
          <p className="text-base font-bold text-foreground">{values.title.trim() || $ui("Course title")}</p>
          <p className="text-sm text-muted-foreground">{[scope, durationText(durationMinutes(values))].filter(Boolean).join(", ")}</p>
          <p className="text-sm text-muted-foreground">
            <i className="ri-calendar-line mr-1" aria-hidden="true" />{day} {values.startTime} - {values.endTime}
          </p>
          <p className="text-sm text-muted-foreground">
            <i className="ri-map-pin-line mr-1" aria-hidden="true" />{place || $ui(LOCATION_LABELS[values.locationType])}
          </p>
        </div>
      </div>
      <CoverField cover={cover} />
    </aside>
  );
}
