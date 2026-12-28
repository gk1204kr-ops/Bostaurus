import "server-only";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data: Record<string, string>;
}

export interface PushProvider {
  send(message: PushMessage): Promise<string>;
}

export class DisabledPushProvider implements PushProvider {
  async send(): Promise<string> {
    throw new Error("PUSH_DISABLED");
  }
}

function app() {
  const existing = getApps()[0];
  if (existing) return existing;
  const inline = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (inline) {
    let credentials: object;
    try {
      credentials = JSON.parse(inline) as object;
    } catch {
      throw new Error("Invalid Firebase service account configuration");
    }
    return initializeApp({ credential: cert(credentials) });
  }
  return initializeApp({ credential: applicationDefault() });
}

export class FirebasePushProvider implements PushProvider {
  async send(message: PushMessage) {
    return getMessaging(app()).send({
      token: message.token,
      notification: { title: message.title, body: message.body },
      data: message.data,
      android: { priority: "high" },
      apns: { payload: { aps: { sound: "default" } } },
    });
  }
}

export function getPushProvider(): PushProvider {
  return process.env.PUSH_NOTIFICATIONS_ENABLED === "true"
    ? new FirebasePushProvider()
    : new DisabledPushProvider();
}

export function pushFailureCode(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  )
    return error.code.slice(0, 120);
  return "push/unknown-error";
}

export function isInvalidPushToken(code: string) {
  return [
    "messaging/registration-token-not-registered",
    "messaging/invalid-registration-token",
    "messaging/invalid-argument",
  ].includes(code);
}
