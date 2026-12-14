import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import {
  attachmentExtension,
  attachmentKind,
  attachmentName,
  formatAttachmentSize,
  isOpenableUrl,
  isPreviewableKind,
  isStorageAttachmentUrl,
  openAttachment,
  setAttachmentUrlResolver,
  stripStorageIdPrefix,
} from "../src/shared/lib/attachmentFile.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");
const rowSrc = fs.readFileSync(
  path.join(frontendRoot, "src/shared/components/ui/AttachmentRow.tsx"),
  "utf8",
);

test("a PDF is classified as a PDF, not as an image", () => {
  // The reported bug: "Thong Dararithy-NSSF.pdf" rendered through an <img>.
  assert.equal(attachmentKind("Thong Dararithy-NSSF.pdf"), "pdf");
  assert.equal(isPreviewableKind("pdf"), true);
  assert.equal(isPreviewableKind("image"), true);
  assert.equal(isPreviewableKind("word"), false);
  assert.equal(isPreviewableKind("archive"), false);
});

test("every office and media type maps to its own kind", () => {
  const cases = [
    ["photo.JPG", "image"],
    ["clip.mp4", "video"],
    ["voice.m4a", "audio"],
    ["report.pdf", "pdf"],
    ["letter.docx", "word"],
    ["ledger.xlsx", "excel"],
    ["slides.pptx", "powerpoint"],
    ["backup.zip", "archive"],
    ["notes.txt", "text"],
    ["unknown.bin", "file"],
    ["no-extension", "file"],
  ];
  for (const [name, expected] of cases) {
    assert.equal(attachmentKind(name), expected, `${name} should be ${expected}`);
  }
});

test("the MIME type decides when the stored name is generic", () => {
  assert.equal(attachmentKind("download", "application/pdf"), "pdf");
  assert.equal(attachmentKind("file", "image/png"), "image");
  assert.equal(
    attachmentKind("file", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "excel",
  );
  // An octet-stream says nothing, so the name must decide.
  assert.equal(attachmentKind("scan.pdf", "application/octet-stream"), "pdf");
});

test("the name comes from the URL when no display name was stored", () => {
  assert.equal(attachmentName("https://cdn/x/247_Thong-Dararithy-NSSF.pdf"), "247_Thong-Dararithy-NSSF.pdf");
  assert.equal(attachmentName("https://cdn/x/a%20b.pdf?v=2"), "a b.pdf");
  assert.equal(attachmentName("", "Explicit.pdf"), "Explicit.pdf");
  assert.equal(attachmentName(null, null, "Attachment"), "Attachment");
});

test("the extension survives a query string", () => {
  assert.equal(attachmentExtension("https://cdn/x/doc.pdf?token=abc"), "pdf");
  assert.equal(attachmentExtension("photo.PNG"), "png");
  assert.equal(attachmentExtension("no-extension"), "");
});

test("sizes read the way the list shows them", () => {
  assert.equal(formatAttachmentSize(247 * 1024), "247 KB");
  assert.equal(formatAttachmentSize(1536), "1.5 KB");
  assert.equal(formatAttachmentSize(5 * 1024 * 1024), "5.0 MB");
  assert.equal(formatAttachmentSize(0), "");
  assert.equal(formatAttachmentSize(null), "");
  assert.equal(formatAttachmentSize(Number.NaN), "");
});

test("only real URLs are offered as View, never a '#' placeholder", () => {
  assert.equal(isOpenableUrl("https://cdn/x.pdf"), true);
  assert.equal(isOpenableUrl("/documents/x.pdf"), true);
  assert.equal(isOpenableUrl("blob:http://localhost/abc"), true);
  assert.equal(isOpenableUrl("#"), false);
  assert.equal(isOpenableUrl(""), false);
  assert.equal(isOpenableUrl(null), false);
});

test("the row labels a download as a download and offers both actions", () => {
  assert.match(rowSrc, /const viewLabel = isPreviewableKind\(kind\) \? \$ui\("View"\) : \$ui\("Download"\);/);
  assert.match(rowSrc, /onView \?\? \(canOpen \? \(\) => openAttachment\(url\) : undefined\)/);
  // A row with no URL must not render a dead button.
  assert.match(rowSrc, /\{view \? \(/);
  assert.match(rowSrc, /\{onRemove \? \(/);
});

test("the remove button carries the file name for assistive tech", () => {
  assert.match(rowSrc, /aria-label=\{`\$\{removeLabel \|\| \$ui\("Remove"\)\}: \$\{fileName\}`\}/);
});

test("generic display labels without an extension fall back to the URL extension", () => {
  assert.equal(attachmentExtension("Media attachment", "https://cdn/private/working-outside/abc_report.pdf"), "pdf");
  assert.equal(attachmentKind("Media attachment", null, "https://cdn/private/working-outside/abc_report.pdf"), "pdf");
  assert.equal(attachmentKind("Media attachment", null, "https://cdn/private/working-outside/abc_notes.docx"), "word");
  assert.equal(attachmentKind("Media attachment", null, "https://cdn/private/working-outside/abc_sheet.xlsx"), "excel");
  assert.equal(attachmentKind("Check-in Photo", null, "https://cdn/public/working-outside/abc_photo.jpg"), "image");
  assert.equal(attachmentKind("Media attachment", null, "https://cdn/private/working-outside/abc.mp4"), "video");
});

test("stripStorageIdPrefix strips only the 32-hex storage prefix", () => {
  const prefix = "0123456789abcdef0123456789abcdef";
  assert.equal(stripStorageIdPrefix(`${prefix}_client_doc.pdf`), "client_doc.pdf");
  assert.equal(stripStorageIdPrefix("247_Thong-Dararithy-NSSF.pdf"), "247_Thong-Dararithy-NSSF.pdf");
});

test("AttachmentRow registers storage URL resolution and openAttachment presigns private URLs", async () => {
  assert.match(rowSrc, /setAttachmentUrlResolver\(resolveStorageImage\)/);
  assert.equal(isStorageAttachmentUrl("https://s3.example/bucket/private/working-outside/doc.pdf"), true);
  assert.equal(isStorageAttachmentUrl("https://cdn.example/other/doc.pdf"), false);

  const originalWindow = globalThis.window;
  const opened = [];
  const replaced = [];
  globalThis.window = {
    open(url, target, features) {
      opened.push({ url, target, features });
      return {
        opener: {},
        location: { replace: (nextUrl) => replaced.push(nextUrl) },
        close() {},
      };
    },
    location: { assign: () => {} },
  };

  try {
    setAttachmentUrlResolver(async (url) => `${url}?X-Amz-Signature=signed`);
    openAttachment("https://s3.example/bucket/private/working-outside/doc.pdf");
    await delay(0);
    assert.equal(opened[0].url, "about:blank");
    assert.equal(replaced[0], "https://s3.example/bucket/private/working-outside/doc.pdf?X-Amz-Signature=signed");

    openAttachment("https://cdn.example/public-external/doc.pdf");
    assert.equal(opened[1].url, "https://cdn.example/public-external/doc.pdf");
  } finally {
    setAttachmentUrlResolver(null);
    globalThis.window = originalWindow;
  }
});
