interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  link?: string;
  broadcast?: boolean;
}

/**
 * Push delivery has no backend endpoint yet. Keep geofence callers safe without
 * invoking the retired Supabase Edge Function or emitting failed network calls.
 */
export async function sendPushNotificationSafe(_payload: PushPayload): Promise<boolean> {
  return false;
}
