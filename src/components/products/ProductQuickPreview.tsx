"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import { MoreVertical, ArrowLeft, X } from "lucide-react";
import { formatSpecValue, type ProductSpec } from "@/lib/product-json";
import { useSiteTheme } from "@/components/RouteThemeScope";
import { useExclusiveOverlay } from "@/components/OverlayCoordinator";
import { popoverAnimation } from "@/lib/motion";
import { cn } from "@/lib/utils";

export default function ProductQuickPreview({
  children,
  specs,
  detailHref,
  productName,
}: {
  children: ReactNode;
  specs: ProductSpec[];
  detailHref: string;
  productName: string;
}) {
  const [open, setOpen] = useState(false);
  // One instance renders per product card — a shared id would make every
  // card's popover fight over the same coordinator slot, so this is scoped
  // per instance instead of a hardcoded string like the single-instance panels.
  const instanceId = useId();
  useExclusiveOverlay(`product-quick-preview-${instanceId}`, open, () => setOpen(false));
  // Popover.Portal renders into document.body, outside RouteThemeScope's
  // wrapper div — CSS variables only inherit through real DOM ancestry, so
  // the theme class must be reapplied here (see NotificationBell.tsx/HeaderSearch.tsx).
  const siteTheme = useSiteTheme();
  const isLightTheme = siteTheme?.theme !== "dark";

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        {children}

        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={`مشخصات سریع ${productName}`}
            className="absolute right-1 top-1 z-20 flex size-11 items-center justify-center rounded-full bg-background/80 text-foreground/70 opacity-100 shadow-sm backdrop-blur-sm transition-opacity hover:bg-background hover:text-accent-500 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
          >
            <MoreVertical className="size-5" />
          </button>
        </Popover.Trigger>
      </div>

      {/* A real floating popover anchored to the trigger (not an overlay
          forced into the image's own box) — the image can be as small as the
          "list" product-card variant's 96px mobile thumbnail, nowhere near
          enough room for a title + spec rows + a link, which is what made
          the old inset-0 panel overlap/clip itself there. `collisionPadding`
          + Radix's own flip/shift keep it fully on-screen regardless of
          where the trigger sits, same as every other popover in this app
          (NotificationBell, HeaderSearch, CartMenu's pattern). */}
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="center"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            "z-50 flex w-72 max-w-[90vw] flex-col overflow-hidden rounded-2xl border border-foreground/10 bg-background shadow-2xl",
            isLightTheme && "theme-white-blue",
            popoverAnimation,
          )}
        >
          <div className="flex items-start justify-between gap-2 border-b border-foreground/10 px-4 py-3">
            <p className="truncate text-sm font-bold text-foreground">{productName}</p>
            <Popover.Close
              type="button"
              aria-label="بستن"
              className="-m-1 flex size-7 shrink-0 items-center justify-center rounded-full text-foreground/50 transition-colors hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-4" />
            </Popover.Close>
          </div>

          <div className="max-h-72 overflow-y-auto overscroll-contain p-3">
            {specs.length === 0 ? (
              <p className="px-1 text-xs text-foreground/50">مشخصاتی برای پیش‌نمایش ثبت نشده است.</p>
            ) : (
              <ul className="space-y-1.5">
                {specs.map((spec) => (
                  <li
                    key={spec.label}
                    className="flex items-baseline justify-between gap-2 border-b border-foreground/5 pb-1.5 text-xs last:border-0"
                  >
                    <span className="shrink-0 text-foreground/50">{spec.label}</span>
                    <span className="truncate font-medium text-foreground">{formatSpecValue(spec)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Link
            href={detailHref}
            onClick={() => setOpen(false)}
            className="flex min-h-11 shrink-0 items-center justify-center gap-1 border-t border-foreground/10 bg-accent-500/10 text-xs font-semibold text-accent-500 transition-colors hover:bg-accent-500/20"
          >
            بیشتر...
            <ArrowLeft className="size-3.5" />
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
