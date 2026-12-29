"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import PasswordInput from "@/components/ui/PasswordInput";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import { useToast } from "@/components/ToastProvider";
import { containsWhitespace } from "@/lib/validation";

const inputClass =
  "w-full rounded-lg border border-foreground/10 bg-foreground/5 px-4 py-3 text-sm text-foreground placeholder:text-foreground/40 outline-none transition-colors focus:border-accent-500/50";

export default function ResetPasswordForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const token = useSearchParams().get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  if (!token) {
    return (
      <p className="text-center text-sm leading-6 text-foreground/70">
        لینک بازیابی نامعتبر است.{" "}
        <Link href="/forgot-password" className="font-semibold text-accent-400">
          دوباره درخواست دهید
        </Link>
        .
      </p>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <CheckCircle2 className="size-8 text-emerald-400" />
        <p className="text-sm leading-6 text-foreground/70">
          رمز عبور شما با موفقیت تغییر کرد. در حال انتقال به صفحه‌ی ورود...
        </p>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Same password rules used everywhere else a password is set — see
    // src/components/account/PasswordForm.tsx.
    if (newPassword.length < 8) {
      showToast("رمز عبور جدید باید حداقل ۸ کاراکتر باشد.", "error");
      return;
    }
    if (containsWhitespace(newPassword)) {
      showToast("رمز عبور جدید نباید شامل فاصله باشد.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("رمز عبور جدید و تکرار آن یکسان نیستند.", "error");
      return;
    }

    setSubmitting(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    const body = await res.json().catch(() => null);

    if (!res.ok) {
      setSubmitting(false);
      showToast(body?.error || "بازیابی رمز عبور با خطا مواجه شد.", "error");
      return;
    }

    setDone(true);
    setTimeout(() => router.push("/login"), 1800);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="newPassword" className="mb-1.5 block text-sm font-medium text-foreground/80">
          رمز عبور جدید
        </label>
        <PasswordInput
          id="newPassword"
          name="newPassword"
          dir="ltr"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className={inputClass}
          placeholder="حداقل ۸ کاراکتر"
        />
        <PasswordStrengthMeter password={newPassword} />
      </div>

      <div>
        <label htmlFor="confirmPassword" className="mb-1.5 block text-sm font-medium text-foreground/80">
          تکرار رمز عبور جدید
        </label>
        <PasswordInput
          id="confirmPassword"
          name="confirmPassword"
          dir="ltr"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={inputClass}
          placeholder="••••••••"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-2 w-full rounded-full bg-accent-500 px-7 py-3.5 text-sm font-semibold text-primary-foreground shadow-lg shadow-accent-500/25 transition-colors hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {submitting ? "در حال ذخیره..." : "تنظیم رمز عبور"}
      </button>
    </form>
  );
}
