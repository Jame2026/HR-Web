import { supabase } from "@/lib/supabase";
import { api } from "@/shared/lib/apiClient";
import type { Candidate, CandidateApplication, Interview, Job } from "../../types";

export interface LoadedCandidateData {
  candidate: Candidate | null;
  interviews: Interview[];
  jobs: Job[];
  resolvedCandidateId?: string;
}

/**
 * Resolves whether the provided ID might actually belong to an offer letter,
 * candidate approval (CAF), or interview, and retrieves the true candidate ID.
 */
export async function resolveCandidateIdFallback(cid: string): Promise<string | null> {
  // 1. Check local offer letter store
  try {
    const raw = localStorage.getItem("hrm_offer_letters_store");
    if (raw) {
      const list = JSON.parse(raw);
      const found = list.find((o: any) => o.id === cid);
      if (found?.candidate_id) return found.candidate_id;
    }
  } catch (_e) { /* localStorage unavailable or malformed – skip */ }
  try {
    const { data: offRow } = await supabase
      .from("offer_letters")
      .select("candidate_id")
      .eq("id", cid)
      .maybeSingle();
    if (offRow?.candidate_id) return offRow.candidate_id;
  } catch (_e) { /* Supabase unavailable – skip */ }
  try {
    const { data: cafRow } = await supabase
      .from("candidate_approvals")
      .select("candidate_id")
      .eq("id", cid)
      .maybeSingle();
    if (cafRow?.candidate_id) return cafRow.candidate_id;
  } catch (_e) { /* Supabase unavailable – skip */ }
  try {
    const { data: ivRow } = await supabase
      .from("interviews")
      .select("candidate_id")
      .eq("id", cid)
      .maybeSingle();
    if (ivRow?.candidate_id) return ivRow.candidate_id;
  } catch (_e) { /* Supabase unavailable – skip */ }

  return null;
}

export async function fetchCandidateBundle(candidateId: string): Promise<LoadedCandidateData> {
  const [{ data: c }, { data: ivs }, { data: apps }, { data: j }] = await Promise.all([
    api.get<Candidate>(`/recruitment/candidates/${candidateId}`).then((data) => ({ data })),
    supabase
      .from("interviews")
      .select("*, employees(id, first_name, last_name, avatar_url, role, department, branch_id)")
      .eq("candidate_id", candidateId)
      .is("deleted_at", null)
      .order("scheduled_at", { ascending: false }),
    api.get<CandidateApplication[]>(`/recruitment/candidates/${candidateId}/applications`).then((data) => ({ data })),
    api.get<Job[]>("/recruitment/jobs?status=active").then((data) => ({ data })),
  ]);

  let cand = c as unknown as Candidate | null;
  const availableJobs = ((j as unknown as Job[]) || []).sort((a, b) => a.title.localeCompare(b.title));
  if (cand) {
    cand.applications = (apps as any) || [];
  }

  return {
    candidate: cand,
    interviews: (ivs as unknown as Interview[]) || [],
    jobs: availableJobs,
  };
}
