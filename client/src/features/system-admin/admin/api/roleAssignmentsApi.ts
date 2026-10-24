import { supabase } from "@/lib/supabase";
import { readFunctionJson, getFreshAccessToken } from "../tokenUtils";

export async function manageUserRole(
  action: "update_role" | "delete_assignment",
  assignmentId?: number | null,
  roleId?: number | null,
  email?: string | null,
  displayName?: string | null
) {
  const accessToken = await getFreshAccessToken();
  if (!accessToken) throw new Error("Not authenticated");

  try {
    const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/manage-user-role`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({
        action,
        assignment_id: assignmentId && assignmentId > 0 ? assignmentId : undefined,
        role_id: roleId ?? null,
        email: email || undefined,
        display_name: displayName || undefined,
      }),
    });

    const result = await readFunctionJson(res);
    if (!res.ok || result.error) {
      throw new Error(result.error || "Failed to update user role");
    }
  } catch (err: any) {
    if (action === "update_role" && assignmentId && assignmentId > 0) {
      const { error } = await supabase
        .from("user_role_assignments")
        .update({ role_id: roleId ?? null, updated_at: new Date().toISOString() })
        .eq("id", assignmentId);
      if (error) throw new Error(error.message || err.message || "Failed to update user role");
    } else if (action === "update_role" && email) {
      const normEmail = email.toLowerCase();
      const { data: existing } = await supabase
        .from("user_role_assignments")
        .select("id")
        .ilike("email", normEmail)
        .maybeSingle();
      const { error } = existing
        ? await supabase
            .from("user_role_assignments")
            .update({
              display_name: displayName || null,
              role_id: roleId ?? null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id)
        : await supabase.from("user_role_assignments").insert({
            email: normEmail,
            display_name: displayName || null,
            role_id: roleId ?? null,
            updated_at: new Date().toISOString(),
          });
      if (error) throw new Error(error.message || err.message || "Failed to update user role");
    } else if (action === "delete_assignment" && assignmentId && assignmentId > 0) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("user_role_assignments")
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: user?.email || null,
          role_id: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", assignmentId);
      if (error) throw new Error(error.message || err.message || "Failed to remove user");
    } else if (action === "delete_assignment" && email) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const normEmail = email.toLowerCase();
      const { data: existing } = await supabase
        .from("user_role_assignments")
        .select("id")
        .ilike("email", normEmail)
        .maybeSingle();
      const { error } = existing
        ? await supabase
            .from("user_role_assignments")
            .update({
              deleted_at: new Date().toISOString(),
              deleted_by: user?.email || null,
              role_id: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id)
        : await supabase.from("user_role_assignments").insert({
            email: normEmail,
            display_name: displayName || null,
            deleted_at: new Date().toISOString(),
            deleted_by: user?.email || null,
            role_id: null,
            updated_at: new Date().toISOString(),
          });
      if (error) throw new Error(error.message || err.message || "Failed to remove user");
    } else {
      throw err;
    }
  }
}
