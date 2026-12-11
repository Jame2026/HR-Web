import { useCallback, useMemo, useState } from "react";
import type { AppRole } from "../../types";
import type { ReasonPolicy } from "./types";

/** One role's attendance reason policy. */
type ReasonMap = Map<number, ReasonPolicy>;

/** The server's stored policy for a role, defaulting on when a flag is absent. */
export function savedReasonsFor(role: AppRole): ReasonPolicy {
  return {
    late: role.attendance_late_reason ?? true,
    early: role.attendance_early_reason ?? true,
  };
}

/**
 * Draft state for the two per-role attendance reason flags.
 *
 * They live in their own `app_roles` columns, so they are drafted separately
 * from the module grants and can never be mistaken for a permission change.
 */
export function useReasonPolicyDraft(roles: AppRole[], canManageRoles: boolean) {
  const [draftReasons, setDraftReasons] = useState<ReasonMap>(() => new Map());

  /** The policy actually shown: the draft, else what the server has. */
  const reasonPolicyFor = useCallback(
    (role: AppRole): ReasonPolicy => draftReasons.get(role.id) ?? savedReasonsFor(role),
    [draftReasons],
  );

  /** Toggles one flag for one role. */
  const handleToggleReason = useCallback(
    (role: AppRole, key: keyof ReasonPolicy) => {
      if (!canManageRoles) return;
      const current = reasonPolicyFor(role);
      const next = { ...current, [key]: !current[key] };
      setDraftReasons((prev) => {
        const map = new Map(prev);
        map.set(role.id, next);
        return map;
      });
    },
    [canManageRoles, reasonPolicyFor],
  );

  /** Roles whose flags differ from the stored row. */
  const changedReasonRoles = useMemo(
    () =>
      roles.filter((role) => {
        const draft = draftReasons.get(role.id);
        if (!draft) return false;
        const saved = savedReasonsFor(role);
        return draft.late !== saved.late || draft.early !== saved.early;
      }),
    [roles, draftReasons],
  );

  const clearReasonDrafts = useCallback(() => setDraftReasons(new Map()), []);

  return { reasonPolicyFor, handleToggleReason, changedReasonRoles, clearReasonDrafts };
}
