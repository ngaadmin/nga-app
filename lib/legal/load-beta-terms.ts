import fs from "node:fs";
import path from "node:path";
import { betaTermsMarkdownForPage } from "@/lib/legal/beta-terms";
import {
  parsePrivacyMarkdown,
  type PrivacyBlock,
} from "@/lib/privacy/parse-privacy-markdown";

/** Single source file for the approved Beta Terms. Read at build. */
export function betaTermsSourcePath(): string {
  return path.join(process.cwd(), "content", "beta-terms.md");
}

export function loadBetaTermsMarkdown(): string {
  return fs.readFileSync(betaTermsSourcePath(), "utf8");
}

export function loadBetaTerms(): PrivacyBlock[] {
  return parsePrivacyMarkdown(betaTermsMarkdownForPage(loadBetaTermsMarkdown()));
}
