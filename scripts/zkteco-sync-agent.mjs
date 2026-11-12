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
 * Process a single attendance log entry from ZKTeco
 */
export async function processZkPunchRecord(punch) {
  const { userId, timestamp, punchType, deviceSerial } = punch;
  if (!userId || !timestamp) return;

  const punchDate = new Date(timestamp);
  const camFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Phnom_Penh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = camFormatter.formatToParts(punchDate);
  const partMap = {};
  parts.forEach((p) => { partMap[p.type] = p.value; });
  const dateStr = `${partMap.year}-${partMap.month}-${partMap.day}`;
  const timeStr = `${partMap.hour}:${partMap.minute}:${partMap.second}`;
  const punchMinutes = toMin(timeStr);

  // 1. Find employee by biometric_user_id or employee ID + their branch/site schedules
  let deviceBranchId = null;
  if (deviceSerial) {
    const { data: dev } = await supabase
      .from("biometric_devices")
      .select("branch_id, work_location_id")
      .eq("device_serial", deviceSerial)
      .maybeSingle();
    deviceBranchId = dev?.branch_id;
  }

  let query = supabase
    .from("employees")
    .select(`
      id, first_name, last_name, branch_id, default_work_location_id,
      branches(name, work_start_time, work_end_time, late_grace_minutes, early_leave_grace_minutes, morning_check_in_start, morning_check_in_end, morning_check_out_start, morning_check_out_end, afternoon_check_in_start, afternoon_check_in_end, afternoon_check_out_start, afternoon_check_out_end),
      work_locations:default_work_location_id(name, work_start_time, break_start_time, break_end_time, work_end_time, late_grace_minutes, early_leave_grace_minutes, is_four_punch_enabled, morning_check_in_start, morning_check_in_end, morning_check_out_start, morning_check_out_end, afternoon_check_in_start, afternoon_check_in_end, afternoon_check_out_start, afternoon_check_out_end)
    `)
    .or(`biometric_user_id.eq.${userId},id.eq.${userId}`);

  if (deviceBranchId) {
    query = query.eq("branch_id", deviceBranchId);
  }

  const { data: employee, error: empErr } = await query.maybeSingle();

  if (empErr || !employee) {
    console.warn(`⚠️ Biometric User ID [${userId}] is not mapped to any active employee in HR System.`);
    return;
  }

  const employeeName = `${employee.first_name} ${employee.last_name}`;
  const site = employee.work_locations;
  const branch = employee.branches;

  // Schedule Resolution: Site Schedule (e.g. Kampong Thom) -> Branch Schedule -> Default (07:30 / 17:00)
  const workStartTime = site?.work_start_time || branch?.work_start_time || "07:30:00";
  const breakStartTime = site?.break_start_time || branch?.break_start_time || "12:00:00";
  const breakEndTime = site?.break_end_time || branch?.break_end_time || "13:00:00";
  const workEndTime = site?.work_end_time || branch?.work_end_time || "17:00:00";
  const is4Punch = site?.is_four_punch_enabled ?? branch?.is_four_punch_enabled ?? true;
  const lateGraceMin = site?.late_grace_minutes ?? branch?.late_grace_minutes ?? 15;
  const earlyGraceMin = site?.early_leave_grace_minutes ?? branch?.early_leave_grace_minutes ?? 15;

  // Morning Scan Windows: default 06:00-09:00 for check-in; 10:00-12:00 for morning check-out
  const morningCheckInStart = site?.morning_check_in_start || branch?.morning_check_in_start || "06:00:00";
  const morningCheckInEnd = site?.morning_check_in_end || branch?.morning_check_in_end || "09:00:00";
  const morningCheckOutStart = site?.morning_check_out_start || branch?.morning_check_out_start || "10:00:00";
  const morningCheckOutEnd = site?.morning_check_out_end || branch?.morning_check_out_end || "12:00:00";

  // Afternoon Scan Windows: default 12:00-14:00 for check-in; 16:00-18:00 for afternoon check-out
  const afternoonCheckInStart = site?.afternoon_check_in_start || branch?.afternoon_check_in_start || "12:00:00";
  const afternoonCheckInEnd = site?.afternoon_check_in_end || branch?.afternoon_check_in_end || "14:00:00";
  const afternoonCheckOutStart = site?.afternoon_check_out_start || branch?.afternoon_check_out_start || "16:00:00";
  const afternoonCheckOutEnd = site?.afternoon_check_out_end || branch?.afternoon_check_out_end || "18:00:00";

  const startMin = toMin(workStartTime);
  const breakStartMin = toMin(breakStartTime);
  const breakEndMin = toMin(breakEndTime);
  const endMin = toMin(workEndTime);

  const morningInStartMin = toMin(morningCheckInStart);
  const morningInEndMin = toMin(morningCheckInEnd);
  const morningOutStartMin = toMin(morningCheckOutStart);
  const morningOutEndMin = toMin(morningCheckOutEnd);

  const afternoonInStartMin = toMin(afternoonCheckInStart);
  const afternoonInEndMin = toMin(afternoonCheckInEnd);
  const afternoonOutStartMin = toMin(afternoonCheckOutStart);
  const afternoonOutEndMin = toMin(afternoonCheckOutEnd);

  // 2. Fetch existing attendance record for today
  const { data: existingRecord } = await supabase
    .from("attendance_records")
    .select("*")
    .eq("employee_id", employee.id)
    .eq("date", dateStr)
    .maybeSingle();

  const updatePayload = calculatePunchUpdate({
    is4Punch,
    existingRecord,
    punchMinutes,
    morningInStartMin,
    morningInEndMin,
    afternoonOutStartMin,
    afternoonOutEndMin,
    employeeName,
    timeStr,
    morningCheckInStart,
    morningCheckInEnd,
    startMin,
    lateGraceMin,
    deviceSerial,
    afternoonCheckOutStart,
    afternoonCheckOutEnd,
    breakEndMin,
    breakStartMin,
    endMin,
    earlyGraceMin,
    morningOutStartMin,
    morningOutEndMin,
    afternoonInStartMin,
    afternoonInEndMin,
    site,
    branch
  });

  if (Object.keys(updatePayload).length === 0) {
    // Scan was outside allowed windows, do not record anything into attendance_records
    await supabase.from("biometric_raw_logs").insert({
      device_serial: deviceSerial || "ZK-LAN",
      biometric_user_id: String(userId),
      punch_time: punchDate.toISOString(),
      punch_state: punchType ?? 0,
      processed: false,
    });
    return;
  }

  // 3. Upsert into attendance_records
  const { error: upsertErr } = await supabase.from("attendance_records").upsert(
    {
      employee_id: employee.id,
      date: dateStr,
      work_location_id: employee.default_work_location_id || null,
      branch_id: employee.branch_id || null,
      deleted_at: null,
      deleted_by: null,
      ...updatePayload,
    },
    { onConflict: "employee_id,date" }
  );

  if (upsertErr) {
    console.error("❌ Failed to update attendance record for", employeeName, ":", upsertErr.message);
  }

  // 4. Log raw punch for auditing
  await supabase.from("biometric_raw_logs").insert({
    device_serial: deviceSerial || "ZK-LAN",
    biometric_user_id: String(userId),
    punch_time: punchDate.toISOString(),
    punch_state: punchType ?? 0,
    processed: true,
  });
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
