import { calculatePunchUpdate } from "./zkteco-punch-calculation.mjs";
/**
 * ZKTeco Biometric Attendance Sync Agent
 *
 * Supports:
 *   - 2-Punch Shift Model (Standard: Check-In, Check-Out)
 *   - 4-Punch Multi-Session Shift Model (e.g. Pinex Agro - Kampong Thom:
 *       1. Morning Check-In @ 07:30 AM
 *       2. Morning Check-Out / Lunch Out @ 11:30 AM
 *       3. Afternoon Check-In / Lunch In @ 01:00 PM
 *       4. Afternoon Check-Out @ 05:00 PM)
 *
 * Usage:
 *   node scripts/zkteco-sync-agent.mjs --ip 192.168.1.201 --port 4370
 *   or: npm run zkteco:sync
 */

import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
import net from "net";

dotenv.config();

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_PUBLIC_SUPABASE_URL ||
  "https://blcvtbzwpwmqkphlcjji.supabase.co";

const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY ||
  process.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

const DEVICE_IP = process.env.ZKTECO_IP || process.argv.find((a, i) => process.argv[i - 1] === "--ip") || "192.168.1.201";
const DEVICE_PORT = parseInt(process.env.ZKTECO_PORT || process.argv.find((a, i) => process.argv[i - 1] === "--port") || "4370", 10);
const DEVICE_TIMEOUT = 10000;

if (!SUPABASE_KEY) {
  console.error("❌ Missing SUPABASE_SERVICE_ROLE_KEY in .env.docker");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

console.log("==================================================");
console.log("📡 ZKTeco Biometric Attendance Sync Gateway");
console.log(`🔌 Target Device: ${DEVICE_IP}:${DEVICE_PORT}`);
console.log(`☁️  Supabase URL: ${SUPABASE_URL}`);
console.log("==================================================");

function toMin(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Socket Ping to verify ZKTeco connectivity
 */
function testConnection() {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(DEVICE_TIMEOUT);

    socket.connect(DEVICE_PORT, DEVICE_IP, () => {
      console.log(`🟢 Successfully reached ZKTeco Device at ${DEVICE_IP}:${DEVICE_PORT}`);
      socket.destroy();
      resolve(true);
    });

    socket.on("error", (err) => {
      console.warn(`🟡 ZKTeco Device at ${DEVICE_IP}:${DEVICE_PORT} is currently offline (${err.code || err.message}).`);
      socket.destroy();
      resolve(false);
    });

    socket.on("timeout", () => {
      console.warn(`⏱️ Connection timed out reaching ZKTeco at ${DEVICE_IP}:${DEVICE_PORT}`);
      socket.destroy();
      resolve(false);
    });
  });
}

async function startAgent() {
  const isOnline = await testConnection();
  if (!isOnline) {
    console.log("\n💡 Tips for ZKTeco Setup at Kampong Thom Site:");
    console.log("  1. Connect ZKTeco machine to the branch site Wi-Fi / Router.");
    console.log("  2. Check device IP in: ZKTeco Menu -> Comm. -> Ethernet.");
    console.log("  3. Run: node scripts/zkteco-sync-agent.mjs --ip [DEVICE_IP]");
  }
}

startAgent();
