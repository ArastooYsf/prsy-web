import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { prisma } from "@/lib/prisma";
import { containsWhitespace } from "@/lib/validation";
import { hashResetToken } from "@/lib/password-reset";
import { logEvent } from "@/lib/logger";
import { notifyAccountSecurityChange } from "@/lib/notifications/events";

// The token itself is 256 bits (infeasible to brute force), so this limit is
// just a generic abuse backstop, not an attempt-limiting mechanism.
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;

const ipRateLimiter = new RateLimiterMemory({ points: RATE_LIMIT_MAX, duration: RATE_LIMIT_WINDOW_SECONDS });

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  try {
    await ipRateLimiter.consume(ip);
  } catch {
    return NextResponse.json({ error: "تعداد درخواست‌ها بیش از حد مجاز است، کمی بعد دوباره تلاش کنید." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";

  if (!token) {
    return NextResponse.json({ error: "لینک بازیابی نامعتبر است." }, { status: 400 });
  }
  // Same password rules as every other password-setting form — see
  // src/components/account/PasswordForm.tsx and src/lib/validation.ts.
  if (newPassword.length < 8) {
    return NextResponse.json({ error: "رمز عبور جدید باید حداقل ۸ کاراکتر باشد." }, { status: 400 });
  }
  if (containsWhitespace(newPassword)) {
    return NextResponse.json({ error: "رمز عبور جدید نباید شامل فاصله باشد." }, { status: 400 });
  }

  const user = await prisma.user.findFirst({ where: { passwordResetTokenHash: hashResetToken(token) } });

  if (
    !user ||
    user.deletedAt ||
    !user.passwordResetTokenExpires ||
    user.passwordResetTokenExpires < new Date()
  ) {
    return NextResponse.json({ error: "لینک بازیابی نامعتبر یا منقضی شده است. دوباره درخواست دهید." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: passwordHash,
      // One-time use — can't be replayed once spent.
      passwordResetTokenHash: null,
      passwordResetTokenExpires: null,
      // A successful reset is itself a strong identity proof, same as a
      // successful login (see src/lib/auth.ts) — so it clears any stale
      // lockout instead of leaving the account locked despite just proving
      // ownership of the inbox.
      failedLoginAttempts: 0,
      lockedUntil: null,
    },
  });

  await logEvent({
    actor: { id: user.id, name: user.name, email: user.email, role: user.role },
    action: "update",
    target: { type: "user", id: user.id, label: "بازیابی رمز عبور" },
  });
  await notifyAccountSecurityChange({ user: { id: user.id, email: user.email }, kind: "password_changed" });

  return NextResponse.json({ ok: true });
}
