import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { extractAllMedia } from "../src/features/working-outside/outsideMedia.ts";
import { attachmentKind, isPreviewableKind } from "../src/shared/lib/attachmentFile.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const detailMediaSrc = fs.readFileSync(
  path.join(frontendRoot, "src/features/working-outside/components/DetailMediaCard.tsx"),
  "utf8",
);
const lightboxSrc = fs.readFileSync(
  path.join(frontendRoot, "src/features/self-service/components/outside-work/MediaLightboxModal.tsx"),
  "utf8",
);

const HEX32 = "0123456789abcdef0123456789abcdef";

test("string URLs recover clean filenames and classify PDF as View and DOCX/XLSX as Download-only", () => {
  const media = extractAllMedia({
    work_media_urls: [
      `https://s3.example/bucket/private/working-outside/check-in/${HEX32}_visit_report.pdf`,
      `https://s3.example/bucket/private/working-outside/check-in/${HEX32}_notes.docx`,
      `https://s3.example/bucket/private/working-outside/check-in/${HEX32}_summary.xlsx`,
    ],
  });

  assert.equal(media.length, 3);
  assert.deepEqual(
    media.map((m) => ({ name: m.name, kind: attachmentKind(m.name, m.mimeType, m.url) })),
    [
      { name: "visit_report.pdf", kind: "pdf" },
      { name: "notes.docx", kind: "word" },
      { name: "summary.xlsx", kind: "excel" },
    ],
  );
  assert.equal(isPreviewableKind("pdf"), true);
  assert.equal(isPreviewableKind("word"), false);
  assert.equal(isPreviewableKind("excel"), false);
});

test("hash-only media URLs use friendly names with extensions and open as image/video", () => {
  const media = extractAllMedia({
    work_image_url: `https://s3.example/bucket/public/working-outside/check-in/${HEX32}.jpg`,
    work_media_urls: [
      `https://s3.example/bucket/public/working-outside/check-in/${HEX32}.jpg`,
      `https://s3.example/bucket/private/outside-work/id/in/${HEX32}.mp4`,
    ],
    work_check_out_media_urls: [
      `https://s3.example/bucket/private/working-outside/check-out/${HEX32}_proof.png`,
    ],
  });

  assert.equal(media.length, 3);
  assert.equal(media[0].name, "Check-in Photo.jpg");
  assert.equal(attachmentKind(media[0].name, media[0].mimeType, media[0].url), "image");

  assert.equal(media[1].name, "Check-in Video.mp4");
  assert.equal(attachmentKind(media[1].name, media[1].mimeType, media[1].url), "video");

  assert.equal(media[2].name, "proof.png");
  assert.equal(attachmentKind(media[2].name, media[2].mimeType, media[2].url), "image");
});

test("explicit object names win over placeholder names and image fallbacks", () => {
  const url = `https://s3.example/bucket/public/working-outside/check-in/${HEX32}_img.jpg`;
  const pdfUrl = `https://s3.example/bucket/private/working-outside/check-in/${HEX32}_signed.pdf`;
  const media = extractAllMedia({
    work_image_url: url,
    work_media_urls: [
      { url, name: "Client Office Photo.jpg", type: "image" },
      { url: pdfUrl, name: "Media attachment", type: "image" },
    ],
  });

  assert.equal(media.length, 2);
  assert.equal(media[0].name, "Client Office Photo.jpg");
  assert.equal(attachmentKind(media[0].name, media[0].mimeType, media[0].url), "image");

  // Even a legacy object with placeholder name + type:"image" on a .pdf URL classifies as pdf.
  assert.equal(media[1].name, "signed.pdf");
  assert.equal(attachmentKind(media[1].name, media[1].mimeType, media[1].url), "pdf");
});

test("extensionless work_image_url still resolves as image", () => {
  const media = extractAllMedia({
    work_image_url: "https://cdn.example/legacy/image-without-ext",
  });
  assert.equal(media.length, 1);
  assert.equal(attachmentKind(media[0].name, media[0].mimeType, media[0].url), "image");
});

test("DetailMediaCard only opens lightbox for image/video and MediaLightboxModal resolves storage URLs", () => {
  assert.match(detailMediaSrc, /const isLightboxable = kind === "image" \|\| kind === "video";/);
  assert.match(detailMediaSrc, /onView=\{isLightboxable && onOpenLightbox \? \(\) => onOpenLightbox\(item\.url, kind\) : undefined\}/);
  assert.match(lightboxSrc, /useStorageImage\(lightbox\?\.url\)/);
});
