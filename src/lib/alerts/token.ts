import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { absoluteUrl } from "@/lib/site";

// A separate purpose prefix, so a renew token can never pass as this one.
const PURPOSE = "search-alert-off";

function sign(alertId: string): string {
  const secret = process.env.RENEW_TOKEN_SECRET ?? process.env.SUPABASE_SECRET_KEY!;
  return createHmac("sha256", secret).update(`${PURPOSE}.${alertId}`).digest("base64url");
}

/** Works without login and never expires, like any unsubscribe link. */
export function createUnsubscribeUrl(alertId: string): string {
  return absoluteUrl(`/alarm-kapat?t=${alertId}.${sign(alertId)}`);
}

export function readUnsubscribeToken(token: string): string | null {
  const [alertId, signature] = token.split(".");
  if (!alertId || !signature) return null;

  const expected = Buffer.from(sign(alertId));
  const received = Buffer.from(signature);
  if (expected.length !== received.length) return null;

  return timingSafeEqual(expected, received) ? alertId : null;
}
