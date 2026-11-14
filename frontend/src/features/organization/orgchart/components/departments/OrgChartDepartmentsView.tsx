import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import { Link } from "react-router-dom";
import type { Employee } from "../../types";
import { DEPT_COLORS } from "../../constants";

interface OrgChartDepartmentsViewProps {
  employees: Employee[];
  searchTerm: string;
  onSelectEmployee: (emp: Employee) => void;
}

export const OrgChartDepartmentsView = memo(function OrgChartDepartmentsView({
  employees,
  searchTerm,
  onSelectEmployee,
}: OrgChartDepartmentsViewProps) {
  const $ui = useAppUiText();
  // Group employees by department
  const deptGroups = useMemo(() => {
    const groups: Record<
      string,
      {
        department: string;
        leads: Employee[];
        members: Employee[];
        total: number;
      }
    > = {};

    employees.forEach((emp) => {
      const dept = emp.department || "General";
      if (!groups[dept]) {
        groups[dept] = {
          department: dept,
          leads: [],
          members: [],
          total: 0,
        };
      }
      groups[dept].total += 1;

      // Determine if lead: role contains Manager/Lead/Head/Director/Chief/Officer
      const isLead =
        /manager|lead|head|director|chief|president|officer/i.test(emp.role) ||
        !emp.reports_to;

      if (isLead) {
        groups[dept].leads.push(emp);
      } else {
        groups[dept].members.push(emp);
      }
    });

    return Object.values(groups).sort((a, b) => b.total - a.total);
  }, [employees]);

  const filteredGroups = useMemo(() => {
    if (!searchTerm.trim()) return deptGroups;
    const q = searchTerm.toLowerCase();
    return deptGroups
      .map((g) => {
        const matchesDept = g.department.toLowerCase().includes(q);
        const filteredLeads = g.leads.filter(
          (e) =>
            `${e.last_name} ${e.first_name} ${e.role}`.toLowerCase().includes(q)
        );
        const filteredMembers = g.members.filter(
          (e) =>
            `${e.last_name} ${e.first_name} ${e.role}`.toLowerCase().includes(q)
        );

        if (matchesDept) return g;
        if (filteredLeads.length > 0 || filteredMembers.length > 0) {
          return {
            ...g,
            leads: filteredLeads,
            members: filteredMembers,
            total: filteredLeads.length + filteredMembers.length,
          };
        }
        return null;
      })
      .filter(Boolean) as typeof deptGroups;
  }, [deptGroups, searchTerm]);

  if (filteredGroups.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-3xl border border-border p-8 shadow-2xs">
        <i className="ri-team-line text-4xl text-gray-300 dark:text-foreground mb-3 block" />
        <p className="text-sm font-semibold text-foreground">{$ui("No departments match your filter.")}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      {filteredGroups.map((group) => {
        const deptColor = DEPT_COLORS[group.department] || "bg-primary";

        return (
          <div
            key={group.department}
            className="bg-white rounded-3xl border border-border shadow-2xs hover:shadow-md transition-all overflow-hidden flex flex-col"
          >
            {/* Department Card Header */}
            <div className="p-5 border-b border-border bg-gradient-to-r from-gray-50 via-white to-transparent dark:from-slate-800/80 dark:via-slate-900 dark:to-transparent flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-3.5 h-3.5 rounded-full ${deptColor}`} />
                <h3 className="text-base font-bold text-foreground">{group.department}</h3>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-muted text-foreground">
                {group.total} {group.total === 1 ? $ui("Member") : $ui("Members")}
              </span>
            </div>

            <div className="p-5 space-y-4 flex-1">
              {/* Department Leads Section */}
              {group.leads.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
                    <i className="ri-shield-star-line text-amber-500 text-xs" />{$ui("Department Leadership")}</p>
                  <div className="space-y-2">
                    {group.leads.map((lead) => (
                      <div
                        key={lead.id}
                        onClick={() => onSelectEmployee(lead)}
                        className="p-3 rounded-2xl bg-amber-50/50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/70 transition-all cursor-pointer flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          {lead.avatar_url ? (
                            <img
                              src={lead.avatar_url}
                              alt=""
                              className="w-10 h-10 rounded-full object-cover border border-amber-200 dark:border-amber-700/60 shadow-2xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center">
                              {lead.first_name?.[0]}
                              {lead.last_name?.[0]}
                            </div>
                          )}
                          <div>
                            <p className="text-xs font-bold text-foreground">
                              {lead.last_name} {lead.first_name}
                            </p>
                            <p className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">{lead.role}</p>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200/60 dark:border-amber-800/60">{$ui("Lead")}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Department Staff Members */}
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">{$ui("Team Members (")}{group.members.length})
                </p>
                {group.members.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">{$ui("No additional staff in this department")}</p>
                ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {group.members.map((member) => (
                      <div
                        key={member.id}
                        onClick={() => onSelectEmployee(member)}
                        className="p-2.5 rounded-xl hover:bg-accent border border-transparent hover:border-border dark:hover:border-slate-700 transition-all cursor-pointer flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {member.avatar_url ? (
                            <img
                              src={member.avatar_url}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-foreground font-bold text-[11px] flex items-center justify-center shrink-0">
                              {member.first_name?.[0]}
                              {member.last_name?.[0]}
                            </div>
                          )}
                          <div className="truncate">
                            <p className="text-xs font-semibold text-foreground truncate">
                              {member.last_name} {member.first_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground truncate">{member.role}</p>
                          </div>
                        </div>

                        <Link
                          to={`/employees/${member.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="w-7 h-7 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground dark:hover:text-slate-200 shrink-0 cursor-pointer"
                          title={$ui("View Profile")}
                        >
                          <i className="ri-external-link-line text-xs" />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
});
