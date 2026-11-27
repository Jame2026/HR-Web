import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import ts from "typescript";

function loadTs(path, mocks = {}) {
  const file = fileURLToPath(new URL(`../src/${path}`, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function("exports", "require", compiled)(exports, name => mocks[name] ?? {});
  return exports;
}

const flow = loadTs("features/working-outside/shared/checkInFlow.ts");
const read = (path) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), "utf8");

const goodLocation = { lat: 11.5564, lng: 104.9282, accuracy: 12, address: "Phnom Penh" };
const pdfFile = { name: "evidence.pdf", type: "application/pdf", size: 1024 };

// 1. All three modal steps function correctly.
test("each step gates on its own requirement", () => {
  const base = { location: null, reason: "", attachment: null, confirmed: false };
  assert.equal(flow.canCompleteStep(1, base), false);
  assert.equal(flow.canCompleteStep(1, { ...base, location: goodLocation }), true);

  assert.equal(flow.canCompleteStep(2, { ...base, reason: "   " }), false);
  assert.equal(flow.canCompleteStep(2, { ...base, reason: "Client meeting" }), true);

  assert.equal(flow.canCompleteStep(3, { ...base, attachment: pdfFile, confirmed: false }), false, "confirmation is required");
  assert.equal(flow.canCompleteStep(3, { ...base, attachment: null, confirmed: true }), false, "attachment is required");
  assert.equal(flow.canCompleteStep(3, { ...base, attachment: pdfFile, confirmed: true }), true);
});

test("step 1 rejects unset, non-finite, out-of-range and (0,0) coordinates", () => {
  assert.equal(flow.hasValidLocation(null), false);
  assert.equal(flow.hasValidLocation({ lat: NaN, lng: 1, accuracy: null, address: null }), false);
  assert.equal(flow.hasValidLocation({ lat: 91, lng: 0, accuracy: null, address: null }), false);
  assert.equal(flow.hasValidLocation({ lat: 0, lng: 181, accuracy: null, address: null }), false);
  assert.equal(flow.hasValidLocation({ lat: 0, lng: 0, accuracy: null, address: null }), false, "null-island is a no-fix reading");
  assert.equal(flow.hasValidLocation(goodLocation), true);
});

// 2. GPS permission errors are handled with actionable messages.
test("every geolocation error code maps to a distinct actionable message", () => {
  const denied = flow.describeGeoError({ code: 1 });
  const unavailable = flow.describeGeoError({ code: 2 });
  const timeout = flow.describeGeoError({ code: 3 });
  const unknown = flow.describeGeoError(new Error("boom"));
  for (const message of [denied, unavailable, timeout, unknown]) assert.ok(message.length > 10);
  assert.equal(new Set([denied, unavailable, timeout, unknown]).size, 4);
  assert.match(denied, /permission/i);
});

// 3. Reason and attachment validation work.
test("reason validation trims whitespace and enforces the limit", () => {
  assert.equal(flow.validateReason(""), "Enter a reason for working outside.");
  assert.equal(flow.validateReason("   \n\t "), "Enter a reason for working outside.");
  assert.equal(flow.validateReason("Client meeting"), null);
  assert.equal(flow.normalizeReason("  Client   meeting \n"), "Client meeting");
  assert.equal(flow.validateReason("x".repeat(flow.MAX_REASON_LENGTH + 1)), `Keep the reason under ${flow.MAX_REASON_LENGTH} characters.`);
  assert.equal(flow.validateReason("x".repeat(flow.MAX_REASON_LENGTH)), null);
});

test("attachment validation accepts exactly the five allowed formats", () => {
  for (const name of ["a.pdf", "a.docx", "a.xlsx", "a.png", "a.jpg", "a.JPEG"]) {
    assert.equal(flow.validateAttachment({ name, size: 1000 }), null, `${name} should be accepted`);
  }
  for (const name of ["a.gif", "a.txt", "a.exe", "a", "a.docx.exe"]) {
    assert.ok(flow.validateAttachment({ name, size: 1000 }), `${name} should be rejected`);
  }
  assert.ok(flow.validateAttachment(null));
  assert.ok(flow.validateAttachment({ name: "a.pdf", size: 0 }), "empty files are rejected");
  assert.ok(flow.validateAttachment({ name: "a.pdf", size: flow.MAX_ATTACHMENT_BYTES + 1 }), "oversize files are rejected");
  assert.equal(flow.validateAttachment({ name: "a.pdf", size: flow.MAX_ATTACHMENT_BYTES }), null, "the limit itself is allowed");
});

