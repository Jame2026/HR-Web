interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  link?: string;
  broadcast?: boolean;
}

/**
 * Push delivery has no backend endpoint yet. Keep geofence callers safe without
 * emitting failed network calls.
 */
export async function sendPushNotificationSafe(_payload: PushPayload): Promise<boolean> {
  return false;
}
