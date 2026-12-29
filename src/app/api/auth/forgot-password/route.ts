import { NextResponse } from "next/server";
import { RateLimiterMemory } from "rate-limiter-flexible";
import { prisma } from "@/lib/prisma";
import { isValidEmail } from "@/lib/validation";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  RESET_TOKEN_TTL_MS,
  RESEND_COOLDOWN_MS,
  resetTokenIssuedAt,
  generateResetToken,
  hashResetToken,
  sendPasswordResetEmail,
} from "@/lib/password-reset";

// Anonymous + triggers a real Resend send, so it's rate-limited the same way
// as src/app/api/legal-entity/inquire/route.ts.
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 15 * 60;

const ipRateLimiter = new RateLimiterMemory({ points: RATE_LIMIT_MAX, duration: RATE_LIMIT_WINDOW_SECONDS });

const GENERIC_OK_MESSAGE = "اگر این ایمیل در سامانه ثبت شده باشد، لینک بازیابی رمز عبور برایش ارسال شد.";

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  try {
    await ipRateLimiter.consume(ip);
  } catch {
    return NextResponse.json({ error: "تعداد درخواست‌ها بیش از حد مجاز است، کمی بعد دوباره تلاش کنید." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";

  const turnstileOk = await verifyTurnstileToken(body?.turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json({ error: "تأیید ربات‌نبودن ناموفق بود، دوباره تلاش کنید." }, { status: 400 });
  }

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "ایمیل معتبر نیست." }, { status: 400 });
  }

  // Deliberately the SAME response below whether or not this email is
  // registered — this endpoint must never give an anonymous caller a way to
  // enumerate accounts. Everything from here on only affects side effects
  // (DB write, email send) the response doesn't reveal.
  const user = await prisma.user.findUnique({ where: { email } });

  if (user && !user.deletedAt) {
    const withinCooldown =
      user.passwordResetTokenExpires != null &&
      Date.now() - resetTokenIssuedAt(user.passwordResetTokenExpires).getTime() < RESEND_COOLDOWN_MS;

    if (!withinCooldown) {
      const token = generateResetToken();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetTokenHash: hashResetToken(token),
          passwordResetTokenExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      });
      // Best-effort, same reasoning as the signup email in
      // src/app/api/auth/register/route.ts — and doubly so here, since
      // surfacing a send failure would itself leak that this email exists.
      await sendPasswordResetEmail(user.email, token).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true, message: GENERIC_OK_MESSAGE });
}
