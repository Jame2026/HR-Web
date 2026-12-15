import React from 'react';
import { cn } from '@/lib/utils';

export type StatusVariant =
  | 'APPROVED'
  | 'RECORDED'
  | 'PENDING'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PRESENT'
  | 'LATE'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'ACTIVE'
  | 'INACTIVE'
  | string;

interface StatusBadgeProps {
  status: StatusVariant;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
  tone?: StatusTone;
}

type StatusTone = 'success' | 'warning' | 'destructive' | 'info' | 'neutral';

/**
 * Tone classes come from the semantic palette (bg-success, bg-warning, …) so
 * badges stay consistent and dark-mode safe. Tinted backgrounds keep the
 * badge readable without hard-coding per-status color pairs.
 */
const toneClasses: Record<StatusTone, { bg: string; text: string; dot: string }> = {
  success: { bg: 'bg-success/10', text: 'text-success', dot: 'bg-success' },
  warning: { bg: 'bg-warning/10', text: 'text-warning', dot: 'bg-warning' },
  destructive: { bg: 'bg-destructive/10', text: 'text-destructive', dot: 'bg-destructive' },
  info: { bg: 'bg-info/10', text: 'text-info', dot: 'bg-info' },
  neutral: { bg: 'bg-muted', text: 'text-foreground', dot: 'bg-muted-foreground' },
};

const statusToneMap: Record<string, StatusTone> = {
  APPROVED: 'success',
  RECORDED: 'info',
  ACTIVE: 'success',
  PRESENT: 'success',
  COMPLETED: 'success',

  PENDING: 'warning',
  LATE: 'warning',
  HALF_DAY: 'warning',
  MAINTENANCE: 'warning',
  SUSPENDED: 'warning',

  REJECTED: 'destructive',
  ABSENT: 'destructive',

  CANCELLED: 'neutral',
  INACTIVE: 'neutral',
  RETIRED: 'neutral',
  EXPIRED: 'neutral',
  DRAFT: 'neutral',

  ASSIGNED: 'info',
  IN_PROGRESS: 'info',
  ON_LEAVE: 'info',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  className = '',
  tone: toneOverride,
}) => {
  const normalized = String(status || '').toUpperCase().replace(/[\s-]+/g, '_');
  const tone = toneClasses[toneOverride || statusToneMap[normalized] || 'neutral'];

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  return (
    <span
      className={cn(`inline-flex items-center gap-1.5 rounded-sm border border-current/10 ${tone.bg} ${tone.text} ${sizeClasses}`, className)}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      <span>{label || status}</span>
    </span>
  );
};
