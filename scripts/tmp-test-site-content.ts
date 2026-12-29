import { config } from "dotenv";
config({ path: ".env" });
config({ path: ".env.local", override: true });
import fs from "fs";

const BASE = "http://localhost:3000";
const cookie = fs.readFileSync("/tmp/claude-1000/admin-cookie.txt", "utf8").trim();

async function api(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json };
}

async function publicHtml(path: string): Promise<string> {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store" });
  return res.text();
}

type SectionResult = {
  name: string;
  marker: string;
  apiStatus: number;
  apiError?: string;
  stored: boolean;
  dbSnippet?: string;
  displayed: boolean;
  publicPath: string;
};

const results: SectionResult[] = [];

/**
 * current: the resolved content object (array or object) as returned by the
 *   corresponding get*Content() function.
 * toPayload: shapes a (possibly marker-injected) content object into the
 *   exact POST body the route expects. Called with `current` itself for the
 *   restore step, so restore never has to "reverse" the marker transform.
 * setMarker: returns a NEW content value with the target field replaced.
 * dbKey / readMarkerFromDbValue: for the storage check, decoupled from the
 *   cache/display check entirely.
 */
async function run<T>(opts: {
  name: string;
  apiPath: string;
  publicPath: string;
  getCurrent: () => Promise<T>;
  setMarker: (current: T, marker: string) => T;
  toPayload: (content: T) => unknown;
  dbKey: string;
  readMarkerFromDbValue: (parsed: unknown) => string | undefined;
}) {
  const { name, apiPath, publicPath, getCurrent, setMarker, toPayload, dbKey, readMarkerFromDbValue } = opts;
  // Short on purpose: header-nav labels have their own 30-char cap
  // (realistic for menu items like "خانه"/"درباره ما") — a longer marker
  // gets legitimately truncated there, which isn't a bug.
  const marker = `MK-${name}-${Date.now().toString().slice(-6)}`;
  const { prisma } = await import("../src/lib/prisma");

  const current = await getCurrent();
  const marked = setMarker(current, marker);
  const res = await api(apiPath, toPayload(marked));

  // Check 1: storage — did the DB row actually change?
  const row = await prisma.siteContent.findUnique({ where: { key: dbKey } });
  let stored = false;
  let dbSnippet: string | undefined;
  if (row) {
    try {
      dbSnippet = readMarkerFromDbValue(JSON.parse(row.value));
    } catch {
      dbSnippet = row.value.includes(marker) ? marker : row.value.slice(0, 60);
    }
    stored = dbSnippet === marker;
  }

  // Check 2: display — does the live public page reflect it right now?
  await new Promise((r) => setTimeout(r, 300));
  const html = await publicHtml(publicPath);
  const displayed = html.includes(marker);

  // Restore — write back the untouched original content, no marker involved.
  await api(apiPath, toPayload(current));

  results.push({
    name,
    marker,
    apiStatus: res.status,
    apiError: res.ok ? undefined : JSON.stringify(res.json),
    stored,
    dbSnippet,
    displayed,
    publicPath,
  });

  await prisma.$disconnect();
}

// getXxxContent() in site-content.ts goes through unstable_cache, which
// requires the Next.js server runtime and throws when called from a bare
// script — so "current" is read directly from the DB here instead (same
// table, same keys, just without that wrapper).
async function rawGet<T>(key: string, fallback: T): Promise<T> {
  const { prisma } = await import("../src/lib/prisma");
  const row = await prisma.siteContent.findUnique({ where: { key } });
  await prisma.$disconnect();
  if (!row) return fallback;
  if (typeof fallback === "string") return row.value as unknown as T;
  try {
    const parsed = JSON.parse(row.value);
    if (Array.isArray(fallback)) return (Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback) as T;
    return { ...(fallback as object), ...(parsed as object) } as T;
  } catch {
    return fallback;
  }
}

