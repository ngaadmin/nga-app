// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import {
  forgetParentSignupEmailPrefill,
  parseEmailFromHash,
  readParentSignupEmailHash,
  takeParentSignupEmailPrefill,
  urlWithoutHash,
} from "@/lib/onboarding/signup-email-hash";

const parent = (hash: string, search = "?as=parent") => ({
  pathname: "/onboarding/sign-up",
  search,
  hash,
});

afterEach(() => forgetParentSignupEmailPrefill());

describe("parseEmailFromHash", () => {
  it("decodes %40", () => {
    expect(parseEmailFromHash("#email=parent%40example.com")).toBe("parent@example.com");
  });

  it("keeps a literal + (plus addressing) and decodes %2B", () => {
    expect(parseEmailFromHash("#email=parent+beta@example.com")).toBe("parent+beta@example.com");
    expect(parseEmailFromHash("#email=parent%2Bbeta%40example.com")).toBe("parent+beta@example.com");
  });

  it("trims and lowercases", () => {
    expect(parseEmailFromHash("#email=%20Parent%40Example.COM%20")).toBe("parent@example.com");
  });

  it("ignores missing, malformed, invalid and over-long values silently", () => {
    expect(parseEmailFromHash("")).toBeNull();
    expect(parseEmailFromHash("#other=x")).toBeNull();
    expect(parseEmailFromHash("#email")).toBeNull();
    expect(parseEmailFromHash("#email=%E0%A4%A")).toBeNull();
    expect(parseEmailFromHash("#email=not-an-email")).toBeNull();
    expect(parseEmailFromHash("#email=a b%40example.com")).toBeNull();
    expect(parseEmailFromHash(`#email=${"a".repeat(250)}%40example.com`)).toBeNull();
    expect(parseEmailFromHash("#email=a%40b.com&email=c%40d.com")).toBeNull();
  });

  it("reads email alongside other hash keys", () => {
    expect(parseEmailFromHash("#utm=x&email=p%40example.com")).toBe("p@example.com");
  });
});

describe("readParentSignupEmailHash", () => {
  it("returns the email only for parent registration", () => {
    expect(readParentSignupEmailHash(parent("#email=p%40example.com"))).toBe("p@example.com");
  });

  it("ignores the learner sign-up path and sign-up with no as", () => {
    expect(readParentSignupEmailHash(parent("#email=p%40example.com", "?as=learner"))).toBeNull();
    expect(readParentSignupEmailHash(parent("#email=p%40example.com", ""))).toBeNull();
  });

  it("ignores other pages and a query email (only the hash counts)", () => {
    expect(
      readParentSignupEmailHash({
        pathname: "/onboarding/sign-in",
        search: "?as=parent",
        hash: "#email=p%40example.com",
      }),
    ).toBeNull();
    expect(readParentSignupEmailHash(parent("", "?as=parent&email=p%40example.com"))).toBeNull();
  });
});

describe("urlWithoutHash", () => {
  it("keeps the path and query", () => {
    expect(urlWithoutHash(parent("#email=p%40example.com"))).toBe("/onboarding/sign-up?as=parent");
  });
});

describe("takeParentSignupEmailPrefill", () => {
  const original = window.location.href;
  afterEach(() => window.history.replaceState(null, "", original));

  it("reads the hash, then removes it and keeps ?as=parent", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#email=p%40example.com");
    expect(takeParentSignupEmailPrefill()).toBe("p@example.com");
    expect(window.location.hash).toBe("");
    expect(window.location.pathname + window.location.search).toBe("/onboarding/sign-up?as=parent");
    // A second run (Strict Mode remount) still gets the email.
    expect(takeParentSignupEmailPrefill()).toBe("p@example.com");
  });

  it("does not strip or use a hash on the learner sign-up path", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=learner#email=p%40example.com");
    expect(takeParentSignupEmailPrefill()).toBeNull();
    expect(window.location.hash).toBe("#email=p%40example.com");
  });
});

describe("unsafe characters in the email hash", () => {
  it("rejects angle brackets, including the script-looking value", () => {
    expect(
      parseEmailFromHash("#email=%3Cscript%3Ealert(1)%3C%2Fscript%3E%40x.com"),
    ).toBeNull();
    expect(parseEmailFromHash("#email=<script>alert(1)</script>@x.com")).toBeNull();
    expect(parseEmailFromHash("#email=a%3Cb%40example.com")).toBeNull();
  });

  it("rejects quotes, backslash, spaces and control characters", () => {
    for (const bad of [
      "#email=a%22b%40example.com",
      "#email=a'b%40example.com",
      "#email=a%60b%40example.com",
      "#email=a%5Cb%40example.com",
      "#email=a%20b%40example.com",
      "#email=a%09b%40example.com",
      "#email=a%00b%40example.com",
      "#email=a%0Ab%40example.com",
      "#email=a(b)%40example.com",
      "#email=a,b%40example.com",
      "#email=a;b%40example.com",
      "#email=a:b%40example.com",
      "#email=a/b%40example.com",
    ]) {
      expect(parseEmailFromHash(bad)).toBeNull();
    }
  });

  it("rejects odd domains", () => {
    expect(parseEmailFromHash("#email=a%40-example.com")).toBeNull();
    expect(parseEmailFromHash("#email=a%40example.c")).toBeNull();
    expect(parseEmailFromHash("#email=a%40example..com")).toBeNull();
  });

  it("still accepts ordinary, plus and dot addresses", () => {
    expect(parseEmailFromHash("#email=parent%40example.com")).toBe("parent@example.com");
    expect(parseEmailFromHash("#email=parent+beta%40example.com")).toBe("parent+beta@example.com");
    expect(parseEmailFromHash("#email=first.last_1%40mail.example.co.uk")).toBe(
      "first.last_1@mail.example.co.uk",
    );
  });
});

describe("bare #email and empty #email= on parent sign-up", () => {
  const original = window.location.href;
  afterEach(() => window.history.replaceState(null, "", original));

  it("clears a bare #email", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#email");
    expect(takeParentSignupEmailPrefill()).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?as=parent");
  });

  it("clears #email= with an empty value", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#email=");
    expect(takeParentSignupEmailPrefill()).toBeNull();
    expect(window.location.hash).toBe("");
    expect(window.location.search).toBe("?as=parent");
  });

  it("clears #email&utm=x but keeps the path and query", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#email&utm=x");
    expect(takeParentSignupEmailPrefill()).toBeNull();
    expect(window.location.hash).toBe("");
  });

  it("leaves a bare #email on the learner path alone", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=learner#email");
    expect(takeParentSignupEmailPrefill()).toBeNull();
    expect(window.location.hash).toBe("#email");
  });

  it("leaves an unrelated hash such as #emailx or #foo alone", () => {
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#emailx");
    takeParentSignupEmailPrefill();
    expect(window.location.hash).toBe("#emailx");
    window.history.replaceState(null, "", "/onboarding/sign-up?as=parent#foo=1");
    takeParentSignupEmailPrefill();
    expect(window.location.hash).toBe("#foo=1");
  });
});
