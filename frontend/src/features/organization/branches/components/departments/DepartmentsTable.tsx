import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo } from "react";
import { DepartmentActionMenu } from "./DepartmentActionMenu";
import { DepartmentStatusFilter } from "./DepartmentStatusFilter";
import type { Department } from "../../types";

interface DepartmentsTableProps {
  departments: Department[];
  loading: boolean;
  canManage?: boolean;
  onCreateNew: () => void;
  onView: (dept: Department) => void;
  onEdit: (dept: Department) => void;
  onToggleStatus: (dept: Department) => void;
  onDelete: (dept: Department) => void;
}

type SortField = "name" | "parent" | "head" | "sort_order";
type SortDirection = "asc" | "desc";

export function DepartmentsTable({
  departments,
  loading,
  canManage = true,
  onCreateNew,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: DepartmentsTableProps) {
  const $ui = useAppUiText();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "disabled">("all");
  const [sortField, setSortField] = useState<SortField>("sort_order");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const filteredAndSorted = useMemo(() => {
    let result = [...departments];

    // Status filter
    if (statusFilter !== "all") {
      result = result.filter((d) => (d.status || "active") === statusFilter);
    }

    // Search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) =>
          d.name?.toLowerCase().includes(q) ||
          d.parent_department_name?.toLowerCase().includes(q) ||
          d.head_of_department_name?.toLowerCase().includes(q)
      );
    }

    // Sort
    result.sort((a, b) => {
      let valA: string | number = "";
      let valB: string | number = "";

      if (sortField === "name") {
        valA = a.name || "";
        valB = b.name || "";
      } else if (sortField === "parent") {
        valA = a.parent_department_name || "";
        valB = b.parent_department_name || "";
      } else if (sortField === "head") {
        valA = a.head_of_department_name || "";
        valB = b.head_of_department_name || "";
      } else if (sortField === "sort_order") {
        valA = a.sort_order ?? 0;
        valB = b.sort_order ?? 0;
      }

      if (typeof valA === "number" && typeof valB === "number") {
        return sortDirection === "asc" ? valA - valB : valB - valA;
      }

      return sortDirection === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });

    return result;
  }, [departments, search, statusFilter, sortField, sortDirection]);

  return (
    <div className="bg-white rounded-xl border border-border shadow-2xs overflow-hidden">
      {/* Top Bar with Title and Create Button */}
      <div className="px-6 py-4 border-b border-border flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">{$ui("Departments")}</h2>
        {canManage && (
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2b8de3] hover:bg-[#2272b8] text-white text-xs font-semibold rounded shadow-2xs cursor-pointer transition-colors"
          >
            <i className="ri-add-circle-line text-sm" />
            <span>{$ui("Create New Department")}</span>
          </button>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="px-6 py-3 border-b border-border flex items-center justify-between gap-4">
        {/* Search input with blue magnifying glass icon */}
        <div className="relative flex items-center max-w-sm w-full">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={$ui("Search...")}
            className="w-full pl-3 pr-10 py-1.5 bg-white border border-input rounded-l text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#2b8de3]"
          />
          <button
            type="button"
            className="px-3 py-1.5 bg-[#2b8de3] text-white rounded-r border border-[#2b8de3] flex items-center justify-center cursor-pointer hover:bg-[#2272b8] transition-colors"
          >
            <i className="ri-search-line text-xs" />
          </button>
        </div>

        {/* Status Filter Pill */}
        <DepartmentStatusFilter
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
        />
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-border text-foreground font-semibold bg-muted">
              <th className="py-3 px-6 w-16">{$ui("No.")}</th>
              <th
                onClick={() => handleSort("name")}
                className="py-3 px-6 cursor-pointer select-none hover:text-[#2b8de3] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>{$ui("Department Name")}</span>
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>
              <th
                onClick={() => handleSort("parent")}
                className="py-3 px-6 cursor-pointer select-none hover:text-[#2b8de3] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>{$ui("Parent Department")}</span>
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>
              <th
                onClick={() => handleSort("head")}
                className="py-3 px-6 cursor-pointer select-none hover:text-[#2b8de3] transition-colors"
              >
                <div className="flex items-center gap-1.5">
                  <span>{$ui("Head of Department")}</span>
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>
              <th className="py-3 px-6 text-right w-24"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-foreground">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-muted-foreground">
                  <div className="inline-flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#2b8de3] border-t-transparent rounded-full animate-spin" />
                    <span>{$ui("Loading departments...")}</span>
                  </div>
                </td>
              </tr>
            ) : filteredAndSorted.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-muted-foreground">{$ui("No departments found.")}</td>
              </tr>
            ) : (
              filteredAndSorted.map((dept, index) => {
                const isDisabled = dept.status === "disabled";
                return (
                  <tr
                    key={dept.id || index}
                    className="hover:bg-accent transition-colors"
                  >
                    <td className="py-3 px-6 font-normal text-foreground">
                      {index + 1}
                    </td>
                    <td className="py-3 px-6">
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-semibold uppercase text-foreground">
                          {dept.name}
                        </span>
                        {isDisabled && (
                          <span className="inline-block px-1.5 py-0.5 bg-[#f0ad4e] text-white text-[9.5px] font-semibold rounded leading-none shadow-2xs">{$ui("Disabled")}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-6 uppercase text-foreground">
                      {dept.parent_department_name || "—"}
                    </td>
                    <td className="py-3 px-6 text-foreground">
                      {dept.head_of_department_name || "—"}
                    </td>
                    <td className="py-3 px-6 text-right">
                      {canManage && (
                        <DepartmentActionMenu
                          department={dept}
                          onView={onView}
                          onEdit={onEdit}
                          onToggleStatus={onToggleStatus}
                          onDelete={onDelete}
                        />
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
