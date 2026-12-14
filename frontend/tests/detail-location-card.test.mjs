import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  googleMapsPlaceUrl,
  hasValidCoordinates,
  osmEmbedUrl,
} from "../src/features/working-outside/locationMap.ts";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readFrontend(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("hasValidCoordinates accepts finite coordinates including zero and rejects null/NaN", () => {
  assert.equal(hasValidCoordinates(11.5564, 104.9282), true);
  assert.equal(hasValidCoordinates(0, 0), true);
  assert.equal(hasValidCoordinates(null, 104.9282), false);
  assert.equal(hasValidCoordinates(11.5564, undefined), false);
  assert.equal(hasValidCoordinates(Number.NaN, 104.9282), false);
});

test("osmEmbedUrl and googleMapsPlaceUrl build expected HTTPS map URLs", () => {
  const osm = osmEmbedUrl(11.5564, 104.9282);
  assert.match(osm, /^https:\/\/www\.openstreetmap\.org\/export\/embed\.html\?/);
  assert.match(osm, /layer=mapnik/);
  assert.match(osm, /marker=11\.5564%2C104\.9282/);

  assert.equal(
    googleMapsPlaceUrl(11.5564, 104.9282),
    "https://www.google.com/maps?q=11.5564,104.9282",
  );
});

test("LocationMapPreview supports Google Maps, falls back cleanly on auth failure, and preserves iframe referrer policy", () => {
  const preview = readFrontend("src/features/working-outside/components/LocationMapPreview.tsx");
  const geocode = readFrontend("src/lib/geocode.ts");
  const attendanceMap = readFrontend("src/features/self-service/components/attendance/detail/AttendanceLocationMap.tsx");

  assert.match(geocode, /gm_authFailure/);
  assert.match(geocode, /onGoogleMapsAuthFailure/);
  assert.match(preview, /onGoogleMapsAuthFailure/);
  assert.match(preview, /referrerPolicy="strict-origin-when-cross-origin"/);
  assert.match(preview, /\{\$ui\("Google Maps"\)\}/);
  assert.match(attendanceMap, /onGoogleMapsAuthFailure/);
});
