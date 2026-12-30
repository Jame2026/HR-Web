import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { CourseDetail } from "../../api/types";
import { formatDay } from "../catalog/dates";
import { catalogStyles } from "../catalog/styles";

const LOCATION_LABELS = { room: "Room", online: "Meeting link", offsite: "Address" };

export function CourseInfoPanel({ course, roomName }: { course: CourseDetail; roomName?: string }) {
  const $ui = useUiText();
  const day = (value: string | null) =>
    value ? formatDay(value, { day: "numeric", month: "short", year: "numeric" }) : null;
  const time = [course.startTime, course.endTime].filter(Boolean).map((value) => value!.slice(0, 5)).join(" – ");
  const place = course.location || roomName;
  const link = course.location?.trim();

  const items: Array<[string, ReactNode]> = [
    ["Session date and time", [day(course.date), time].filter(Boolean).join(", ")],
    [
      course.locationType ? LOCATION_LABELS[course.locationType] : "Location",
      // Only web addresses become links.
      link && /^https?:\/\//i.test(link)
        ? <a href={link} target="_blank" rel="noopener noreferrer" className="text-[#2F57DA] underline dark:text-blue-300">{link}</a>
        : place,
    ],
    ["Instructor", course.instructor],
    ["Open to", course.branchId ? course.branchName : $ui("Company-wide")],
    ["Finish by", day(course.finishBy)],
  ];

  return (
    <aside className="space-y-4 rounded-2xl bg-[#F3F5FA] p-4 dark:bg-slate-900">
      <dl className="space-y-3">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className={`text-xs font-semibold ${catalogStyles.muted}`}>{$ui(label)}</dt>
            <dd className={`break-words text-sm ${catalogStyles.text}`}>{value || "—"}</dd>
          </div>
        ))}
      </dl>
      <div className="border-t border-[#E4E7F0] pt-3 dark:border-slate-800">
        <h2 className={`text-xs font-semibold ${catalogStyles.muted}`}>{$ui("Description and syllabus")}</h2>
        <p className={`whitespace-pre-wrap break-words text-sm ${catalogStyles.text}`}>
          {course.description || $ui("No description yet.")}
        </p>
      </div>
    </aside>
  );
}
