import "server-only";

import nodemailer from "nodemailer";
import { AppError } from "@/server/api/errors";

function config(env = process.env) {
  const user = env.SMTP_USER?.trim();
  const password = env.SMTP_PASSWORD?.replaceAll(" ", "").trim();
  const from = env.SMTP_FROM?.trim() || user;
  const appUrl = env.BOSTAURUS_CUSTOMER_APP_URL?.trim();
  const host = env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(env.SMTP_PORT || 465);
  if (!user || !password || !from || !Number.isInteger(port) || port < 1 || port > 65535)
    throw new AppError("SERVICE_UNAVAILABLE");
  let origin: URL | undefined;
  try {
    origin = appUrl ? new URL(appUrl) : undefined;
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  }
  if (origin && !["https:", "http:", "bostaurus:"].includes(origin.protocol))
    throw new AppError("SERVICE_UNAVAILABLE");
  return {
    user,
    password,
    from,
    host,
    port,
    origin,
    secure: env.SMTP_SECURE ? env.SMTP_SECURE === "true" : port === 465,
  };
}

export async function sendCustomerAccountEmail(
  email: string,
  purpose: "verify" | "reset",
  token: string,
) {
  const settings = config();
  if (!settings.origin) throw new AppError("SERVICE_UNAVAILABLE");
  const url = new URL(purpose === "verify" ? "verify-email" : "reset-password", settings.origin);
  url.searchParams.set("token", token);
  const verifying = purpose === "verify";
  const title = verifying
    ? "Verify your Bostaurus Lab account"
    : "Reset your Bostaurus Lab password";
  const instruction = verifying
    ? "Confirm your email address to activate your customer account."
    : "Use this secure link to choose a new password. If you did not request this, ignore this message.";
  const transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.password },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  try {
    await transporter.sendMail({
      from: settings.from,
      to: email,
      subject: title,
      text: `${instruction}\n\n${url.toString()}\n\nThis link expires in 30 minutes.`,
      html: `<p>${instruction}</p><p><a href="${url.toString()}">${title}</a></p><p>This link expires in 30 minutes.</p>`,
    });
  } finally {
    transporter.close();
  }
}

export async function sendCustomerEmailOtp(
  email: string,
  purpose: "verify" | "reset",
  otp: string,
) {
  const settings = config();
  const title =
    purpose === "verify" ? "Verify your Bostaurus Lab email" : "Reset your Bostaurus Lab password";
  const instruction =
    purpose === "verify"
      ? "Enter this code in Bostaurus Lab to verify your customer email."
      : "Enter this code in Bostaurus Lab to reset your customer password.";
  const transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.secure,
    auth: { user: settings.user, pass: settings.password },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  try {
    const result = await transporter.sendMail({
      from: settings.from,
      to: email,
      subject: title,
      text: `${instruction}\n\n${otp}\n\nThis code expires in 10 minutes and can be used once. Do not share it with anyone. If you did not request it, ignore this email.`,
      html: `<p>${instruction}</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold">${otp}</p><p>This code expires in 10 minutes and can be used once. Do not share it with anyone. If you did not request it, ignore this email.</p>`,
    });
    if (!result.accepted?.length) throw new AppError("SERVICE_UNAVAILABLE");
  } catch {
    throw new AppError("SERVICE_UNAVAILABLE");
  } finally {
    transporter.close();
  }
}
