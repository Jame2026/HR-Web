import type { Course } from "../../types";

export function CourseScheduleCard({ course }: { course: Course }) {
  return (
    <>
      {(course.scheduled_date || course.location) && (
            <div className="p-3.5 bg-blue-50/70 rounded-2xl border border-blue-100 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold text-[#253C7D] uppercase tracking-wider flex items-center gap-1.5">
                  <i className="ri-calendar-check-line text-xs" />
                  Scheduled Session
                </span>
                {course.created_by_name && (
                  <span className="text-[10px] text-gray-500 font-medium">
                    Invited by: <strong>{course.created_by_name}</strong>
                  </span>
                )}
              </div>
              {course.scheduled_date && (
                <p className="text-sm font-bold text-gray-900">
                  {new Date(course.scheduled_date).toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              )}
              {course.start_time && (
                <p className="text-xs text-[#253C7D] font-semibold flex items-center gap-1">
                  <i className="ri-time-line text-xs" />
                  {course.start_time} {course.end_time ? `— ${course.end_time}` : ""}
                </p>
              )}
              {course.location && (
                <p className="text-xs text-gray-700 font-bold flex items-center gap-1.5 mt-1 pt-1.5 border-t border-blue-100/60">
                  <i className="ri-door-open-line text-sm text-[#253C7D]" />
                  <span>Venue / Room: <strong>{course.location}</strong></span>
                </p>
              )}

              {/* Equipment & Refreshments Badges */}
              {((course.special_requirements && course.special_requirements.length > 0) ||
                course.custom_requirement) && (
                <div className="pt-2 border-t border-blue-100/60">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                    Equipment &amp; Support:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(course.special_requirements || []).map((req) => (
                      <span
                        key={req}
                        className="px-2 py-0.5 bg-blue-100/80 text-[#253C7D] rounded-md text-[10px] font-bold flex items-center gap-1"
                      >
                        <i className="ri-tools-line" /> {req}
                      </span>
                    ))}
                    {course.custom_requirement && (
                      <span className="px-2 py-0.5 bg-blue-100/80 text-[#253C7D] rounded-md text-[10px] font-bold">
                        {course.custom_requirement}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {((course.refreshments && course.refreshments.length > 0) ||
                course.custom_refreshment) && (
                <div className="pt-2 border-t border-blue-100/60">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                    Refreshments &amp; Catering:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {(course.refreshments || []).map((ref) => (
                      <span
                        key={ref}
                        className="px-2 py-0.5 bg-emerald-100/80 text-emerald-800 rounded-md text-[10px] font-bold flex items-center gap-1"
                      >
                        <i className="ri-cup-line" /> {ref}
                      </span>
                    ))}
                    {course.custom_refreshment && (
                      <span className="px-2 py-0.5 bg-emerald-100/80 text-emerald-800 rounded-md text-[10px] font-bold">
                        {course.custom_refreshment}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
    </>
  );
}
