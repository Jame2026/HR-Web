import { api } from "@/shared/lib/apiClient";
import type { JobDescriptionTemplate } from "../types";

export interface JdTemplateInput {
  title: string;
  department: string;
  business_unit: string | null;
  job_summary: string;
  responsibilities: string;
  requirements: string;
  qualifications: string;
  reporting_line: string | null;
}

export const listJdTemplates = () => api.get<JobDescriptionTemplate[]>("/recruitment/jd-templates");

export const createJdTemplate = (input: JdTemplateInput) =>
  api.post<JobDescriptionTemplate>("/recruitment/jd-templates", input);

export const updateJdTemplate = (id: string, input: JdTemplateInput) =>
  api.patch<JobDescriptionTemplate>(`/recruitment/jd-templates/${id}`, input);

export const deleteJdTemplate = (id: string) => api.delete<{ id: string }>(`/recruitment/jd-templates/${id}`);
