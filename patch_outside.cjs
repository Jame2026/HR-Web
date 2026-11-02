const fs = require('fs');

const p = 'client/src/features/operations/missions/CreateWorkingOutsidePage.tsx';
let c = fs.readFileSync(p, 'utf8');
const isCRLF = c.includes('\r\n');
const normC = c.replace(/\r\n/g, '\n');

const oldBlock = `      const { data: createdTask, error } = await supabase
        .from("tasks")
        .insert({
          title: title.trim(),
          description: taskDescription || null,
          assigned_to: assigneeId,
          assigned_by: assignedBy,
          status: isRequest ? "blocked" : "todo",
          priority,
          due_date: dueDate || null,
          is_outside_work: true,
          work_status: null,
          work_address: location?.address || null,
          work_lat: location?.lat || null,
          work_lng: location?.lng || null,
          work_accuracy_m: location?.accuracy || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      const requester = lockRequestAssignee ? myEmployee : selectedEmployee;
      if (isRequest && requester && createdTask?.id) {
        const approvers = await resolveLeaveApproverRecipients(requester as any);
        const requesterName = nameOf(requester as FullEmployee);
        const recipients = [...new Set([...(approvers.supervisorUserIds || []), ...(approvers.hodUserIds || [])])];
        await Promise.all(
          recipients.map((recipientUserId) =>
            notify({
              recipientUserId,
              source: "tasks",`;

const newBlock = `      const { data: createdTask, error } = await supabase
        .from("working_outside")
        .insert({
          title: title.trim(),
          description: taskDescription || null,
          employee_id: assigneeId,
          assigned_by: assignedBy,
          branch_id: ((lockRequestAssignee ? myEmployee : selectedEmployee) as any)?.branch_id || null,
          work_type: "Outside Work",
          work_date: startDate || today(),
          status: isRequest ? "blocked" : "in_progress",
          work_status: null,
          work_address: location?.address || null,
          work_lat: location?.lat || null,
          work_lng: location?.lng || null,
          work_accuracy_m: location?.accuracy || null,
        })
        .select("id")
        .single();
      if (error) throw error;
      const requester = lockRequestAssignee ? myEmployee : selectedEmployee;
      if (isRequest && requester && createdTask?.id) {
        const approvers = await resolveLeaveApproverRecipients(requester as any);
        const requesterName = nameOf(requester as FullEmployee);
        const recipients = [...new Set([...(approvers.supervisorUserIds || []), ...(approvers.hodUserIds || [])])];
        await Promise.all(
          recipients.map((recipientUserId) =>
            notify({
              recipientUserId,
              source: "working-outside",`;

if (!normC.includes(oldBlock)) {
  console.error("oldBlock not found in CreateWorkingOutsidePage.tsx");
  process.exit(1);
}

const replaced = normC.replace(oldBlock, newBlock);
fs.writeFileSync(p, isCRLF ? replaced.replace(/\n/g, '\r\n') : replaced, 'utf8');
console.log('Successfully updated CreateWorkingOutsidePage.tsx');

