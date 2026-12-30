/**
 * API contract for the Training module. All routes are under /meetings-training/training and reply
 * `{ success: true, data }`. The `training` module and the caller's branch are enforced on the server.
 *
 * GET    /catalog?branchId=             -> CatalogResponse
 * GET    /courses/:id                   -> CourseDetail
 * GET    /courses/:id/learners?filter=&page=&pageSize=  -> LearnerPage (non-managers: own row only)
 * GET    /courses/:id/eligible          -> EligibleStaff (managers only)
 * POST   /courses/:id/enroll            EnrollInput -> EnrollResult
 * POST   /courses                       CourseInput -> Course
 * PUT    /courses/:id                   CourseInput -> Course
 * PUT    /courses/:id/cover             raw JPG/PNG/WebP body, max 5 MB -> Course
 * DELETE /courses/:id/cover             -> Course
 */
export type CourseCategory = 'Compliance' | 'Onboarding' | 'Skills' | 'Leadership' | 'General';
export type LocationType = 'room' | 'online' | 'offsite';
export type LearnerFilter = 'all' | 'not_started' | 'in_progress' | 'finished';

export interface Course {
  id: string;
  title: string;
  /** Stored value; the client shows unknown ones as General. */
  category: string;
  /** null = company-wide. */
  branchId: string | null;
  branchName: string | null;
  durationHours: number | null;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  locationType: LocationType | null;
  roomId: string | null;
  location: string | null;
  instructor: string | null;
  /** Course finish_by, else the earliest due date among unfinished enrollments. */
  finishBy: string | null;
  /** A URL the browser can display, or null. */
  coverUrl: string | null;
  enrolled: number;
  /** Enrolled learners who have not finished. */
  unfinished: number;
  /** Average progress, 0-100. */
  progress: number;
  /** At least one learner, and all finished. */
  completed: boolean;
}

export interface CatalogResponse {
  canManage: boolean;
  stats: { activeLearners: number; completions: number; certificates: number; averageProgress: number };
  courses: Course[];
}

export interface CourseDetail extends Course {
  /** Without the hidden SCHEDULE_META comment. */
  description: string;
  breakdown: { finished: number; inProgress: number; notStarted: number };
  /** May edit the course and its cover. */
  canManage: boolean;
  /** May add learners (branch managers: also company-wide courses, own branch's staff only). */
  canEnroll: boolean;
}

export interface LearnerPage {
  rows: Array<{
    id: string; employeeId: string; name: string; department: string | null; progress: number;
    status: 'not_started' | 'in_progress' | 'finished';
  }>;
  total: number;
  counts: { all: number; notStarted: number; inProgress: number; finished: number };
}

export interface EligibleStaff {
  alreadyEnrolled: number;
  staff: Array<{ id: string; name: string; department: string | null; branch: string | null }>;
}

export interface EnrollInput { employeeIds: string[]; finishBy?: string | null }
export interface EnrollResult { enrolled: number; skipped: number }

export interface CourseInput {
  title: string;
  category: CourseCategory;
  branchId: string | null;
  date: string;
  startTime: string;
  endTime: string;
  locationType: LocationType;
  roomId?: string | null;
  /** Meeting URL (online) or address (off-site). */
  location?: string | null;
  instructor?: string | null;
  description?: string | null;
  finishBy?: string | null;
}
