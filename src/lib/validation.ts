const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email);
}

// Optional handle (register step 2) — kept ASCII-only (Latin letters/digits/
// underscore) since it's not displayed anywhere yet and may later back a
// URL-safe profile slug; a bare/empty string is valid (the field is optional).
const USERNAME_RE = /^[a-zA-Z0-9_]{3,30}$/;

export function isValidUsername(username: string): boolean {
  return username === "" || USERNAME_RE.test(username);
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

// Persian/Arabic-Indic keyboards produce non-ASCII digit characters (the
// project's own phone placeholders use them, e.g. "۰۹۱۲۳۴۵۶۷۸۹"), so phone
// validation must normalize them before matching an ASCII-digit regex.
export function normalizeDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (ch) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(ch);
    if (persianIndex !== -1) return String(persianIndex);
    return String(ARABIC_INDIC_DIGITS.indexOf(ch));
  });
}

// Iranian mobile numbers: optional +98 / 0098 / 98 / 0 prefix, then 9 and 9
// more digits (11 digits total in the common 09xxxxxxxxx form).
const IRAN_MOBILE_RE = /^(?:\+98|0098|98|0)?9\d{9}$/;

export function isValidIranPhone(phone: string): boolean {
  const cleaned = normalizeDigits(phone).replace(/[\s\-()]/g, "");
  return IRAN_MOBILE_RE.test(cleaned);
}

// Iran's شناسه ملی اشخاص حقوقی (legal-entity national ID) is exactly 11
// digits. Lives here (not api-ir.ts) so client components — e.g. the
// "استعلام" button's disabled state — can check format without bundling the
// server-only api.ir fetch client.
const NATIONAL_ID_RE = /^\d{11}$/;

export function isValidNationalIdFormat(nationalId: string): boolean {
  return NATIONAL_ID_RE.test(nationalId.trim());
}

// A space in a password is almost always an accident (autofill padding, a
// mobile keyboard's autocomplete) rather than intentional — rejected at
// input time instead of silently stripped, so the user isn't later locked
// out by a stored password that's invisibly different from what they typed.
export function containsWhitespace(value: string): boolean {
  return /\s/.test(value);
}
