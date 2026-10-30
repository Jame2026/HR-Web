/** Pure access rule. Callers must resolve the actor's role and relationship to the employee. */
export function canAccessAttendance(input: { write: boolean; global: boolean; branchAdmin: boolean; own: boolean; directReport: boolean; branchView: boolean; globalView: boolean }): boolean {
  if (input.write) return input.global || input.branchAdmin;
  return input.global || input.branchAdmin || input.own || input.directReport || input.branchView || input.globalView;
}
