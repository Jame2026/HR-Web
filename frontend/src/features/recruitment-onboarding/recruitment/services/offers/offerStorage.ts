import { api } from "@/shared/lib/apiClient";
import type { OfferLetter } from "../../types";

let offerCache: OfferLetter[] = [];

export function getLocalOffers(): OfferLetter[] {
  return offerCache;
}

export function setLocalOffers(offers: OfferLetter[]) {
  offerCache = offers;
}

export async function fetchOfferLetters(): Promise<OfferLetter[]> {
  const offers = await api.get<OfferLetter[]>("/recruitment/offers");
  setLocalOffers(offers);
  return offers;
}

export async function fetchCandidateOffer(candidateId: string): Promise<OfferLetter | null> {
  const offers = await api.get<OfferLetter[]>(
    `/recruitment/offers?candidateId=${encodeURIComponent(candidateId)}`
  );
  setLocalOffers([...offers, ...offerCache.filter((item) => !offers.some((offer) => offer.id === item.id))]);
  return offers[0] || null;
}

function createPayload(offer: OfferLetter) {
  return {
    candidate_id: offer.candidate_id,
    hiring_request_id: offer.hiring_request_id || null,
    job_posting_id: offer.job_posting_id || null,
    base_salary: Number(offer.base_salary),
    probation_salary: offer.probation_salary ?? null,
    probation_months: Number(offer.probation_months || 0),
    target_start_date: (offer.target_start_date || offer.start_date || "").slice(0, 10),
    allowances: offer.allowances || [],
    benefits_summary: offer.benefits_summary || null,
    special_terms: offer.special_terms || null,
    proposal_notes: offer.proposal_notes || null,
    employment_type: offer.employment_type,
    working_days: offer.working_days || null,
    working_time: offer.working_time || null,
    reporting_to: offer.reporting_to || null,
  };
}

function updatePayload(offer: OfferLetter) {
  return {
    base_salary: Number(offer.base_salary),
    probation_salary: offer.probation_salary ?? null,
    probation_months: Number(offer.probation_months || 0),
    target_start_date: (offer.target_start_date || offer.start_date || "").slice(0, 10),
    allowances: offer.allowances || [],
    benefits_summary: offer.benefits_summary || null,
    special_terms: offer.special_terms || null,
    proposal_notes: offer.proposal_notes || null,
    salary_approval_notes: offer.salary_approval_notes || null,
    hr_review_notes: offer.hr_review_notes || null,
    management_approval_notes: offer.management_approval_notes || null,
    job_title: offer.job_title,
    department: offer.department,
    division: offer.division || null,
    business_unit: offer.business_unit || null,
    reporting_to: offer.reporting_to || null,
    employment_type: offer.employment_type,
    working_days: offer.working_days || null,
    working_time: offer.working_time || null,
  };
}

async function findRemoteOffer(offer: OfferLetter): Promise<OfferLetter | null> {
  try {
    return await api.get<OfferLetter>(`/recruitment/offers/${encodeURIComponent(offer.id)}`);
  } catch {
    const offers = await api.get<OfferLetter[]>(
      `/recruitment/offers?candidateId=${encodeURIComponent(offer.candidate_id)}`
    );
    return offers.find((item) => item.offer_number === offer.offer_number) || null;
  }
}

export async function saveOfferLetter(offer: OfferLetter): Promise<OfferLetter> {
  const current = await findRemoteOffer(offer);
  let saved: OfferLetter;

  if (!current) {
    saved = await api.post<OfferLetter>("/recruitment/offers", createPayload(offer));
  } else if (current.status !== offer.status) {
    const actionByStatus: Partial<Record<OfferLetter["status"], "approve" | "issue" | "accept" | "reject">> = {
      pending_hr_manager: "approve",
      pending_hr_director: "approve",
      pending_chairwoman: "approve",
      approved: "approve",
      issued: "issue",
      accepted: "accept",
      rejected: "reject",
    };
    const action = actionByStatus[offer.status];
    if (!action) throw new Error(`Unsupported offer transition to ${offer.status}`);
    saved = await api.post<OfferLetter>(`/recruitment/offers/${encodeURIComponent(current.id)}/decision`, {
      action,
      notes: offer.salary_approval_notes || offer.hr_review_notes || offer.management_approval_notes || offer.decision_notes || undefined,
      rejectionReason: offer.rejection_reason || undefined,
    });
  } else {
    saved = await api.patch<OfferLetter>(`/recruitment/offers/${encodeURIComponent(current.id)}`, updatePayload(offer));
  }

  setLocalOffers([saved, ...offerCache.filter((item) => item.id !== saved.id)]);
  return saved;
}

export async function softDeleteOfferLetter(offerId: string, _deletedBy?: string): Promise<boolean> {
  await api.delete(`/recruitment/offers/${encodeURIComponent(offerId)}`);
  setLocalOffers(offerCache.filter((offer) => offer.id !== offerId));
  return true;
}

export async function restoreOfferLetter(offerId: string): Promise<boolean> {
  const restored = await api.post<OfferLetter>(`/recruitment/offers/${encodeURIComponent(offerId)}/restore`);
  setLocalOffers([restored, ...offerCache.filter((offer) => offer.id !== restored.id)]);
  return true;
}

export const deleteOfferLetter = softDeleteOfferLetter;

/** Permanent deletion is intentionally unsupported; records are retained in the recycle bin. */
export async function deleteForeverOfferLetter(_offerId: string): Promise<boolean> {
  throw new Error("Permanent offer deletion is disabled. Move the offer to the recycle bin instead.");
}
