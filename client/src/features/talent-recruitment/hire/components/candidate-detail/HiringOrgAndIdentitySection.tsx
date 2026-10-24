import { memo } from "react";
import type { Candidate } from "../../types";
import { PersonalIdentityCardGrid } from "./PersonalIdentityCardGrid";
import { OrgStructureCardGrid } from "./OrgStructureCardGrid";

interface HiringOrgAndIdentitySectionProps {
  candidate: Candidate;
  copiedField: string | null;
  onCopy: (text: string | null | undefined, label: string) => void;
}

export const HiringOrgAndIdentitySection = memo(function HiringOrgAndIdentitySection({
  candidate,
  copiedField,
  onCopy,
}: HiringOrgAndIdentitySectionProps) {
  return (
    <>
      <PersonalIdentityCardGrid
        candidate={candidate}
        copiedField={copiedField}
        onCopy={onCopy}
      />
      <OrgStructureCardGrid candidate={candidate} />
    </>
  );
});
