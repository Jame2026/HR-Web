import { memo } from "react";
import type { Candidate } from "../../types";
import { EmploymentTermsCardGrid } from "./EmploymentTermsCardGrid";
import { CompensationPayrollCardGrid } from "./CompensationPayrollCardGrid";
import { CommunicationContactsCardGrid } from "./CommunicationContactsCardGrid";

interface HiringTermsAndPayrollSectionProps {
  candidate: Candidate;
  copiedField: string | null;
  onCopy: (text: string | null | undefined, label: string) => void;
}

export const HiringTermsAndPayrollSection = memo(function HiringTermsAndPayrollSection({
  candidate,
  copiedField,
  onCopy,
}: HiringTermsAndPayrollSectionProps) {
  return (
    <>
      <EmploymentTermsCardGrid candidate={candidate} />
      <CompensationPayrollCardGrid
        candidate={candidate}
        copiedField={copiedField}
        onCopy={onCopy}
      />
      <CommunicationContactsCardGrid
        candidate={candidate}
        copiedField={copiedField}
        onCopy={onCopy}
      />
    </>
  );
});
