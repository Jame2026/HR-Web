import { api } from "@/shared/lib/apiClient";
import type { OfferLetter } from "../../types";

export const OFFER_DECIDED_EVENT = "offer-flow-decided";

const AWAITING_APPROVAL = new Set(["pending_bu_ceo", "pending_hr_manager", "pending_hr_director", "pending_chairwoman"]);

/** True while the offer is being approved through an approval flow instead of the four fixed signatures. */
export function isInApprovalFlow(offer: OfferLetter): boolean {
  return offer.flow_can_decide !== undefined && AWAITING_APPROVAL.has(offer.status);
}

export async function decideFlowOffer(offerId: string, action: "approve" | "reject", text: string) {
  await api.post(
    `/recruitment/offers/${encodeURIComponent(offerId)}/decision`,
    action === "reject" ? { action, rejectionReason: text } : { action, notes: text || undefined },
  );
  window.dispatchEvent(new CustomEvent(OFFER_DECIDED_EVENT));
}
