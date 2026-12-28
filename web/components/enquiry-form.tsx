"use client";

import { useState, type FormEvent } from "react";

export function EnquiryForm({
  platformUrl,
  defaultSubject = "",
  source = "WEB_CONTACT",
}: {
  platformUrl: string;
  defaultSubject?: string;
  source?: "WEB_CONTACT" | "CUSTOM_TEST" | "RESOURCE_REQUEST";
}) {
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setSuccess("");
    setError("");
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await fetch(`${platformUrl.replace(/\/+$/, "")}/api/v1/public/enquiries`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone") || null,
          subject: fd.get("subject") || defaultSubject || null,
          message: fd.get("message"),
          source,
        }),
      });
      const body = (await res.json()) as { success?: boolean; error?: { message?: string } };
      if (!res.ok || !body.success) {
        setError(body.error?.message ?? "Unable to submit enquiry. Please check your details.");
        return;
      }
      setSuccess("Thank you! Your enquiry has been sent to our laboratory coordination team.");
      form.reset();
    } catch {
      setError("Network error while sending enquiry. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <label>
        Full name
        <input name="name" required maxLength={120} placeholder="Your full name" />
      </label>
      <label>
        Email address
        <input name="email" type="email" required maxLength={150} placeholder="you@example.com" />
      </label>
      <label>
        Phone number
        <input name="phone" type="tel" maxLength={24} placeholder="+91 ..." />
      </label>
      <label>
        Subject
        <input
          name="subject"
          defaultValue={defaultSubject}
          maxLength={160}
          placeholder="e.g. Custom soil / feed test enquiry"
        />
      </label>
      <label>
        Testing requirement
        <textarea
          name="message"
          rows={4}
          required
          maxLength={3000}
          placeholder="Describe sample type, parameters, or pickup location..."
        />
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
    </form>
  );
}