test("the accepted-types list matches the documented formats and limit", () => {
  const exts = flow.SUPPORTING_FILE_TYPES.map((type) => type.ext);
  assert.deepEqual(exts, ["pdf", "docx", "xlsx", "png", "jpg"]);
  assert.equal(flow.MAX_ATTACHMENT_BYTES, 10 * 1024 * 1024);
});

// 6. Duplicate submissions are prevented.
test("a submit is blocked while in flight or when already checked in", () => {
  const ready = { location: goodLocation, reason: "Client meeting", attachment: pdfFile, confirmed: true };
  assert.equal(flow.canSubmitCheckIn(ready, false, false), true);
  assert.equal(flow.canSubmitCheckIn(ready, true, false), false, "in-flight request blocks a second submit");
  assert.equal(flow.canSubmitCheckIn(ready, false, true), false, "an active session blocks another check-in");
  assert.equal(flow.canSubmitCheckIn({ ...ready, confirmed: false }, false, false), false);
});

test("duration formatting is stable for sessions", () => {
  assert.equal(flow.formatDuration("2026-02-01T08:00:00Z", "2026-02-01T10:30:00Z"), "2h 30m");
  assert.equal(flow.formatDuration("2026-02-01T08:00:00Z", "2026-02-01T08:45:00Z"), "45m");
  assert.equal(flow.formatDuration("2026-02-01T08:00:00Z", "2026-02-01T10:00:00Z"), "2h");
  assert.equal(flow.formatDuration(null, "2026-02-01T10:00:00Z"), "—");
  assert.equal(flow.formatDuration("2026-02-01T10:00:00Z", "2026-02-01T08:00:00Z"), "—", "a negative span is not shown");
});

