import { z } from 'zod';
import { dateOnly, timeOnly, uuid } from '../shared/booking-helpers.js';

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const isHttpUrl = (value: string) => {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
};

export const courseBody = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  category: z.enum(['Compliance', 'Onboarding', 'Skills', 'Leadership', 'General']),
  branchId: uuid.nullable(),
  date: dateOnly,
  startTime: timeOnly,
  endTime: timeOnly,
  locationType: z.enum(['room', 'online', 'offsite']),
  roomId: uuid.nullable().optional(),
  location: text(2000),
  instructor: text(200),
  description: text(20000),
  finishBy: z.iso.date().nullable().optional(),
}).strict().superRefine((input, ctx) => {
  const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  if (input.endTime.slice(0, 5) <= input.startTime.slice(0, 5)) fail('endTime', 'End time must be after start time');
  if (input.locationType === 'room' && !input.roomId) fail('roomId', 'Choose a meeting room');
  if (input.locationType === 'online' && !isHttpUrl(input.location ?? '')) fail('location', 'Enter a meeting link starting with http:// or https://');
  if (input.locationType === 'offsite' && !input.location) fail('location', 'Enter the address');
});
