import type { PrismaClient } from '@prisma/client';
import { prisma } from '../../../../config/database.js';
import { NotFoundError } from '../../../../utils/http-error.js';
import type { CatalogResponse, Course, CourseDetail, LearnerFilter, LearnerPage, LocationType } from '../training.types.js';
import {
  canEnrollCourse, canManageCourse, canSeeCourse, catalogStats, courseScopeWhere, isoDate, learnerStatus, stripScheduleMeta, summarizeCourse,
  type TrainingAccess,
} from '../training-rules.js';
import { resolveCoverUrl, type CoverUrlResolver } from './training-cover-url.js';

export type TrainingDb = Pick<PrismaClient, 'training_courses' | 'training_enrollments' | 'employees' | '$transaction'>;
export type TrainingCaller = TrainingAccess & { employeeId: string | null };

/** Enrollments that count: not soft-deleted, not dropped, and of an existing employee. */
export const LIVE_ENROLLMENTS = { deleted_at: null, status: { not: 'dropped' }, employees: { deleted_at: null } };

const courseInclude = {
  branches: { select: { name: true } },
  training_enrollments: {
    where: LIVE_ENROLLMENTS,
    select: { employee_id: true, status: true, progress: true, certificate_issued: true, due_date: true },
  },
} as const;

export const fullName = (person: { first_name: string; last_name: string }) => `${person.first_name} ${person.last_name}`.trim();

export async function findVisibleCourse(db: Pick<TrainingDb, 'training_courses'>, access: TrainingAccess, id: string) {
  const course = await db.training_courses.findFirst({ where: { id, deleted_at: null }, include: courseInclude });
  if (!course || !canSeeCourse(access, course.branch_id)) throw new NotFoundError('Training course not found');
  return course;
}

type CourseRow = Awaited<ReturnType<typeof findVisibleCourse>>;

export async function toCourse(row: CourseRow, coverUrl: CoverUrlResolver, origin?: string): Promise<Course> {
  const { breakdown: _breakdown, ...summary } = summarizeCourse(row.training_enrollments, row.finish_by);
  return {
    id: row.id,
    title: row.title,
    category: row.category ?? 'General',
    branchId: row.branch_id,
    branchName: row.branches?.name ?? null,
    durationHours: row.duration_hours === null ? null : Number(row.duration_hours),
    date: isoDate(row.scheduled_date),
    startTime: row.start_time?.slice(0, 5) ?? null,
    endTime: row.end_time?.slice(0, 5) ?? null,
    locationType: row.location_type as LocationType | null,
    roomId: row.meeting_room_id,
    location: row.location,
    instructor: row.instructor,
    coverUrl: await coverUrl(row.cover_image_url, origin),
    ...summary,
  };
}

export function createTrainingService(db: TrainingDb = prisma, coverUrl: CoverUrlResolver = resolveCoverUrl) {
  return {
    async catalog(access: TrainingCaller, branchId?: string, origin?: string): Promise<CatalogResponse> {
      const rows = await db.training_courses.findMany({
        where: { deleted_at: null, ...courseScopeWhere(access, branchId) },
        include: courseInclude,
        orderBy: { created_at: 'desc' },
      });
      return {
        canManage: access.global || access.hasModule,
        stats: catalogStats(rows.flatMap((row) => row.training_enrollments)),
        courses: await Promise.all(rows.map((row) => toCourse(row, coverUrl, origin))),
      };
    },

    async course(access: TrainingCaller, id: string, origin?: string): Promise<CourseDetail> {
      const row = await findVisibleCourse(db, access, id);
      return {
        ...await toCourse(row, coverUrl, origin),
        description: stripScheduleMeta(row.description),
        breakdown: summarizeCourse(row.training_enrollments, row.finish_by).breakdown,
        canManage: canManageCourse(access, row.branch_id),
        canEnroll: canEnrollCourse(access, row.branch_id),
      };
    },

    /** Module holders see the team (their branch only unless global); everyone else sees their own row. */
    async learners(access: TrainingCaller, id: string, query: { filter: 'all' | LearnerFilter; page: number; pageSize: number }): Promise<LearnerPage> {
      await findVisibleCourse(db, access, id);
      const team = access.global || access.hasModule;
      if (!team && !access.employeeId) return { rows: [], total: 0, counts: { all: 0, notStarted: 0, inProgress: 0, finished: 0 } };
      const enrollments = await db.training_enrollments.findMany({
        where: {
          ...LIVE_ENROLLMENTS,
          course_id: id,
          ...(team ? {} : { employee_id: access.employeeId! }),
          ...(team && !access.global ? { employees: { deleted_at: null, branch_id: access.branchId } } : {}),
        },
        select: { id: true, employee_id: true, status: true, progress: true, employees: { select: { first_name: true, last_name: true, department: true } } },
      });
      const all = enrollments.map((row) => ({
        id: row.id, employeeId: row.employee_id, name: fullName(row.employees), department: row.employees.department,
        progress: row.progress, status: learnerStatus(row),
      })).sort((a, b) => a.name.localeCompare(b.name));
      const count = (status: string) => all.filter((row) => row.status === status).length;
      const matching = query.filter === 'all' ? all : all.filter((row) => row.status === query.filter);
      const start = (query.page - 1) * query.pageSize;
      return {
        rows: matching.slice(start, start + query.pageSize),
        total: matching.length,
        counts: { all: all.length, notStarted: count('not_started'), inProgress: count('in_progress'), finished: count('finished') },
      };
    },
  };
}

export const trainingService = createTrainingService();
