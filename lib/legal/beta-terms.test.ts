import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "@/app/beta/terms/page";
import { PrivacyPolicyView } from "@/components/legal/privacy-policy-view";
import { AppFooter } from "@/components/legal/app-footer";
import {
  betaTermsMarkdownForPage,
  BETA_TERMS_VERSION,
} from "@/lib/legal/beta-terms";
import { loadBetaTerms, loadBetaTermsMarkdown } from "@/lib/legal/load-beta-terms";
import {
  collectLinks,
  inlineText,
  safePolicyHref,
  type PrivacyBlock,
} from "@/lib/privacy/parse-privacy-markdown";

function unlink(value: string): string {
  return value.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
}

/** Visible lines of the approved markdown, with link labels kept and syntax removed. */
function approvedLines(source: string): string[] {
  const lines: string[] = [];
  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line || line === "---" || /^\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(line)) {
      continue;
    }
    if (line.startsWith("|")) {
      const cells = line
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => unlink(cell.trim()));
      lines.push(...cells);
      continue;
    }
    lines.push(unlink(line.replace(/^#{1,6}\s+/, "").replace(/^- /, "")));
  }
  return lines;
}

function renderedLines(blocks: PrivacyBlock[]): string[] {
  const lines: string[] = [];
  for (const block of blocks) {
    if (block.kind === "hr") continue;
    if (block.kind === "ul") {
      lines.push(...block.items.map(inlineText));
    } else if (block.kind === "table") {
      lines.push(...block.headers.map(inlineText));
      for (const row of block.rows) lines.push(...row.map(inlineText));
    } else {
      lines.push(inlineText(block.children));
    }
  }
  return lines;
}

describe("beta terms source", () => {
  const markdown = loadBetaTermsMarkdown();
  const blocks = loadBetaTerms();

  it("keeps the approved wording and turns the website links into in-app paths", () => {
    expect(markdown.startsWith("# Beta Terms\n")).toBe(true);
    expect(markdown).toContain("](https://nextgenachievers.com/terms)");
    expect(markdown).toContain("](https://nextgenachievers.com/privacy)");
    expect(betaTermsMarkdownForPage(markdown)).toContain("](/terms)");
    expect(betaTermsMarkdownForPage(markdown)).toContain("](/privacy)");
    expect(betaTermsMarkdownForPage(markdown)).not.toContain("https://nextgenachievers.com/");
    expect(renderedLines(blocks)).toEqual(approvedLines(markdown));
    expect(collectLinks(blocks)).toEqual([
      { href: "/terms", text: "Terms and Conditions" },
      { href: "/terms", text: "Terms and Conditions" },
      { href: "/privacy", text: "Privacy policy" },
    ]);
    expect(blocks.filter((block) => block.kind === "h2")).toHaveLength(10);
    const table = blocks.find((block) => block.kind === "table");
    expect(table?.kind).toBe("table");
    if (table?.kind === "table") {
      expect(table.rows).toHaveLength(6);
      expect(inlineText(table.rows[0]?.[0] ?? [])).toBe("Beta test opens");
      expect(inlineText(table.rows[4]?.[1] ?? [])).toBe("Sunday, January 10, 2027");
    }
    expect(blocks.some((block) => block.kind === "hr")).toBe(true);
    expect(BETA_TERMS_VERSION).toBe("2026-12-21");
    expect(markdown).toContain(
      "Vercel Web Analytics counts aggregated page views and visitors without cookies.",
    );
    expect(markdown).toContain(
      "The anonymous beta visit count uses a random ID stored in the browser's local storage.",
    );
    expect(markdown).not.toContain("We don't use analytics or tracking cookies.");
  });

  it("renders with the legal page type scale and does not print the rule marks", () => {
    const html = renderToStaticMarkup(
      createElement(PrivacyPolicyView, { blocks }),
    );
    expect(html).toContain("<h1");
    expect(html).toContain("Beta Terms");
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain("text-base");
    expect(html).toContain('data-privacy-table');
    expect(html).toContain("<hr");
    expect(html).not.toContain("---");
    expect(html).toContain("info@nextgenachievers.com");
    expect(html).toContain("Next Gen Achievers Pty Ltd, ABN 49 685 561 344");
  });

  it("allows only in-app paths, http, and mailto", () => {
    expect(safePolicyHref("/privacy")).toBe("/privacy");
    expect(safePolicyHref("/terms")).toBe("/terms");
    expect(safePolicyHref("/beta/terms")).toBe("/beta/terms");
    expect(safePolicyHref("//evil.example/terms")).toBeNull();
    expect(safePolicyHref("javascript:alert(1)")).toBeNull();
  });
});

describe("beta terms page", () => {
  it("is a public page search engines should not index", () => {
    expect(metadata.title).toBe("Beta Terms");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("puts Beta Terms in the shared legal footer beside Privacy", () => {
    const html = renderToStaticMarkup(createElement(AppFooter));
    expect(html).toContain('href="/beta/terms"');
    expect(html).toContain("Beta Terms");
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="https://nextgenachievers.com/terms"');
  });
});
