import { randomBytes, createHash } from "crypto";
import { sendEmail } from "@/lib/notifications/email";
import { passwordResetEmail } from "@/lib/notifications/templates";
import { SITE_URL } from "@/lib/site-url";

export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
// Mirrors RESEND_COOLDOWN_MS in email-verification.ts — keeps a "send again"
// click from hammering the same inbox (and Resend's quota) on every click.
export const RESEND_COOLDOWN_MS = 60 * 1000;

// 256 bits of entropy in the link itself (not a short typed-in code like the
// email-verification flow), so unlike that flow there's no attempt counter
// to maintain — brute-forcing the token is infeasible, expiry is the only
// time-based guard it needs.
export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// The moment a still-valid token was issued, derived from its own expiry —
// avoids a separate "sentAt" column just for the resend cooldown.
export function resetTokenIssuedAt(expiresAt: Date): Date {
  return new Date(expiresAt.getTime() - RESET_TOKEN_TTL_MS);
}

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const link = `${SITE_URL}/reset-password?token=${token}`;
  await sendEmail({ to, subject: "بازیابی رمز عبور حساب کاربری", html: passwordResetEmail({ link }) });
}
