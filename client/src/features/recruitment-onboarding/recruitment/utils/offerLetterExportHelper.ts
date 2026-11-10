import type { OfferLetter } from "../types";
import { exportOfferLetterPdf } from "../exports/exportOfferLetterPdf";
import { exportOfferLetterWord } from "../exports/exportOfferLetterWord";

export function isOfferAtHrBranch(offer: OfferLetter): boolean {
  return /hr\s*division|human\s*resource|\bhr\b/i.test(
    [offer.business_unit, offer.department, offer.division].filter(Boolean).join(" ")
  ) || offer.branch_id === "68b6c801-3581-460a-9918-2c6b5434fc7c";
}

export function executeExportOfferPdf(offer: OfferLetter) {
  exportOfferLetterPdf(offer, undefined, isOfferAtHrBranch(offer));
}

export async function executeExportOfferWord(offer: OfferLetter) {
  await exportOfferLetterWord(offer, undefined, isOfferAtHrBranch(offer));
}