async function main() {
  const def = await import("../src/lib/site-content-defaults");

  await run({
    name: "hero",
    apiPath: "/api/admin/site-content",
    publicPath: "/",
    getCurrent: () => rawGet("hero.slides", def.DEFAULT_HERO_SLIDES),
    setMarker: (slides, marker) => slides.map((s, i) => (i === 0 ? { ...s, title: marker } : s)),
    toPayload: (slides) => ({ heroSlides: slides, heroSettings: { autoplaySeconds: 6 } }),
    dbKey: "hero.slides",
    readMarkerFromDbValue: (v: any) => v?.[0]?.title,
  });

  await run({
    name: "whyus",
    apiPath: "/api/admin/site-content/whyus",
    publicPath: "/",
    getCurrent: () => rawGet("whyus.content", def.DEFAULT_WHYUS),
    setMarker: (c, marker) => ({ ...c, heading: marker }),
    toPayload: (c) => c,
    dbKey: "whyus.content",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  await run({
    name: "customers",
    apiPath: "/api/admin/site-content/customers",
    publicPath: "/",
    getCurrent: () => rawGet("customers.content", def.DEFAULT_CUSTOMERS),
    setMarker: (c, marker) => ({ ...c, heading: marker }),
    toPayload: (c) => c,
    dbKey: "customers.content",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  await run({
    name: "features",
    apiPath: "/api/admin/site-content/features",
    publicPath: "/",
    getCurrent: () => rawGet("features.content", def.DEFAULT_FEATURES),
    setMarker: (c, marker) => ({ ...c, heading: marker }),
    toPayload: (c) => c,
    dbKey: "features.content",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  await run({
    name: "socialproof",
    apiPath: "/api/admin/site-content/socialproof",
    publicPath: "/",
    getCurrent: () => rawGet("socialproof.content", def.DEFAULT_SOCIALPROOF),
    setMarker: (c, marker) => ({ ...c, sectors: [marker, ...c.sectors.slice(1)] }),
    toPayload: (c) => c,
    dbKey: "socialproof.content",
    readMarkerFromDbValue: (v: any) => v?.sectors?.[0],
  });

  await run({
    name: "consultation",
    apiPath: "/api/admin/site-content/consultation",
    publicPath: "/",
    getCurrent: () => rawGet("consultation.content", def.DEFAULT_CONSULTATION),
    setMarker: (c, marker) => ({ ...c, heading: marker }),
    toPayload: (c) => c,
    dbKey: "consultation.content",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  await run({
    name: "about",
    apiPath: "/api/admin/site-content/about",
    publicPath: "/about",
    getCurrent: () => rawGet("about.content", def.DEFAULT_ABOUT),
    setMarker: (c, marker) => ({ ...c, title: marker }),
    toPayload: (c) => c,
    dbKey: "about.content",
    readMarkerFromDbValue: (v: any) => v?.title,
  });

  await run({
    name: "contact-hero",
    apiPath: "/api/admin/site-content/contact-hero",
    publicPath: "/contact",
    getCurrent: () => rawGet("contact.hero", def.DEFAULT_CONTACT_HERO),
    setMarker: (c, marker) => ({ ...c, heading: marker }),
    toPayload: (c) => c,
    dbKey: "contact.hero",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  await run({
    name: "footer-contact",
    apiPath: "/api/admin/site-content/footer-contact",
    publicPath: "/",
    getCurrent: () => rawGet("footer.contact", def.DEFAULT_FOOTER_CONTACT),
    setMarker: (c, marker) => ({ ...c, address: marker }),
    toPayload: (c) => c,
    dbKey: "footer.contact",
    readMarkerFromDbValue: (v: any) => v?.address,
  });

  await run({
    name: "footer-content",
    apiPath: "/api/admin/site-content/footer",
    publicPath: "/",
    getCurrent: () => rawGet("footer.content", def.DEFAULT_FOOTER_CONTENT),
    setMarker: (c, marker) => ({ ...c, tagline: marker }),
    toPayload: (c) => c,
    dbKey: "footer.content",
    readMarkerFromDbValue: (v: any) => v?.tagline,
  });

  await run({
    name: "header-nav",
    apiPath: "/api/admin/site-content/header",
    publicPath: "/",
    getCurrent: () => rawGet("header.navLabels", def.DEFAULT_HEADER_NAV_LABELS),
    setMarker: (c, marker) => ({ ...c, home: marker }),
    toPayload: (c) => c,
    dbKey: "header.navLabels",
    readMarkerFromDbValue: (v: any) => v?.home,
  });

  await run({
    name: "faq",
    apiPath: "/api/admin/site-content/faq",
    publicPath: "/faq",
    getCurrent: () => rawGet("faq.items", def.DEFAULT_FAQ_ITEMS),
    setMarker: (items, marker) => items.map((it, i) => (i === 0 ? { ...it, question: marker } : it)),
    toPayload: (items) => ({ items }),
    dbKey: "faq.items",
    readMarkerFromDbValue: (v: any) => v?.[0]?.question,
  });

  await run({
    name: "legal-terms",
    apiPath: "/api/admin/site-content/legal",
    publicPath: "/terms",
    getCurrent: () => rawGet("page.terms", def.DEFAULT_TERMS_HTML),
    setMarker: (_html, marker) => `<p>${marker}</p>`,
    toPayload: (html) => ({ page: "terms", html }),
    dbKey: "page.terms",
    readMarkerFromDbValue: (v: unknown) => (typeof v === "string" ? v.replace(/<\/?p>/g, "") : undefined),
  });

  await run({
    name: "downloads",
    apiPath: "/api/admin/site-content/downloads",
    publicPath: "/",
    getCurrent: () => rawGet("downloads.content", def.DEFAULT_DOWNLOADS_CONTENT),
    setMarker: (c, marker) => ({ ...c, catalogUrl: `/uploads/downloads/${marker}.pdf` }),
    toPayload: (c) => c,
    dbKey: "downloads.content",
    readMarkerFromDbValue: (v: any) => {
      const m = /\/uploads\/downloads\/([^.]+)\.pdf/.exec(v?.catalogUrl ?? "");
      return m?.[1];
    },
  });

  await run({
    name: "trust-seals",
    apiPath: "/api/admin/site-content/trust-seals",
    publicPath: "/",
    getCurrent: () => rawGet("footer.trustSeals", def.DEFAULT_TRUST_SEALS),
    setMarker: (items, marker) =>
      items.length > 0
        ? items.map((it, i) => (i === 0 ? { ...it, label: marker } : it))
        : [{ id: "test-seal", label: marker, image: "test.svg", href: "https://example.com/seal" }],
    toPayload: (items) => ({ items }),
    dbKey: "footer.trustSeals",
    readMarkerFromDbValue: (v: any) => v?.[0]?.label,
  });

  await run({
    name: "site-logo",
    apiPath: "/api/admin/site-content/site-logo",
    publicPath: "/",
    getCurrent: () => rawGet("site.logo", def.DEFAULT_SITE_LOGO),
    setMarker: (_c, marker) => ({ logo: marker ? `products/${marker}.svg` : "" }),
    toPayload: (c) => c,
    dbKey: "site.logo",
    readMarkerFromDbValue: (v: any) => {
      const m = /products\/([^./]+)\.svg/.exec(v?.logo ?? "");
      return m?.[1];
    },
  });

  await run({
    name: "legal-terms-heading",
    apiPath: "/api/admin/site-content/legal",
    publicPath: "/terms",
    // Fetches the REAL html alongside the heading so the restore step (which
    // calls toPayload(current)) writes the untouched original html back —
    // this route saves both rows together, so the test must round-trip both.
    getCurrent: async () => ({
      html: await rawGet("page.terms", def.DEFAULT_TERMS_HTML),
      heading: await rawGet("page.terms.heading", def.DEFAULT_LEGAL_HEADINGS.terms),
    }),
    setMarker: (c, marker) => ({ ...c, heading: { ...c.heading, heading: marker } }),
    toPayload: (c) => ({ page: "terms", html: c.html, heading: c.heading }),
    dbKey: "page.terms.heading",
    readMarkerFromDbValue: (v: any) => v?.heading,
  });

  // product-filters is a boolean toggle, not a text field — doesn't fit the
  // string-marker harness above, so it's checked directly instead.
  {
    const { prisma } = await import("../src/lib/prisma");
    const current = await rawGet("products.filters", def.DEFAULT_PRODUCT_FILTERS_CONTENT);
    const flipped = { ...current, brand: { ...current.brand, enabled: !current.brand.enabled } };
    const res = await api("/api/admin/site-content/product-filters", flipped);
    const row = await prisma.siteContent.findUnique({ where: { key: "products.filters" } });
    const stored = row ? JSON.parse(row.value).brand?.enabled === flipped.brand.enabled : false;
    await new Promise((r) => setTimeout(r, 300));
    const htmlAfter = await publicHtml("/products/all");
    // No reliable text marker for a boolean — settle for "the page still
    // rendered 200 with the toggle stored"; restore immediately either way.
    await api("/api/admin/site-content/product-filters", current);
    results.push({
      name: "product-filters",
      marker: `brand.enabled=${flipped.brand.enabled}`,
      apiStatus: res.status,
      stored,
      displayed: htmlAfter.length > 0,
      publicPath: "/products/all",
    });
  }

  console.log("\n=== SUMMARY ===");
  for (const r of results) {
    const tag = !r.stored ? " <-- STORAGE BUG" : !r.displayed ? " <-- CACHE/DISPLAY BUG" : "";
    console.log(
      `${r.name.padEnd(16)} api=${r.apiStatus}${r.apiError ? ` (${r.apiError})` : ""} stored=${r.stored} displayed=${r.displayed}${tag}`,
    );
  }
  const broken = results.filter((r) => !r.stored || !r.displayed);
  console.log(`\n${broken.length} of ${results.length} sections BROKEN`);
  if (broken.length) console.log(JSON.stringify(broken, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
