import "server-only";
import type { FieldErrors } from "@/contracts/api";

export const errorDefinitions = {
  INVALID_CREDENTIALS: { status: 401, message: "Invalid email or password" },
  SERVICE_UNAVAILABLE: { status: 503, message: "Service temporarily unavailable" },
  VALIDATION_ERROR: { status: 422, message: "Request validation failed" },
  EMAIL_OTP_INVALID: {
    status: 422,
    message: "The code is invalid or expired. Request a new code.",
  },
  AUTHENTICATION_REQUIRED: { status: 401, message: "Authentication required" },
  FORBIDDEN: { status: 403, message: "This action is not permitted" },
  NOT_FOUND: { status: 404, message: "Resource not found" },
  CONFLICT: { status: 409, message: "The request conflicts with the current state" },
  RATE_LIMITED: { status: 429, message: "Too many requests" },
  ADDRESS_NOT_SERVICEABLE: {
    status: 422,
    message: "This address is outside current service areas",
  },
  BOOKING_SELECTION_INVALID: {
    status: 422,
    message: "One or more selected tests or packages are unavailable or overlap",
  },
  BOOKING_NOT_CANCELLABLE: { status: 409, message: "This booking can no longer be cancelled" },
  IDEMPOTENCY_CONFLICT: {
    status: 409,
    message: "This request key was already used for a different booking",
  },
  PAYMENT_NOT_PAYABLE: { status: 409, message: "This booking is not payable" },
  PAYMENT_ORDER_PENDING: { status: 409, message: "Payment order is still being prepared" },
  PAYMENT_INVALID_RESULT: { status: 422, message: "Payment could not be verified" },
  PAYMENT_INVALID_SIGNATURE: { status: 401, message: "Invalid payment webhook signature" },
  PAYMENT_PROVIDER_UNAVAILABLE: { status: 503, message: "Payment provider is unavailable" },
  BOOKING_PAYMENT_PENDING: { status: 409, message: "A payment attempt is still pending" },
  LOGISTICS_NOT_AVAILABLE: { status: 409, message: "Logistics are not available for this booking" },
  LOGISTICS_FLOW_UNAVAILABLE: { status: 409, message: "This courier flow is unavailable" },
  LOGISTICS_ALREADY_SELECTED: { status: 409, message: "A courier flow is already selected" },
  INVALID_LOGISTICS_TRANSITION: {
    status: 409,
    message: "This logistics transition is not allowed",
  },
  SAMPLE_NOT_READY: { status: 409, message: "This sample is not ready for that action" },
  LAB_TEST_NOT_READY: { status: 409, message: "This sample is not ready for laboratory testing" },
  INVALID_LAB_TRANSITION: { status: 409, message: "This laboratory transition is not allowed" },
  LAB_RESULT_INCOMPLETE: { status: 409, message: "Required laboratory results are incomplete" },
  LAB_RESULT_INVALID: { status: 422, message: "One or more laboratory results are invalid" },
  REPORT_NOT_ELIGIBLE: { status: 409, message: "This sample is not ready for report generation" },
  INVALID_REPORT_TRANSITION: { status: 409, message: "This report transition is not allowed" },
  REPORT_FILE_UNAVAILABLE: { status: 503, message: "The report file is temporarily unavailable" },
  INTERNAL_ERROR: { status: 500, message: "An unexpected error occurred" },
} as const;
export type ErrorCode = keyof typeof errorDefinitions;

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly fields?: FieldErrors,
  ) {
    super(errorDefinitions[code].message);
    this.name = "AppError";
  }
}
export function mapError(error: unknown) {
  const known = error instanceof AppError ? error : new AppError("INTERNAL_ERROR");
  return {
    ...errorDefinitions[known.code],
    code: known.code,
    ...(known.code === "VALIDATION_ERROR" && known.fields ? { fields: known.fields } : {}),
  };
}
