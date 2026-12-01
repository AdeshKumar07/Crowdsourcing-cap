import nodemailer, { type Transporter } from "nodemailer";
import { env, smtpConfigured } from "../config/env.js";
import { logEvent } from "../utils/logger.js";

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!smtpConfigured || !env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    throw new Error("SMTP email service is not configured.");
  }
  transporter ??= nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
  return transporter;
}

export async function sendVerificationOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
  expiresInMinutes: number;
}): Promise<void> {
  const from = env.EMAIL_FROM ?? `"ChallengeCommons" <${env.SMTP_USER ?? "no-reply@example.com"}>`;
  const subject = "Verify your ChallengeCommons account (OTP)";
  const text = [
    `Hello ${params.name},`,
    "",
    `Your ChallengeCommons email verification code is: ${params.otp}`,
    `This code expires in ${params.expiresInMinutes} minutes.`,
    "",
    "If you did not request this account, you can safely ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e6dc;border-radius:6px;background:#fbfcf8;color:#162b29">
      <div style="display:inline-block;padding:8px 12px;border-radius:10px;background:#daf36c;color:#183d30;font-weight:800;font-size:13px;margin-bottom:16px">SC · ChallengeCommons</div>
      <h2 style="margin:0 0 12px;color:#183d32">Verify your email address</h2>
      <p style="margin:0 0 16px;line-height:1.6">Hello ${params.name.replace(/[<>&]/g, "")},</p>
      <p style="margin:0 0 16px;line-height:1.6">Enter this 6-digit verification code to activate your ChallengeCommons account:</p>
      <div style="font-size:28px;font-weight:800;letter-spacing:6px;padding:14px 18px;background:#183d32;color:#daf36c;border-radius:5px;text-align:center;margin:0 0 18px">${params.otp}</div>
      <p style="margin:0;font-size:12px;color:#63736c">This OTP expires in ${params.expiresInMinutes} minutes. Never share this code with anyone.</p>
    </div>
  `;

  await getTransporter().sendMail({ from, to: params.to, subject, text, html });
  logEvent("INFO", "Verification OTP email sent", { category: "email_otp" });
}

export async function sendPasswordResetOtpEmail(params: {
  to: string;
  name: string;
  otp: string;
  requestId: string;
  expiresInMinutes: number;
}): Promise<void> {
  const from = env.EMAIL_FROM ?? `"ChallengeCommons" <${env.SMTP_USER ?? "no-reply@example.com"}>`;
  const subject = `Reset your ChallengeCommons password (Ref: ${params.requestId})`;
  const text = [
    `Hello ${params.name},`,
    "",
    `We received a password reset request (Reference: ${params.requestId}).`,
    `Your unique password reset code is: ${params.otp}`,
    `This code expires in ${params.expiresInMinutes} minutes and can only be used once.`,
    "",
    "If you did not request a password reset, you can safely ignore this email and your password will remain unchanged.",
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e6dc;border-radius:6px;background:#fbfcf8;color:#162b29">
      <div style="display:inline-block;padding:8px 12px;border-radius:10px;background:#daf36c;color:#183d30;font-weight:800;font-size:13px;margin-bottom:16px">SC · ChallengeCommons</div>
      <h2 style="margin:0 0 12px;color:#183d32">Reset your password</h2>
      <p style="margin:0 0 12px;line-height:1.6">Hello ${params.name.replace(/[<>&]/g, "")},</p>
      <p style="margin:0 0 16px;line-height:1.6">Use this unique one-time reset code to set a new password for your ChallengeCommons account (Request Ref: <strong>${params.requestId}</strong>):</p>
      <div style="font-size:28px;font-weight:800;letter-spacing:6px;padding:14px 18px;background:#183d32;color:#daf36c;border-radius:5px;text-align:center;margin:0 0 18px">${params.otp}</div>
      <p style="margin:0;font-size:12px;color:#63736c">This code expires in ${params.expiresInMinutes} minutes and can only be used once. If you did not request this, ignore this email.</p>
    </div>
  `;

  await getTransporter().sendMail({ from, to: params.to, subject, text, html });
  logEvent("INFO", "Password reset OTP email sent", { category: "password_reset" });
}
