import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "src");

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("TopLayerDialog portals only when open and uses native showModal + closedby", () => {
  const src = read("shared/components/ui/TopLayerDialog.tsx");
  assert.match(src, /if \(!open \|\| typeof document === "undefined"\)\s*\{\s*return null;/);
  assert.match(src, /createPortal\(/);
  assert.match(src, /dialog\.showModal\(\)/);
  assert.match(src, /dialog\.close\(\)/);
  assert.match(src, /data-motion="none"/);
  assert.match(src, /closedby/);
  assert.match(src, /isOutsideDialogBounds/);
  assert.doesNotMatch(src, /role="dialog"|aria-modal/);
});

test("index.css configures attachment-preview-dialog ::backdrop without unconditional dialog display", () => {
  const css = read("index.css");
  assert.match(css, /\.attachment-preview-dialog\s*\{[\s\S]*overscroll-behavior:\s*contain/);
  assert.match(css, /\.attachment-preview-dialog::backdrop\s*\{[\s\S]*overscroll-behavior:\s*contain/);
  assert.doesNotMatch(css, /\.attachment-preview-dialog\s*\{[^}]*display\s*:/);
});

test("MediaLightboxModal resolves storage URLs, renders close button + error fallback, and avoids stale error state", () => {
  const src = read("features/self-service/components/outside-work/MediaLightboxModal.tsx");
  assert.match(src, /useStorageImage\(lightbox\?\.url\)/);
  assert.match(src, /<TopLayerDialog/);
  assert.match(src, /open=\{Boolean\(lightbox\)\}/);
  assert.match(src, /aria-label="Close"/);
  assert.match(src, /setFailedSrc\(null\)/);
  assert.match(src, /onError=\{.*setFailedSrc/);
});

test("TimeRequestInfoCards and EmployeeDetailSidebar delegate preview to MediaLightboxModal and reset on record change", () => {
  const timeReqSrc = read("features/attendance-scheduling/attendance-logs/components/time-requests/TimeRequestInfoCards.tsx");
  const empSrc = read("features/employees-hr/employees/components/profile/EmployeeDetailSidebar.tsx");

  assert.match(timeReqSrc, /<MediaLightboxModal/);
  assert.doesNotMatch(timeReqSrc, /className="fixed inset-0/);
  assert.match(timeReqSrc, /setLightboxImg\(null\);\s*\}, \[r\.id, r\.attachment_url\]/);

  assert.match(empSrc, /<MediaLightboxModal/);
  assert.doesNotMatch(empSrc, /className="fixed inset-0/);
  assert.match(empSrc, /setShowPhotoPreview\(false\);\s*\}, \[employee\.id, employee\.avatar_url\]/);
});

test("WorkingOutsidePage and CandidatesTabContent render single modal instances and reset stale preview state", () => {
  const workingOutsideSrc = read("features/working-outside/page.tsx");
  const candidatesSrc = read("features/recruitment-onboarding/recruitment/components/candidates/CandidatesTabContent.tsx");

  assert.equal((workingOutsideSrc.match(/<MediaLightboxModal\b/g) || []).length, 1);
  assert.match(workingOutsideSrc, /setLightbox\(null\);\s*\}, \[selectedRecord\?\.id\]/);

  assert.equal((candidatesSrc.match(/<CandidateCvPreviewModal\b/g) || []).length, 1);
  assert.match(candidatesSrc, /setPreviewCandidate\(/);
});

test("WarningFileViewerModal and CandidateCvPreviewModal resolve storage URLs in TopLayerDialog", () => {
  const warningModalSrc = read("features/employees-hr/warnings/components/WarningFileViewerModal.tsx");
  const warningFieldSrc = read("features/employees-hr/warnings/components/WarningAttachmentField.tsx");
  const cvModalSrc = read("features/recruitment-onboarding/recruitment/components/modals/CandidateCvPreviewModal.tsx");
  const cvViewerSrc = read("features/recruitment-onboarding/recruitment/components/modals/cv-preview/CandidateCvVisualViewer.tsx");

  assert.match(warningModalSrc, /useStorageImage\(url\)/);
  assert.match(warningModalSrc, /<TopLayerDialog/);
  assert.match(warningFieldSrc, /URL\.revokeObjectURL/);
  assert.match(warningFieldSrc, /setPreviewState\(null\)/);

  assert.match(cvModalSrc, /useStorageImage\(isOpen \? fileUrl : null\)/);
  assert.match(cvModalSrc, /<TopLayerDialog/);
  assert.match(cvViewerSrc, /onError=/);
});
