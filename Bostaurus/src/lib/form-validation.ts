export type ApiErrorPayload = {
  error?: {
    message?: string;
    code?: string;
    fields?: Record<string, string[]>;
  };
};

export function extractApiErrorMessage(body: unknown, fallback = "Unable to save changes."): string {
  if (!body || typeof body !== "object") return fallback;
  const err = (body as ApiErrorPayload).error;
  if (!err) return fallback;
  if (err.fields && typeof err.fields === "object") {
    const entries = Object.entries(err.fields)
      .filter(([, msgs]) => Array.isArray(msgs) && msgs.length > 0)
      .map(([field, msgs]) => `${field === "_root" ? "Form" : field}: ${msgs.join(", ")}`);
    if (entries.length > 0) {
      return `${err.message ?? "Validation failed"} (${entries.join(" · ")})`;
    }
  }
  return err.message ?? fallback;
}

export function isValidHrefOrPath(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (v.startsWith("/")) return !v.startsWith("//") && !/\s/.test(v);
  try {
    const parsed = new URL(v);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function isValidPhoneInput(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\+?[0-9][0-9\s\-().]{6,23}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}
