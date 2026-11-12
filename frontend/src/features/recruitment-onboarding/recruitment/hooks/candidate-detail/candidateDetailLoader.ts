import { api } from "@/shared/lib/apiClient";
import type { Candidate, CandidateApplication, Interview, Job } from "../../types";

export interface LoadedCandidateData {
  candidate: Candidate | null;
  interviews: Interview[];
  jobs: Job[];
  resolvedCandidateId?: string;
}

/** Resolves a recruitment record ID to its candidate through the authenticated API. */
export async function resolveCandidateIdFallback(cid: string): Promise<string | null> {
  try {
    const resolved = await api.get<{ candidateId: string } | null>(
      `/recruitment/candidates/resolve/${encodeURIComponent(cid)}`,
    );
    return resolved?.candidateId || null;
  } catch {
    return null;
  }
}

export async function fetchCandidateBundle(candidateId: string): Promise<LoadedCandidateData> {
  const [candidate, interviews, applications, jobs] = await Promise.all([
    api.get<Candidate>(`/recruitment/candidates/${candidateId}`),
    api.get<Interview[]>(`/recruitment/candidates/${candidateId}/interviews`),
    api.get<CandidateApplication[]>(`/recruitment/candidates/${candidateId}/applications`),
    api.get<Job[]>("/recruitment/jobs?status=active"),
  ]);

  if (candidate) candidate.applications = applications;

  return {
    candidate: candidate || null,
    interviews,
    jobs: jobs.sort((a, b) => a.title.localeCompare(b.title)),
  };
}
