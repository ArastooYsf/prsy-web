"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Phone, MessageCircle } from "lucide-react";

// Physical left/right (not RTL-logical start/end) — the ask is specifically
// "opposite corners of the screen", which for two visually-independent
// floating buttons should stay put regardless of text direction.
//
// Outline at rest, not filled accent-orange: DESIGN.md's One Signal Rule
// reserves solid orange for a single real action per page (the hero/section
// CTA), and these sit on every page simultaneously — two more orange circles
// stacked against whatever CTA that page already has would compete for
// attention instead of signaling one. Orange shows up on hover instead,
// matching how cards/buttons elsewhere only pick up color as an interaction
// response.
//
// Text labels are mandatory, not optional, even at this size — DESIGN.md
// explicitly bans an icon standing alone without one ("آیکون بدون برچسب
// متنی") for this specifically older/industrial audience.
const BUTTON_CLASS =
  "fixed bottom-6 z-40 flex items-center gap-2 rounded-full border border-foreground/10 bg-background/95 px-4 py-3 text-xs font-semibold text-foreground shadow-lg shadow-black/20 backdrop-blur-sm transition-colors hover:border-accent-500/40 hover:bg-accent-500 hover:text-accent-foreground sm:text-sm";

export default function FloatingContactButtons({ phoneHref }: { phoneHref: string }) {
  const pathname = usePathname();
  // Same pages Header.tsx hides its own chrome on — the account panel has
  // its own support channel (tickets) and the registration wizard is a
  // deliberately chrome-free focused flow; neither needs a marketing-site
  // "call us / chat with us" prompt layered on top.
  const hide = pathname?.startsWith("/account") || pathname === "/register";
  if (hide) return null;

  return (
    <>
      {/* "تماس تلفنی" (phone call), not "تماس با ما" — the header/footer
          already use that exact label for the link to /contact; this one
          dials directly, so it needs its own wording to not read as a
          duplicate of a different action. */}
      <a href={phoneHref} className={`${BUTTON_CLASS} right-4`} aria-label="تماس تلفنی">
        <Phone className="size-4 shrink-0" />
        تماس تلفنی
      </a>
      <Link href="/consultation" className={`${BUTTON_CLASS} left-4`} aria-label="چت با پشتیبانی">
        <MessageCircle className="size-4 shrink-0" />
        چت با ما
      </Link>
    </>
  );
}
