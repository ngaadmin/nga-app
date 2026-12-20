import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  connection: vi.fn(async () => {}),
}));

vi.mock("next/navigation", async () => {
  const actual = await vi.importActual<typeof import("next/navigation")>(
    "next/navigation",
  );
  return {
    ...actual,
    notFound: () => {
      throw new Error("notFound");
    },
    redirect: (href: string) => {
      throw new Error(`redirect:${href}`);
    },
  };
});

vi.mock("@/lib/academy/lessons/payload/load-lesson-payload", () => ({
  loadBundledLessonPayload: vi.fn(),
}));

vi.mock("@/lib/academy/lessons/payload/explorer-m1/load-explorer-m1-payload", () => ({
  loadExplorerM1Payload: vi.fn(),
}));

vi.mock("@/lib/academy/lessons/payload/master/fetch-published", () => ({
  loadMasterLessonTrio: vi.fn(),
  academyLessonLog: vi.fn(),
}));

vi.mock("@/lib/academy/lessons/payload/validate-lesson-assets", () => ({
  assertLessonPayloadAssets: vi.fn(),
}));

vi.mock("@/components/academy/lesson/academy-lesson-player", () => ({
  AcademyLessonPlayer: () => null,
}));

import AcademyLessonPage from "@/app/dashboard/academy/lesson/[milestoneId]/page";

describe("Academy lesson routes past Module 1", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects Lesson 10 and later lessons back to the Academy hub", async () => {
    await expect(
      AcademyLessonPage({
        params: Promise.resolve({ milestoneId: "10" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("redirect:/dashboard/academy");

    await expect(
      AcademyLessonPage({
        params: Promise.resolve({ milestoneId: "18" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("redirect:/dashboard/academy");
  });
});
