import type { Candidate } from "@/features/recruitment-onboarding";

export type CandidateLike = Partial<Candidate> & { id: string; full_name: string };
