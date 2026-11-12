function toMin(timeStr) {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

export function calculatePunchUpdate({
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
}) {
  let updatePayload = {};

  if (!is4Punch) {
    // Standard 2-Punch Mode (Clock In / Clock Out)
    if (!existingRecord || !existingRecord.clock_in) {
      // Validate morning check-in window (06:00 - 09:00 by default)
      if (punchMinutes < morningInStartMin || punchMinutes > morningInEndMin) {
        console.log(`ℹ️ [IGNORED SCAN] ${employeeName} scanned at ${timeStr} outside allowed check-in window (${morningCheckInStart.slice(0, 5)} - ${morningCheckInEnd.slice(0, 5)}). Not recorded.`);
      } else {
        const rawLateMinutes = Math.max(0, punchMinutes - startMin);
        const isLate = rawLateMinutes > lateGraceMin;
        const lateMinutes = isLate ? rawLateMinutes - lateGraceMin : 0;
        updatePayload = {
          clock_in: timeStr,
          status: isLate ? "late" : "ontime",
          late_minutes: lateMinutes,
          notes: `ZKTeco (${deviceSerial || "LAN"})`,
        };
        console.log(`✅ [CLOCK-IN] ${employeeName} at ${timeStr} (Status: ${isLate ? "late" : "ontime"})`);
      }
    } else {
      // Validate afternoon check-out window (16:00 - 18:00 by default)
      if (punchMinutes < afternoonOutStartMin || punchMinutes > afternoonOutEndMin) {
        console.log(`ℹ️ [IGNORED SCAN] ${employeeName} scanned at ${timeStr} outside allowed check-out window (${afternoonCheckOutStart.slice(0, 5)} - ${afternoonCheckOutEnd.slice(0, 5)}). Not recorded.`);
      } else {
        const ciMin = toMin(existingRecord.clock_in);
        const breakDuration = Math.max(0, breakEndMin - breakStartMin);
        const hoursWorked = Math.min(8.0, Math.max(0, parseFloat(((punchMinutes - ciMin - breakDuration) / 60).toFixed(2))));
        const rawEarlyLeaveMinutes = Math.max(0, endMin - punchMinutes);
        const isEarly = rawEarlyLeaveMinutes > earlyGraceMin;
        const earlyLeaveMinutes = isEarly ? rawEarlyLeaveMinutes - earlyGraceMin : 0;

        updatePayload = {
          clock_out: timeStr,
          hours_worked: hoursWorked,
          early_leave_minutes: earlyLeaveMinutes,
        };
        console.log(`✅ [CLOCK-OUT] ${employeeName} at ${timeStr} (${hoursWorked}h)`);
      }
    }
  } else {
    // 4-Punch Multi-Session Mode (Kampong Thom / Pinex Agro: 7:30 In -> 11:30 Out -> 13:00 In -> 17:00 Out)
    const isMorningInWindow = punchMinutes >= morningInStartMin && punchMinutes <= morningInEndMin;
    const isMorningOutWindow = punchMinutes >= morningOutStartMin && punchMinutes <= morningOutEndMin;
    const isAfternoonInWindow = punchMinutes >= afternoonInStartMin && punchMinutes <= afternoonInEndMin;
    const isAfternoonOutWindow = punchMinutes >= afternoonOutStartMin && punchMinutes <= afternoonOutEndMin;

    // Disambiguate border at morningOutEndMin / afternoonInStartMin (e.g. 12:00)
    const preferMorningOut = punchMinutes === morningOutEndMin && existingRecord?.clock_in && !existingRecord?.break_out;

    if (isMorningInWindow && (!existingRecord || !existingRecord.clock_in)) {
      // 1️⃣ PUNCH 1: Morning Check-In Window (e.g. 06:00 AM - 09:00 AM)
      const rawLateMinutes = Math.max(0, punchMinutes - startMin);
      const isLate = rawLateMinutes > lateGraceMin;
      const lateMinutes = isLate ? rawLateMinutes - lateGraceMin : 0;
      updatePayload = {
        clock_in: timeStr,
        status: isLate ? "late" : "ontime",
        late_minutes: lateMinutes,
        notes: `ZKTeco 4-Punch (${site?.name || branch?.name || "Branch Site"})`,
      };
      console.log(`✅ [PUNCH 1: MORNING IN] ${employeeName} at ${timeStr} (Status: ${isLate ? "late" : "ontime"})`);
    } else if (isMorningOutWindow && preferMorningOut) {
      // 2️⃣ PUNCH 2: Morning Check-Out (exact 12:00 border disambiguation)
      let morningEarlyLeave = 0;
      if (punchMinutes < breakStartMin) {
        const rawMorningEarlyLeave = Math.max(0, breakStartMin - punchMinutes);
        const isEarly = rawMorningEarlyLeave > earlyGraceMin;
        morningEarlyLeave = isEarly ? rawMorningEarlyLeave - earlyGraceMin : 0;
      }
      let morningHours = 0;
      if (existingRecord?.clock_in) {
        const p1Min = toMin(existingRecord.clock_in);
        morningHours = Math.min(4.0, Math.max(0, parseFloat(((punchMinutes - p1Min) / 60).toFixed(2))));
      }
      updatePayload = {
        break_out: timeStr,
        early_leave_minutes: morningEarlyLeave,
        hours_worked: morningHours,
      };
      console.log(`✅ [PUNCH 2: MORNING OUT] ${employeeName} at ${timeStr} (Early: ${morningEarlyLeave}m, Morning: ${morningHours}h)`);
    } else if (isMorningOutWindow && !existingRecord?.break_out && punchMinutes < afternoonInStartMin) {
      // 2️⃣ PUNCH 2: Morning Check-Out / Lunch Out (Window: 10:00 AM - 12:00 PM)
      let morningEarlyLeave = 0;
      if (punchMinutes < breakStartMin) {
        const rawMorningEarlyLeave = Math.max(0, breakStartMin - punchMinutes);
        const isEarly = rawMorningEarlyLeave > earlyGraceMin;
        morningEarlyLeave = isEarly ? rawMorningEarlyLeave - earlyGraceMin : 0;
      }
      let morningHours = 0;
      if (existingRecord?.clock_in) {
        const p1Min = toMin(existingRecord.clock_in);
        morningHours = Math.min(4.0, Math.max(0, parseFloat(((punchMinutes - p1Min) / 60).toFixed(2))));
      }
      updatePayload = {
        break_out: timeStr,
        early_leave_minutes: morningEarlyLeave,
        hours_worked: morningHours,
      };
      console.log(`✅ [PUNCH 2: MORNING OUT] ${employeeName} at ${timeStr} (Early: ${morningEarlyLeave}m, Morning: ${morningHours}h)`);
    } else if (isAfternoonInWindow && !existingRecord?.break_in) {
      // 3️⃣ PUNCH 3: Afternoon Check-In / Lunch In (Window: 12:00 PM - 02:00 PM)
      // Before 01:00 PM: ontime. After 01:00 PM: late
      let afternoonLateMinutes = 0;
      let isAfternoonLate = false;
      if (punchMinutes > breakEndMin) {
        const rawAfternoonLate = Math.max(0, punchMinutes - breakEndMin);
        isAfternoonLate = rawAfternoonLate > lateGraceMin;
        afternoonLateMinutes = isAfternoonLate ? rawAfternoonLate - lateGraceMin : 0;
      }
      const existingLate = existingRecord?.late_minutes || 0;
      const existingStatus = existingRecord?.status || "ontime";
      const finalStatus = (isAfternoonLate || existingStatus === "late") ? "late" : "ontime";

      updatePayload = {
        break_in: timeStr,
        late_minutes: existingLate + afternoonLateMinutes,
        status: finalStatus,
        notes: existingRecord?.notes || `ZKTeco 4-Punch (${site?.name || branch?.name || "Branch Site"})`,
      };
      console.log(`✅ [PUNCH 3: AFTERNOON IN] ${employeeName} at ${timeStr} (Status: ${isAfternoonLate ? "late" : "ontime"})`);
    } else if (isAfternoonOutWindow) {
      // 4️⃣ PUNCH 4: Afternoon Check-Out / Final Shift End (Window: 04:00 PM - 06:00 PM)
      // Before 05:00 PM: early checkout. Between 05:00 PM and 06:00 PM: ontime
      let afternoonEarlyLeave = 0;
      if (punchMinutes < endMin) {
        const rawEarlyLeave = Math.max(0, endMin - punchMinutes);
        const isEarly = rawEarlyLeave > earlyGraceMin;
        afternoonEarlyLeave = isEarly ? rawEarlyLeave - earlyGraceMin : 0;
      }
      const existingEarlyLeave = existingRecord?.early_leave_minutes || 0;

      // 8-Hour Rule Calculation: Morning 4h max + Afternoon 4h max = 8h Total
      // If employee missed check-in or check-out of morning session: morning = 0h
      let morningHours = 0;
      if (existingRecord?.clock_in && existingRecord?.break_out) {
        const p1Min = toMin(existingRecord.clock_in);
        const p2Min = toMin(existingRecord.break_out);
        if (p2Min > p1Min) {
          morningHours = Math.min(4.0, Math.max(0, parseFloat(((p2Min - p1Min) / 60).toFixed(2))));
        }
      }

      // If employee missed check-in of afternoon session: afternoon = 0h
      let afternoonHours = 0;
      if (existingRecord?.break_in) {
        const p3Min = toMin(existingRecord.break_in);
        if (punchMinutes > p3Min) {
          afternoonHours = Math.min(4.0, Math.max(0, parseFloat(((punchMinutes - p3Min) / 60).toFixed(2))));
        }
      }

      const totalHours = parseFloat((morningHours + afternoonHours).toFixed(2));

      updatePayload = {
        clock_out: timeStr,
        hours_worked: totalHours,
        early_leave_minutes: punchMinutes >= endMin ? 0 : afternoonEarlyLeave,
      };
      console.log(`✅ [PUNCH 4: FINAL OUT] ${employeeName} at ${timeStr} (Morning: ${morningHours}h, Afternoon: ${afternoonHours}h, Total: ${totalHours}h)`);
    } else {
      console.log(`ℹ️ [IGNORED SCAN] ${employeeName} scanned at ${timeStr} outside allowed punch windows. Not recorded.`);
    }
  }

  return updatePayload;
}
