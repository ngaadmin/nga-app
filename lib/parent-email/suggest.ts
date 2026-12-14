import { normalizeEmailAddress } from "@/lib/validation/email";

/**
 * Domains we will offer when the typed domain is one edit away, or a single
 * adjacent swap (gmial.com -> gmail.com). Real inboxes that are one edit from
 * these (mail.com) are listed in DO_NOT_CORRECT so we do not rewrite them.
 */
const COMMON_DOMAINS = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.com.au",
  "outlook.com",
  "outlook.com.au",
  "live.com",
  "live.com.au",
  "yahoo.com",
  "yahoo.com.au",
  "ymail.com",
  "icloud.com",
  "me.com",
  "bigpond.com",
  "bigpond.net.au",
  "optusnet.com.au",
  "iinet.net.au",
  "msn.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
] as const;

const DO_NOT_CORRECT = new Set([
  "mail.com",
  "email.com",
  "gmx.com",
  "gmx.net",
  "pm.me",
]);

const TLD_FIXES: Array<[RegExp, string]> = [
  [/\.con$/, ".com"],
  [/\.cmo$/, ".com"],
  [/\.ocm$/, ".com"],
  [/\.comm$/, ".com"],
  [/\.cim$/, ".com"],
  [/\.nett$/, ".net"],
];

function isAdjacentSwap(typed: string, known: string): boolean {
  if (typed.length !== known.length) return false;
  const diffs: number[] = [];
  for (let i = 0; i < typed.length; i += 1) {
    if (typed[i] !== known[i]) diffs.push(i);
    if (diffs.length > 2) return false;
  }
  if (diffs.length !== 2) return false;
  const i = diffs[0];
  const j = diffs[1];
  if (i === undefined || j === undefined) return false;
  return j === i + 1 && typed[i] === known[j] && typed[j] === known[i];
}

function editDistanceAtMostOne(typed: string, known: string): boolean {
  const gap = Math.abs(typed.length - known.length);
  if (gap > 1) return false;
  if (typed === known) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < typed.length && j < known.length) {
    if (typed[i] === known[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (typed.length > known.length) i += 1;
    else if (typed.length < known.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  if (i < typed.length || j < known.length) edits += 1;
  return edits === 1;
}

/**
 * Full address to offer when the domain looks like a common misspelling.
 * Returns null when the address is invalid, already a known domain, or the
 * closest fix is ambiguous. The caller shows this and lets the person accept
 * or keep what they typed.
 */
export function suggestEmailTypo(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  const email = normalizeEmailAddress(normalized);
  if (!email) return null;
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!local || !domain || DO_NOT_CORRECT.has(domain)) return null;
  if ((COMMON_DOMAINS as readonly string[]).includes(domain)) return null;

  let candidate = domain;
  for (const [pattern, replacement] of TLD_FIXES) {
    if (pattern.test(candidate)) {
      candidate = candidate.replace(pattern, replacement);
      break;
    }
  }
  if ((COMMON_DOMAINS as readonly string[]).includes(candidate)) {
    return `${local}@${candidate}`;
  }

  const matches = COMMON_DOMAINS.filter(
    (known) => isAdjacentSwap(candidate, known) || editDistanceAtMostOne(candidate, known),
  );
  if (matches.length !== 1) return null;
  return `${local}@${matches[0]}`;
}
