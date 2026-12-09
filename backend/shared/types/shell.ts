
export interface EmployeeSummary {
  id: string;
  employeeCode: string | null;
  fullName: string | null;
  department: string | null;
  avatarUrl?: string | null;
  status: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** Announcement item for the global shell (Tier 1). */
export interface AnnouncementItem {
  id: string;
  title: string;
  category?: string | null;
  priority?: string | null;
  pinned: boolean;
  publishedAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

/** Notification item for the global shell (Tier 1). */
export interface NotificationItem {
  id: string;
  title: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShellProfile {
  id: string;
  email: string | null;
  name: string | null;
  role: string;
  branchId?: string | null;
  permissions: string[];
}

/** Aggregated Tier-1 payload returned by `GET /shell/bootstrap`. */
export interface GlobalBootstrapResponse {
  profile: ShellProfile;
  reference: Record<string, unknown[]>;
  organization: {
    departments: unknown[];
    branches: unknown[];
  };
  holidays: unknown[];
  settings: Record<string, unknown>;
  employeeDirectory: EmployeeSummary[];
  announcements: AnnouncementItem[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  syncCursor: string;
}

/** Delta payload returned by `GET /shell/sync?since=<cursor>`. */
export interface DeltaSyncResponse {
  changes: {
    employees: EmployeeSummary[];
    announcements: AnnouncementItem[];
    notifications: NotificationItem[];
  };
  unreadNotificationsCount: number;
  syncCursor: string;
}
