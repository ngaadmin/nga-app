import { BETA_TERMS_PATH } from "@/lib/legal/paths";

/** Approved Beta Terms text published on 15 December 2026. Bump when it changes. */
export const BETA_TERMS_VERSION = "2026-12-15" as const;

/** Title stored with a recorded acceptance. */
export const BETA_TERMS_TITLE = "Beta Terms" as const;

export { BETA_TERMS_PATH };

export const BETA_TERMS_REQUIRED_ERROR =
  "Tick the box to agree to the Beta Terms, the Terms and Conditions and the Privacy Policy.";

/** account_history.detail must stay within this length. No schema change. */
export const ACCOUNT_HISTORY_DETAIL_MAX = 240;

/**
 * The approved markdown names the website. The beta app serves Privacy at
 * /privacy and sends /terms on to the published Terms and Conditions.
 */
const IN_APP_LEGAL_HREFS: Record<string, string> = {
  "https://nextgenachievers.com/terms": "/terms",
  "https://www.nextgenachievers.com/terms": "/terms",
  "https://nextgenachievers.com/privacy": "/privacy",
  "https://www.nextgenachievers.com/privacy": "/privacy",
};

/** Rewrite Terms and Privacy links to in-app paths. Other wording stays put. */
export function betaTermsMarkdownForPage(source: string): string {
  return source.replace(
    /\]\((https?:\/\/(?:www\.)?nextgenachievers\.com\/(?:terms|privacy))\)/g,
    (match, href: string) => {
      const path = IN_APP_LEGAL_HREFS[href];
      return path ? `](${path})` : match;
    },
  );
}
