import { supabase } from "@/lib/supabase";
import { extractR2Key, deleteDocument, isCloudflareR2Url } from "@/lib/r2-storage";
import { getS3KeyFromUrl, deleteS3File } from "@/lib/s3-storage";
import type { BinItem } from "../types";

export async function deleteForeverSingleItem(item: BinItem): Promise<any> {
  let error: any = null;

  if (item.table === "user_role_assignments") {
    // IMPORTANT: We MUST go through the Edge Function for user permanent delete.
    // The Edge Function deletes BOTH the auth.users account AND the assignment row.
    // If we only delete the assignment row (no auth user deletion), the orphaned
    // auth user will be resurrected as an "unassigned" user on the next page refresh.
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/manage-user-role`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session?.access_token}`,
            apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({
            action: "delete_user_forever",
            assignment_id: item.id,
          }),
        }
      );
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.error)
        throw new Error(result.error || "Failed to delete user permanently");
    } catch (edgeErr: any) {
      // DO NOT silently fall back to deleting only the DB row here.
      // Surface the error to the caller so the admin knows the deletion failed.
      error = edgeErr instanceof Error ? edgeErr : new Error(edgeErr?.message || "Failed to permanently delete user");
    }
  } else if (item.table === "employees") {
    const { data: emp } = await supabase.from("employees").select("email").eq("id", item.id).maybeSingle();
    if (emp?.email) {
      await supabase.from("user_role_assignments").delete().eq("email", emp.email.toLowerCase());
    }
    const { error: dbErr } = await supabase.from("employees").delete().eq("id", item.id);
    error = dbErr;
  } else if (item.table === "onboarding_requests") {
    const [{ error: dbErr }] = await Promise.all([
      supabase
        .from("onboarding_checklist_tasks")
        .delete()
        .eq("onboarding_request_id", item.id),
      supabase
        .from("onboarding_documents")
        .delete()
        .eq("onboarding_request_id", item.id),
      supabase.from("onboarding_requests").delete().eq("id", item.id),
    ]);
    error = dbErr;
  } else if (item.table === "offer_letters") {
    const { error: dbErr } = await supabase
      .from("offer_letters")
      .delete()
      .eq("id", item.id);
    try {
      const raw = localStorage.getItem("hrm_offer_letters_store");
      if (raw) {
        const list = JSON.parse(raw);
        const filtered = list.filter((o: any) => o.id !== item.id);
        localStorage.setItem("hrm_offer_letters_store", JSON.stringify(filtered));
      }
    } catch (_e) { /* localStorage cleanup is best-effort only */ }
    error = dbErr;
  } else {
    const { error: dbErr } = await supabase.from(item.table).delete().eq("id", item.id);
    error = dbErr;
    if (!error && item.table === "documents" && item.raw?.file_url) {
      const s3Key = getS3KeyFromUrl(item.raw.file_url);
      if (s3Key) deleteS3File(s3Key).catch(() => {});
      else if (isCloudflareR2Url(item.raw.file_url)) {
        const key = extractR2Key(item.raw.file_url);
        if (key) deleteDocument(key).catch(() => {});
      } else if (item.raw.file_url.includes("/storage/v1/")) {
        const filePath = item.raw.file_url.split("/documents/")[1];
        if (filePath) supabase.storage.from("documents").remove([filePath]).catch(() => {});
      }
    }
  }
  return error;
}
