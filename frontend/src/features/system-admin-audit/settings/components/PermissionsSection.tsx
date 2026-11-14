import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { Link } from "react-router-dom";
import { PERMISSION_COLUMNS } from "../constants";
import type { AppRole } from "../types";

export function PermissionsSection() {
  const $ui = useAppUiText();
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(true);

  useEffect(() => {
    // Administrators only; anyone else sees the empty state.
    api.get<AppRole[]>("/auth/admin/app-roles")
      .then((data) => setRoles(data || []))
      .catch(() => setRoles([]))
      .finally(() => setLoadingRoles(false));
  }, []);

  if (loadingRoles) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <span className="text-[13px]">{$ui("Loading roles...")}</span>
      </div>
    );
  }

  if (roles.length === 0) {
    return (
      <p className="text-[13px] text-muted-foreground">{$ui("No roles defined yet. Create roles from the")}{" "}
        <Link to="/admin" className="text-primary font-semibold hover:underline">{$ui("Admin Portal")}</Link>
        .
      </p>
    );
  }

  return (
    <div className="border border-border rounded-xl overflow-x-auto dark:bg-slate-900/60">
      <div className="min-w-[500px]">
        <div className="grid grid-cols-5 bg-muted px-5 py-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
          <span>{$ui("Role")}</span>
          {PERMISSION_COLUMNS.map((c) => (
            <span key={c.key}>{$ui(c.label)}</span>
          ))}
        </div>
        {roles.map((r) => (
          <div
            key={r.id}
            className="grid grid-cols-5 px-5 py-4 border-t border-gray-50 dark:border-slate-800 items-center"
          >
            <span className="text-[13px] font-medium text-foreground">
              {r.name}
            </span>
            {PERMISSION_COLUMNS.map((c) => (
              <span key={c.key} className="text-[13px] text-foreground">
                {r.is_admin || r.allowed_modules.includes("*")
                  ? $ui("Full")
                  : r.allowed_modules.includes(c.key)
                    ? $ui("Access")
                    : $ui("None")}
              </span>
            ))}
          </div>
        ))}
      </div>
      <div className="px-5 py-3 border-t border-gray-50 dark:border-slate-800 bg-muted">
        <Link
          to="/admin"
          className="text-[12px] text-primary dark:text-sky-400 font-semibold hover:underline"
        >{$ui("Manage roles in Admin Portal →")}</Link>
      </div>
    </div>
  );
}
