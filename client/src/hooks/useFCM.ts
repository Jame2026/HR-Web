import { useEffect } from "react";
import { getToken, onMessage } from "firebase/messaging";
import { getFirebaseMessaging } from "@/lib/firebase";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

const registeredTokens = new Set<string>();
let inFlightRegistration: Promise<void> | null = null;

export function useFCM() {
  const { user } = useAuth();

  useEffect(() => {
    if (!user || !VAPID_KEY) return;

    let unsub: (() => void) | null = null;

    const init = async () => {
      if (inFlightRegistration) {
        await inFlightRegistration;
        return;
      }

      inFlightRegistration = (async () => {
        try {
          const msg = await getFirebaseMessaging();
          if (!msg) return;

          if ("Notification" in window && Notification.permission === "default") {
            await Notification.requestPermission();
          }
          if ("Notification" in window && Notification.permission !== "granted") return;

          const token = await getToken(msg, { vapidKey: VAPID_KEY });
          if (token) {
            const cacheKey = `${user.id}:${token}`;
            if (registeredTokens.has(cacheKey)) {
              return;
            }
            registeredTokens.add(cacheKey);

            await supabase.from("fcm_tokens").upsert(
              { user_id: user.id, token, device_type: "web" },
              { onConflict: "user_id, token" }
            );
          }

          unsub = onMessage(msg, (payload) => {
            const title = payload.notification?.title || "HRM_OPS";
            const body = payload.notification?.body || "";
            const link = payload.data?.link;
            if (Notification.permission === "granted") {
              const n = new Notification(title, { body, icon: "/favicon.png" });
              if (link) n.onclick = () => { window.focus(); window.location.href = link; };
            }
          });
        } catch {
          // FCM token not available (permissions denied or not supported)
        } finally {
          inFlightRegistration = null;
        }
      })();

      await inFlightRegistration;
    };

    init();

    return () => {
      if (unsub) unsub();
    };
  }, [user?.id]);
}
