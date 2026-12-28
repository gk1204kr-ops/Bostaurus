"use client";

import { useState, type FormEvent } from "react";

type FieldErrors = Partial<Record<"name" | "email" | "phone" | "subject" | "message", string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidPhone(value: string): boolean {
  if (!/^\+?[0-9][0-9\s\-().]{6,23}$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function EnquiryForm({
  platformUrl,
  defaultSubject = "",
  source = "WEB_CONTACT",
}: {
  platformUrl: string;
  defaultSubject?: string;
  source?: "WEB_CONTACT" | "CUSTOM_TEST" | "RESOURCE_REQUEST";
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState(defaultSubject.trim().slice(0, 160));
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  function validateClient(): {
    errors: FieldErrors;
    cleaned: {
      name: string;
      email: string;
      phone: string | null;
      subject: string | null;
      message: string;
    };
  } {
    const errors: FieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedPhone = phone.trim();
    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      errors.name = "Please enter your full name (2–120 characters).";
    }
    if (!trimmedEmail || trimmedEmail.length > 254 || !EMAIL_RE.test(trimmedEmail)) {
      errors.email = "Please enter a valid email address.";
    }
    if (trimmedPhone && !isValidPhone(trimmedPhone)) {
      errors.phone = "Enter a valid phone number (7–15 digits).";
    }
    if (trimmedSubject && (trimmedSubject.length < 2 || trimmedSubject.length > 160)) {
      errors.subject = "Subject must be between 2 and 160 characters.";
    }
    if (trimmedMessage.length < 10 || trimmedMessage.length > 3000) {
      errors.message = "Please describe your testing requirement (10–3000 characters).";
    }

    return {
      errors,
      cleaned: {
        name: trimmedName,
        email: trimmedEmail,
        phone: trimmedPhone || null,
        subject: trimmedSubject || null,
        message: trimmedMessage,
      },
    };
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setSuccess("");
    setError("");
    const { errors, cleaned } = validateClient();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Please fix the highlighted fields below before submitting.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`${platformUrl.replace(/\/+$/, "")}/api/v1/public/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...cleaned,
          source,
        }),
      });
      const body = (await res.json()) as {
        success?: boolean;
        error?: { message?: string; fields?: Record<string, string[]> };
      };
      if (!res.ok || !body.success) {
        const apiFields = body.error?.fields;
        if (apiFields && Object.keys(apiFields).length > 0) {
          const nextFieldErrors: FieldErrors = {};
          for (const key of ["name", "email", "phone", "subject", "message"] as const) {
            if (apiFields[key]?.[0]) nextFieldErrors[key] = apiFields[key][0];
          }
          if (Object.keys(nextFieldErrors).length > 0) setFieldErrors(nextFieldErrors);
        }
        setError(body.error?.message ?? "Unable to submit enquiry. Please check your details.");
        return;
      }
      setSuccess("Thank you! Your enquiry has been sent to our laboratory coordination team.");
      setName("");
      setEmail("");
      setPhone("");
      setSubject(defaultSubject.trim().slice(0, 160));
      setMessage("");
      setFieldErrors({});
    } catch {
      setError("Network error while sending enquiry. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: "inherit" }}>
        <label>
          Full name
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "enquiry-name-err" : undefined}
            placeholder="Your full name"
          />
          {fieldErrors.name && (
            <small id="enquiry-name-err" className="field-error">
              {fieldErrors.name}
            </small>
          )}
        </label>
        <label>
          Email address
          <input
            name="email"
            type="email"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "enquiry-email-err" : undefined}
            placeholder="you@example.com"
          />
          {fieldErrors.email && (
            <small id="enquiry-email-err" className="field-error">
              {fieldErrors.email}
            </small>
          )}
        </label>
        <label>
          Phone number (optional)
          <input
            name="phone"
            type="tel"
            maxLength={24}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={fieldErrors.phone ? "enquiry-phone-err" : undefined}
            placeholder="+91 ..."
          />
          {fieldErrors.phone && (
            <small id="enquiry-phone-err" className="field-error">
              {fieldErrors.phone}
            </small>
          )}
        </label>
        <label>
          Subject (optional)
          <input
            name="subject"
            maxLength={160}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={fieldErrors.subject ? "enquiry-subject-err" : undefined}
            placeholder="e.g. Custom soil / feed test enquiry"
          />
          {fieldErrors.subject && (
            <small id="enquiry-subject-err" className="field-error">
              {fieldErrors.subject}
            </small>
          )}
        </label>
        <label>
          Testing requirement
          <textarea
            name="message"
            rows={4}
            required
            minLength={10}
            maxLength={3000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? "enquiry-message-err" : undefined}
            placeholder="Describe sample type, parameters, or pickup location..."
          />
          <small className="char-count">{message.trim().length} / 3000 characters (min 10)</small>
          {fieldErrors.message && (
            <small id="enquiry-message-err" className="field-error">
              {fieldErrors.message}
            </small>
          )}
        </label>
        {error && (
          <p className="form-feedback error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="form-feedback success" role="status">
            {success}
          </p>
        )}
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "Sending…" : "Send Enquiry"}
        </button>
      </fieldset>
    </form>
  );
}
