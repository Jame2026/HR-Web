export interface CourseScheduleMeta {
  scheduled_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  created_by_name?: string | null;
  special_requirements?: string[] | null;
  custom_requirement?: string | null;
  refreshments?: string[] | null;
  custom_refreshment?: string | null;
}

const META_REGEX = /<!--SCHEDULE_META:([\s\S]*?)-->/;

/**
 * Decodes scheduled session metadata from course description.
 */
export function decodeCourseDescription(
  fullDescription: string | null
): { description: string; meta: CourseScheduleMeta } {
  if (!fullDescription) {
    return { description: "", meta: {} };
  }
  const match = fullDescription.match(META_REGEX);
  if (!match) {
    return { description: fullDescription, meta: {} };
  }
  try {
    const meta: CourseScheduleMeta = JSON.parse(match[1]);
    const cleanDesc = fullDescription.replace(META_REGEX, "").trim();
    return { description: cleanDesc, meta };
  } catch {
    return { description: fullDescription, meta: {} };
  }
}
