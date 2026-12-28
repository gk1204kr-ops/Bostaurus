import { z } from "zod";

export type EnvironmentInput = Readonly<Record<string, string | undefined>>;

const environmentSchema = z.enum(["development", "test", "production"]);
const mongoUrl = z
  .string()
  .trim()
  .min(1)
  .refine((value) => {
    try {
      const normalized = value.replace(/^mongodb\+srv:\/\//i, "https://").replace(/^mongodb:\/\//i, "http://");
      const url = new URL(normalized);
      return (
        (/^mongodb(\+srv)?:\/\//i.test(value)) &&
        Boolean(url.hostname)
      );
    } catch {
      return false;
    }
  });

function required(input: EnvironmentInput, name: string, minimum = 1) {
  const value = input[name]?.trim();
  if (!value || value.length < minimum) throw new Error(`${name} must be configured`);
  return value;
}

export function getAppEnvironment(input: EnvironmentInput = process.env) {
  const result = environmentSchema.safeParse(input.APP_ENV ?? input.NODE_ENV ?? "development");
  if (!result.success) throw new Error("APP_ENV must be development, test, or production");
  if (result.data === "production" && input.OTP_DEV_BYPASS === "true")
    throw new Error("OTP development bypass is forbidden in production");
  return result.data;
}

export function requireMongoUrl(input: EnvironmentInput = process.env) {
  const candidate = input.MONGODB_URI?.trim() || input.DATABASE_URL?.trim();
  const result = mongoUrl.safeParse(candidate);
  if (!result.success) {
    throw new Error("MONGODB_URI (or DATABASE_URL) must be configured with a valid MongoDB URL");
  }
  return result.data;
}

export function validateProductionEnvironment(input: EnvironmentInput = process.env) {
  if (getAppEnvironment(input) !== "production") return;
  requireMongoUrl(input);
  required(input, "OTP_HASH_KEY", 32);
  if ((input.OTP_PROVIDER ?? "").toLowerCase() !== "http")
    throw new Error("Production OTP_PROVIDER must be http");
  const otpEndpoint = new URL(required(input, "OTP_HTTP_ENDPOINT"));
  if (otpEndpoint.protocol !== "https:") throw new Error("OTP_HTTP_ENDPOINT must use HTTPS");
  required(input, "OTP_HTTP_API_KEY", 16);
  if ((input.PAYMENT_PROVIDER ?? "").toLowerCase() !== "razorpay")
    throw new Error("Production PAYMENT_PROVIDER must be razorpay");
  required(input, "RAZORPAY_KEY_ID");
  required(input, "RAZORPAY_KEY_SECRET", 16);
  if ((input.REPORT_STORAGE_PROVIDER ?? "").toLowerCase() !== "s3")
    throw new Error("Production REPORT_STORAGE_PROVIDER must be s3");
  required(input, "REPORT_S3_BUCKET");
  required(input, "REPORT_S3_REGION");
  if (input.PUSH_NOTIFICATIONS_ENABLED === "true") {
    const hasInline = Boolean(input.FIREBASE_SERVICE_ACCOUNT_JSON?.trim());
    const hasApplicationCredentials = Boolean(input.GOOGLE_APPLICATION_CREDENTIALS?.trim());
    if (!hasInline && !hasApplicationCredentials)
      throw new Error("Firebase application credentials are required when push is enabled");
  }
}

export function operationalConfig(input: EnvironmentInput = process.env) {
  return {
    environment: getAppEnvironment(input),
    notifications: {
      inAppEnabled: input.IN_APP_NOTIFICATIONS_ENABLED !== "false",
      pushEnabled: input.PUSH_NOTIFICATIONS_ENABLED === "true",
    },
    lab: {
      name: input.REPORT_LAB_NAME?.trim() || "Bostaurus Lab",
      address: input.REPORT_LAB_ADDRESS?.trim() || null,
      contact: input.REPORT_LAB_CONTACT?.trim() || null,
    },
  } as const;
}
