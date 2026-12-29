"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import TurnstileWidget from "@/components/TurnstileWidget";
import { useToast } from "@/components/ToastProvider";
import { isValidEmail } from "@/lib/validation";

const inputClass =
  "w-full rounded-lg border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/40 outline-none transition-colors focus:border-accent-500/50";

export default function ForgotPasswordForm() {
  const { showToast } = useToast();
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValidEmail(email)) {
      showToast("ایمیل معتبر نیست.", "error");
      return;
    }
    if (!turnstileToken) {
      showToast("لطفاً تأیید کنید که ربات نیستید.", "error");
      return;
    }

    setLoading(true);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, turnstileToken }),
    });
    const body = await res.json().catch(() => null);
    setLoading(false);

    if (!res.ok) {
      showToast(body?.error || "درخواست با خطا مواجه شد.", "error");
      setTurnstileToken("");
      setTurnstileKey((k) => k + 1);
      return;
    }

    // Deliberately shown regardless of whether this email is actually
    // registered — see the API route's own comment on why the response
    // never reveals that.
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <MailCheck className="size-8 text-accent-400" />
        <p className="text-sm leading-6 text-foreground/70">
          اگر ایمیل <span dir="ltr" className="font-medium text-foreground">{email}</span> در سامانه ثبت شده باشد،
          لینک بازیابی رمز عبور برایش ارسال شد. ایمیلتان (و پوشه‌ی اسپم) را بررسی کنید.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground/80">
          ایمیل
        </label>
        <input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          placeholder="you@example.com"
        />
      </div>

      <TurnstileWidget key={turnstileKey} onVerify={setTurnstileToken} onExpire={() => setTurnstileToken("")} />

      <button
        type="submit"
        disabled={loading || !turnstileToken}
        className="mt-2 w-full rounded-full bg-accent-500 px-7 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-accent-500/25 transition-colors hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "در حال ارسال..." : "ارسال لینک بازیابی"}
      </button>
    </form>
  );
}