// 4. Back navigation preserves data / 5. cancel closes without a session — assert via the modal source.
test("the modal keeps earlier steps' input and never submits on close", () => {
  const modal = read("features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx");
  // Reason and attachment live in modal state, so stepping back and forward preserves them.
  assert.match(modal, /const \[reason, setReason\] = useState\(""\)/);
  assert.match(modal, /const \[attachment, setAttachment\] = useState<File \| null>\(null\)/);
  // Stepping back only decrements the step; it does not clear inputs.
  assert.match(modal, /const goBack = \(\) => \{[\s\S]*?setStep\(\(prev\) => \(prev > 1 \? \(\(prev - 1\) as CheckInStep\) : prev\)\)/);
  assert.doesNotMatch(modal, /const goBack = \(\) => \{[\s\S]{0,200}setReason\(""\)/);
  // Closing is a pure state reset — it never calls checkIn.
  assert.match(modal, /const close = useCallback\(\(\) => \{[\s\S]*?onClose\(\);/);
  // Submission is the only path to the API call.
  assert.equal((modal.match(/await checkIn\(/g) || []).length, 1);
});

test("the check-in modal uses a three-step indicator and the required controls", () => {
  const modal = read("features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx");
  const labels = read("features/working-outside/components/check-in-out/StepProgress.tsx");
  assert.match(modal, /const STEP_LABELS: \[string, string, string\] = \["GPS Location", "Reason", "Upload & Confirm"\]/);
  assert.match(modal, /<StepProgress current=\{step\} labels=\{STEP_LABELS\} \/>/);
  for (const control of ["Cancel", "Continue", "Back"]) {
    assert.ok(modal.includes(`$ui("${control}")`), `missing ${control} control`);
  }
  assert.match(modal, /checkout \? "Confirm Check Out" : "Confirm Check In"/);
  // Centered on desktop, full-screen on mobile.
  assert.match(modal, /sm:items-center/);
  assert.match(modal, /h-full w-full[\s\S]*sm:h-auto[\s\S]*sm:max-w-2xl/);
  // Progress states.
  assert.match(labels, /Completed/);
  assert.match(labels, /Current step/);
  assert.match(labels, /Upcoming/);
});

test("the attachment dropzone advertises the allowed formats and enforces them", () => {
  const dropzone = read("features/working-outside/components/check-in-out/AttachmentDropzone.tsx");
  assert.match(dropzone, /ACCEPTED_FILE_ATTRIBUTE/);
  assert.match(dropzone, /validateAttachment\(candidate\)/);
  assert.match(dropzone, /\$ui\("PDF, DOCX, XLSX, PNG, JPG - Max 10MB"\)/);
});

// The frontend uses outside-work endpoints; the backend synchronizes daily attendance.
test("check-in and check-out call only the working-outside endpoints", () => {
  const service = read("features/working-outside/services/outsideWorkService.ts");
  const hook = read("features/working-outside/hooks/useOutsideCheckInOut.ts");
  assert.match(service, /api\.post\("\/working-outside\/check-in", payload\)/);
  assert.match(service, /api\.post\("\/working-outside\/check-out", payload\)/);
  assert.match(hook, /checkInOutsideWork\(/);
  assert.match(hook, /checkOutOutsideWork\(/);
  // The mutation hook must not call attendance, shift/geofence or the attendance sync.
  const code = hook.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  for (const forbidden of ["/attendance", "sync-attendance", "geoFence", "geofence_", "api.post(\"/attendance"]) {
    assert.ok(!code.includes(forbidden), `check-in/out hook must not call ${forbidden}`);
  }
});

// The outside-work client does not directly write daily attendance.
test("the outside-work client leaves daily attendance synchronization to the backend", () => {
  const files = [
    "features/working-outside/hooks/useOutsideCheckInOut.ts",
    "features/working-outside/hooks/useOutsideGpsCapture.ts",
    "features/working-outside/shared/checkInFlow.ts",
  ];
  for (const path of files) {
    const source = read(path);
    assert.doesNotMatch(source, /web-attendance|clock_in|clock_out|attendance_records/, `${path} must stay clear of attendance`);
  }
});

// 10. Page refresh restores state — the page derives the active session from the server,
//     and the banner drives check-out vs check-in.
test("the page derives Check In vs Check Out from the fetched active session", () => {
  const actions = read("features/working-outside/components/WorkingOutsideCheckInActions.tsx");
  assert.match(actions, /const checkOutRecord = activeRecord \?\? \(record && record\.work_status === "checked_in" \? record : null\)/);
  assert.match(actions, /canCheckOut \? \(/);
  assert.match(actions, /\$ui\("Check Out"\)/);
  assert.match(actions, /\$ui\("Check In"\)/);

  const data = read("features/working-outside/hooks/useWorkingOutsideData.ts");
  assert.match(data, /t\.work_status === "checked_in"/, "the active session is read from the server records");
});

// 11. Desktop and mobile layouts.
test("the modals are responsive and scroll internally on small screens", () => {
  for (const path of [
    "features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx",
  ]) {
    const source = read(path);
    assert.match(source, /fixed inset-0 z-\[70\]/, `${path} must sit above other layers`);
    assert.match(source, /items-stretch[\s\S]*sm:items-center/, `${path} must go full-screen on mobile`);
    assert.match(source, /overflow-y-auto/, `${path} body must scroll internally`);
    assert.match(source, /sm:h-auto[\s\S]*sm:max-h-\[92vh\]/, `${path} must cap height on desktop`);
    assert.match(source, /role="dialog"[\s\S]*aria-modal="true"/);
  }
});

// 12. API errors do not cause incorrect status changes.
test("a failed request surfaces an error and leaves the modal open", () => {
  const hook = read("features/working-outside/hooks/useOutsideCheckInOut.ts");
  // Failures set an error and return null instead of reporting success.
  assert.match(hook, /setError\(err\?\.message \|\| "Couldn't check in\. Please try again\."\);\s*return null;/);
  assert.match(hook, /setError\(err\?\.message \|\| "Couldn't check out\. Please try again\."\);\s*return null;/);

  const modal = read("features/working-outside/components/check-in-out/WorkingOutsideCheckInModal.tsx");
  // Success only runs after a record comes back.
  assert.match(modal, /if \(!record\) return;[\s\S]*?showToast\("success"/);
  const outModal = read("features/working-outside/components/check-in-out/WorkingOutsideCheckOutModal.tsx");
  assert.match(outModal, /<WorkingOutsideCheckInModal checkout/);
});


test("guided check-in sends the normalized reason, GPS and uploaded evidence through the service", async () => {
  const calls = [], uploads = [];
  const service = loadTs("features/working-outside/services/outsideWorkService.ts", {
    "@/shared/lib/apiClient": { api: { post: async (path, payload) => { calls.push({ path, payload }); return { id: 'session', title: payload.reason }; } } },
    "@/features/missions": { parseMissionRecord: value => value },
  });
  const hookModule = loadTs("features/working-outside/hooks/useOutsideCheckInOut.ts", {
    react: { useState: initial => [initial, () => {}], useRef: value => ({ current: value }), useCallback: callback => callback },
    "@/lib/s3-storage": { uploadFileToS3: async (file, folder) => { uploads.push({ file, folder }); return { url: 'https://files.example.com/evidence.pdf' }; } },
    "../services/outsideWorkService": service,
    "../shared/checkInFlow": flow,
  });
  const mutations = hookModule.useOutsideCheckInOut();
  const result = await mutations.checkIn({ location: goodLocation, reason: '  Customer   support \n ', attachment: pdfFile, employeeCode: 'EMP-01' });
  assert.equal(result.title, 'Customer support');
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].folder, 'working-outside/check-in');
  assert.deepEqual(calls[0], { path: '/working-outside/check-in', payload: {
    employee_code: 'EMP-01', reason: 'Customer support', latitude: goodLocation.lat, longitude: goodLocation.lng,
    accuracy_m: goodLocation.accuracy, address: goodLocation.address, image_url: null, media_urls: ['https://files.example.com/evidence.pdf'],
  } });
  await mutations.checkOut({ location: goodLocation, recordId: 'session' });
  assert.equal(calls[1].path, '/working-outside/check-out');
  assert.equal(calls[1].payload.record_id, 'session');
  assert.equal(Object.hasOwn(calls[1].payload, 'finish_day'), false, 'mobile checkout continues to end only the outside session');
});

test("working outside notices and confirmations do not promise unchanged attendance", () => {
  for (const path of ['features/working-outside/page.tsx', 'features/working-outside/components/check-in-out/ConfirmStep.tsx', 'features/working-outside/components/check-in-out/WorkingOutsideCheckOutModal.tsx']) {
    assert.doesNotMatch(read(path), /Normal Attendance is not affected|does not change my Normal Attendance/);
  }
});


test("direct outside checkout uploads evidence and sends reason without a second check-in or client-owned identity", async () => {
 const calls=[], uploads=[];
 const service=loadTs('features/working-outside/services/outsideWorkService.ts', {
  '@/shared/lib/apiClient': { api: { post: async(path,payload)=>{calls.push({path,payload});return {record:{id:'office-day'}};} } },
  '@/features/missions': {parseMissionRecord:value=>value},
 });
 const {useOutsideCheckInOut}=loadTs('features/working-outside/hooks/useOutsideCheckInOut.ts', {
  react:{useState:initial=>[initial,()=>{}],useRef:value=>({current:value}),useCallback:callback=>callback},
  '@/lib/s3-storage':{uploadFileToS3:async(file,folder)=>{uploads.push(folder);return {url:'https://files.example.com/checkout.pdf'};}},
  '../services/outsideWorkService':service,'../shared/checkInFlow':flow,
 });
 const result=await useOutsideCheckInOut().finishDayOutside({location:goodLocation,reason:'  Client   visit complete  ',attachment:pdfFile,earlyReason:'  Approved appointment  '});
 assert.equal(result.record.id,'office-day');assert.deepEqual(uploads,['working-outside/check-out']);
 assert.deepEqual(calls,[{path:'/attendance/outside-check-out',payload:{latitude:goodLocation.lat,longitude:goodLocation.lng,accuracy:goodLocation.accuracy,address:goodLocation.address,reason:'Client visit complete',earlyReason:'Approved appointment',attachment:{name:'evidence.pdf',url:'https://files.example.com/checkout.pdf'}}}]);
});

test("outside checkout indicator uses the recorded checkout location and safely exposes evidence", () => {
 const {outsideCheckoutDetails}=loadTs('features/attendance-scheduling/attendance-logs/outsideCheckoutDetails.ts');
 assert.equal(outsideCheckoutDetails({clock_out:null,notes:'[Checkout location] Outside'}),null);
 assert.equal(outsideCheckoutDetails({clock_out:'17:00',notes:'[Work location] Outside\n[Checkout location] Office'}),null);
 const info=outsideCheckoutDetails({clock_out:'17:00',notes:'[Checkout location] Outside\nOutside checkout reason: Client visit\nOutside checkout location: Phnom Penh\nOutside checkout evidence: https://files.example.com/proof.pdf\nOutside checkout attachment: proof.pdf'});
 assert.deepEqual(info,{reason:'Client visit',location:'Phnom Penh',evidence:'https://files.example.com/proof.pdf',attachment:'proof.pdf'});
 assert.equal(outsideCheckoutDetails({clock_out:'17:00',notes:'[Checkout location] Outside\nOutside checkout evidence: javascript:alert(1)'}).evidence,'');
});
