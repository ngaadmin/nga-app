// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import type { LaunchpadVentureView } from "@/lib/launchpad/content/venture-view";
import { saveVentureTestProgress } from "@/lib/launchpad/venture-test/venture-test-storage";
import { LaunchpadHome, type InProgressVenture } from "@/components/launchpad/venture-test/launchpad-home";
import { VentureFlow } from "@/components/launchpad/venture-test/venture-flow";

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

const L6: InProgressVenture = {
  ventureId: "dog-walking",
  name: "Dog walking",
  level: 6,
  floorName: "Growing",
  done: 13,
  total: 14,
  hasHandbook: true,
};

describe("Launchpad home shop fronts", () => {
  it("draws the 56px color icon on Dog walking and the grey icon on a locked tile", () => {
    render(<LaunchpadHome inProgress={[]} onOpenVenture={() => {}} />);
    const live = screen.getByRole("button", { name: "Dog walking. Open" });
    const locked = screen.getByRole("button", { name: "Babysitting. Locked" });
    expect(live.querySelector("img")?.getAttribute("src")).toBe("/launchpad/shopfront/web/dog-walking-256.png");
    expect(live.querySelector("img")?.className).toContain("size-14");
    expect(locked.querySelector("img")?.getAttribute("src")).toBe("/launchpad/shopfront/locked/babysitting.png");
    // Yard Maintenance and Handmade Jewelry are both open alongside Dog walking.
    expect(screen.getByRole("button", { name: "Yard Maintenance. Open" })).toBeTruthy();
    const jewelry = screen.getByRole("button", { name: "Handmade Jewelry. Open" });
    expect(jewelry.querySelector("img")?.getAttribute("src")).toBe(
      "/launchpad/shopfront/web/handmade-jewelry-v3-256.png",
    );
    expect(screen.getByRole("button", { name: "Bin cleaning. Locked" }).textContent).toContain("New");
    expect(screen.queryByRole("button", { name: /Writing a book/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Digital art shop/ })).toBeNull();
  });

  it("shows the three open businesses in an Open for testing bar under Business Ideas and above In Progress", () => {
    const onOpenVenture = vi.fn();
    render(<LaunchpadHome inProgress={[]} onOpenVenture={onOpenVenture} />);

    const carousel = screen.getByTestId("lp-carousel");
    const heading = screen.getByRole("heading", { name: "Open for testing" });
    const bar = screen.getByTestId("lp-open-for-testing");
    const inProgress = screen.getByRole("heading", { name: "In Progress" });

    expect(heading.textContent).toBe("Open for testing");
    expect(heading.textContent?.toLowerCase()).not.toContain("beta");
    expect(heading.className).toContain("font-heading");
    expect(heading.className).toContain("text-lg");
    expect(heading.className).toContain("font-bold");
    expect(heading.className).toContain("text-nga-ink");
    expect(carousel.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(heading.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bar.compareDocumentPosition(inProgress) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Business Ideas" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Business Ideas" })).toBe(carousel);

    const items = [...bar.querySelectorAll("[data-open-for-testing]")];
    expect(items.map((el) => el.getAttribute("data-open-for-testing"))).toEqual([
      "lawn-mowing",
      "handmade-jewelry",
      "dog-walking",
    ]);
    expect(bar.className).toContain("overflow-x-auto");
    expect(bar.firstElementChild?.className).toContain("flex");
    expect(bar.firstElementChild?.className).toContain("items-start");

    const dog = screen.getByRole("button", { name: "Dog walking. Open for testing" });
    const yard = screen.getByRole("button", { name: "Yard Maintenance. Open for testing" });
    const jewelry = screen.getByRole("button", { name: "Handmade Jewelry. Open for testing" });
    expect(dog.querySelector("img")?.getAttribute("src")).toBe("/launchpad/shopfront/web/dog-walking-256.png");
    expect(yard.querySelector("img")?.getAttribute("src")).toBe("/launchpad/shopfront/web/lawn-mowing-256.png");
    expect(jewelry.querySelector("img")?.getAttribute("src")).toBe(
      "/launchpad/shopfront/web/handmade-jewelry-v3-256.png",
    );
    expect(dog.textContent).toContain("Dog walking");
    expect(dog.textContent).not.toContain("Featured");
    expect(yard.textContent).toContain("Yard Maintenance");
    expect(jewelry.textContent).toContain("Handmade Jewelry");
    expect(screen.getByRole("button", { name: "Dog walking. Open" }).textContent).not.toContain("Featured");

    fireEvent.click(yard);
    fireEvent.click(jewelry);
    fireEvent.click(dog);
    expect(onOpenVenture.mock.calls.map((call) => call[0])).toEqual([
      "lawn-mowing",
      "handmade-jewelry",
      "dog-walking",
    ]);
  });

  it("keeps the Open for testing bar to the businesses that loaded", () => {
    render(
      <LaunchpadHome
        inProgress={[]}
        onOpenVenture={() => {}}
        openVentureIds={["dog-walking", "lawn-mowing"]}
      />,
    );
    const bar = screen.getByTestId("lp-open-for-testing");
    expect([...bar.querySelectorAll("[data-open-for-testing]")].map((el) => el.getAttribute("data-open-for-testing"))).toEqual([
      "lawn-mowing",
      "dog-walking",
    ]);
    expect(screen.queryByRole("button", { name: "Handmade Jewelry. Open for testing" })).toBeNull();
    expect(screen.getByRole("button", { name: "Handmade Jewelry. Locked" })).toBeTruthy();
  });

  it("uses the greyscale v3 jewelry tile when Handmade Jewelry is locked", () => {
    render(
      <LaunchpadHome
        inProgress={[]}
        onOpenVenture={() => {}}
        openVentureIds={["dog-walking", "lawn-mowing"]}
      />,
    );
    const jewelry = screen.getByRole("button", { name: "Handmade Jewelry. Locked" });
    expect(jewelry.querySelector("img")?.getAttribute("src")).toBe(
      "/launchpad/shopfront/locked/handmade-jewelry-v3.png",
    );
  });
});

describe("Launchpad home In Progress tile", () => {
  it("shows the name and only the current level's name: no level badge, prefix or milestone count", () => {
    render(<LaunchpadHome inProgress={[L6]} onOpenVenture={() => {}} onOpenHandbook={() => {}} />);
    const tile = document.querySelector("[data-in-progress='dog-walking']") as HTMLElement;
    expect(tile.textContent).toContain("Dog walking");
    expect(tile.querySelector("[data-tile-level-name]")?.textContent).toBe("Growing");
    expect(tile.textContent).not.toMatch(/L6|Level|Phase|Step|of 14/);
  });

  it("the progress bar covers the whole business, with an accessible label that follows the given total", () => {
    const { unmount } = render(<LaunchpadHome inProgress={[{ ...L6, done: 5, total: 14 }]} onOpenVenture={() => {}} />);
    expect(screen.getByRole("progressbar", { name: "5 of 14 milestones done" })).toBeTruthy();
    unmount();
    render(<LaunchpadHome inProgress={[L6]} onOpenVenture={() => {}} />);
    const bar = screen.getByRole("progressbar", { name: "13 of 14 milestones done" });
    expect(bar.getAttribute("aria-valuenow")).toBe("13");
    expect(bar.getAttribute("aria-valuemax")).toBe("14");
    expect((bar.firstElementChild as HTMLElement).style.width).toBe("93%");
  });

  it("compact row: thumb + name, level name, then workbook and Continue side by side with the same shape", () => {
    const onOpenHandbook = vi.fn();
    const onOpenVenture = vi.fn();
    render(<LaunchpadHome inProgress={[L6]} onOpenVenture={onOpenVenture} onOpenHandbook={onOpenHandbook} />);
    const tile = document.querySelector("[data-in-progress='dog-walking']") as HTMLElement;
    expect(tile.className).toContain("bg-white");
    expect(tile.querySelector("[data-tile-thumb] svg")).toBeTruthy();
    expect(tile.textContent).not.toMatch(/NGA|XP/);
    const book = screen.getByRole("button", { name: "Open your workbook" });
    const go = screen.getByRole("button", { name: "Continue" });
    expect(book.textContent).toBe("");
    expect(book.querySelector("img")?.getAttribute("src")).toBe("/launchpad/workbook/workbook-icon-512.png");
    expect(book.className).toContain("size-14");
    expect(book.className).not.toContain("border-");
    expect(tile.contains(book)).toBe(true);
    expect(document.querySelector("[data-in-progress-workbook]")).toBeNull();
    for (const c of ["h-11", "rounded-xl", "border-2", "bg-nga-ink", "text-white"]) expect(go.className).toContain(c);
    expect(go.className).not.toContain("flex-1");
    expect(book.parentElement).toBe(go.parentElement);
    expect(book.parentElement?.className).toContain("gap-[14px]");
    expect(go.compareDocumentPosition(book) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const row = tile.querySelector("[data-tile-row]")!;
    expect(row.className).toContain("gap-x-2");
    expect(row.className).toContain("grid-cols-[auto_minmax(0,1fr)_auto]");
    expect(row.contains(tile.querySelector("[data-tile-level-name]"))).toBe(true);
    const level = tile.querySelector("[data-tile-level-name]")!;
    expect(level.className).toContain("whitespace-normal");
    expect(level.className).toContain("min-w-0");
    expect(level.className).not.toContain("truncate");
    expect(level.className).not.toContain("break-words");
    const identity = tile.querySelector("[data-tile-identity]")!;
    expect(identity.className).toContain("w-14");
    expect(identity.className).not.toContain("w-[72px]");
    const ventureName = tile.querySelector("[data-tile-venture-name]")!;
    expect(ventureName.textContent).toBe("Dog walking");
    expect(ventureName.className).toContain("whitespace-normal");
    expect(ventureName.className).not.toContain("truncate");
    expect(ventureName.className).not.toContain("line-clamp");
    expect(tile.className).toContain("max-sm:-mx-[calc(var(--lp-home-inset,0px)+1.25rem)]");
    expect(tile.className).toContain("max-sm:w-[calc(100%+(var(--lp-home-inset,0px)+1.25rem)*2)]");
    fireEvent.click(book);
    fireEvent.click(go);
    expect(onOpenHandbook).toHaveBeenCalledWith("dog-walking", 6);
    expect(onOpenVenture).toHaveBeenCalledWith("dog-walking");
  });

  it("no handbook yet: the workbook button stays tappable", () => {
    const onOpenHandbook = vi.fn();
    render(<LaunchpadHome inProgress={[{ ...L6, hasHandbook: false, level: 1 }]} onOpenVenture={() => {}} onOpenHandbook={onOpenHandbook} />);
    const book = screen.getByRole("button", { name: "Open your workbook" });
    expect(book.getAttribute("aria-disabled")).toBeNull();
    expect(book.className).not.toContain("opacity-40");
    fireEvent.click(book);
    expect(onOpenHandbook).toHaveBeenCalledWith("dog-walking", 1);
  });

  it("the flow counts silvers done across the whole business out of the content's total", async () => {
    const payload = launchpadTestVentureSeed("dog-walking");
    const silvers = payload.floors.flatMap((f) => f.silvers);
    // Every silver up to and including l1-s3 (The Brand, D26): Level 1 done, Level 2 next.
    const doneSilvers = silvers.slice(0, silvers.findIndex((s) => s.id === "l1-s3") + 1);
    expect(doneSilvers.length).toBeGreaterThan(0);
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: doneSilvers.flatMap((s) => s.bronzes.flatMap((b) => b.tasks.map((t) => t.id))),
      answers: {},
    });
    const ventures: Record<string, LaunchpadVentureView> = { "dog-walking": { ok: true, payload, versionId: "seed", contentHash: "seed", source: "seed" } };
    render(<VentureFlow initialVentureId={null} ventureTitles={{ "dog-walking": "Dog walking" }} ventures={ventures} reset={false} />);
    const bar = await screen.findByRole("progressbar", { name: `${doneSilvers.length} of ${silvers.length} milestones done` });
    expect(bar).toBeTruthy();
    const level2 = payload.floors[1]!.name;
    expect(document.querySelector("[data-tile-level-name]")?.textContent).toBe(level2);
  });

  it("after the Level 6 split is locked, home opens the workbook on Level 6, not locked Level 7", async () => {
    const payload = launchpadTestVentureSeed("dog-walking");
    const done = payload.floors.filter((floor) => floor.level < 7);
    saveVentureTestProgress("dog-walking", {
      completedTaskIds: done.flatMap((floor) => floor.silvers.flatMap((silver) => silver.bronzes.flatMap((bronze) => bronze.tasks.map((task) => task.id)))),
    });
    const ventures: Record<string, LaunchpadVentureView> = { "dog-walking": { ok: true, payload, versionId: "seed", contentHash: "seed", source: "seed" } };
    render(<VentureFlow initialVentureId={null} ventureTitles={{ "dog-walking": "Dog walking" }} ventures={ventures} reset={false} />);
    expect(await screen.findByText("Growing")).toBeTruthy();
    window.localStorage.setItem("lp-venture-test:workbook-intro-seen", "1");
    fireEvent.click(screen.getByRole("button", { name: "Open your workbook" }));
    expect(await screen.findByRole("heading", { name: "My budget split" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Level 6, Budgeting/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Level 7/ })).toBeNull();
    expect(document.querySelector("[data-handbook-scope]")?.getAttribute("data-handbook-scope")).toBe("6");
  });
});

describe("In Progress tile: open tasks (Come back to this later)", () => {
  const OPEN = [
    { taskId: "l1-s2-b1-t1", title: "Set your goals" },
    { taskId: "l2-s1-b2-t1", title: "Know who your customers are" },
  ];

  it("hides the counter at 0 and shows the payload line for 1 and 3", () => {
    const { unmount } = render(<LaunchpadHome inProgress={[{ ...L6, openTasks: [] }]} onOpenVenture={() => {}} />);
    const empty = document.querySelector("[data-in-progress='dog-walking']") as HTMLElement;
    expect(empty.querySelector("[data-open-tasks-toggle]")).toBeNull();
    expect(empty.querySelector("[data-open-tasks-list]")).toBeNull();
    expect(empty.children).toHaveLength(2);
    unmount();

    const one = [{ taskId: "l1-s2-b1-t1", title: "Set your goals" }];
    const { unmount: unmountOne } = render(<LaunchpadHome inProgress={[{ ...L6, openTasks: one }]} onOpenVenture={() => {}} />);
    const counter = screen.getByRole("button", { name: "1 saved for later" });
    const row = counter.parentElement as HTMLElement;
    expect(row.getAttribute("data-tile-row")).toBe("");
    expect(counter.className).toContain("col-span-3");
    expect(counter.className).toContain("whitespace-nowrap");
    expect(counter.className).toContain("min-[360px]:col-start-2");
    expect(counter.className).toContain("min-[360px]:col-span-1");
    expect(counter.className).toContain("min-[360px]:whitespace-normal");
    expect(counter.className).not.toContain("break-words");
    expect(document.querySelector("[data-tile-level-name]")?.parentElement?.contains(counter)).toBe(false);
    unmountOne();

    render(<LaunchpadHome inProgress={[{ ...L6, openTasks: [...one, ...OPEN] }]} onOpenVenture={() => {}} />);
    expect(screen.getByRole("button", { name: "3 saved for later" })).toBeTruthy();
    expect(document.querySelector("[data-tile-level-name]")?.className).not.toContain("break-words");
    expect(document.querySelector("[data-continue-button]")?.className).toContain("shrink-0");
  });

  it("shows the saved-for-later line under the level name, collapsed; tapping expands one row per task and flips the chevron", () => {
    const onOpenTask = vi.fn();
    render(<LaunchpadHome inProgress={[{ ...L6, openTasks: OPEN }]} onOpenVenture={() => {}} onOpenHandbook={() => {}} onOpenTask={onOpenTask} />);
    const toggle = screen.getByRole("button", { name: "2 saved for later" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.className).toContain("text-nga-cta-hover");
    const level = document.querySelector("[data-tile-level-name]") as HTMLElement;
    const row = document.querySelector("[data-tile-row]") as HTMLElement;
    expect(row.contains(level)).toBe(true);
    expect(row.contains(toggle)).toBe(true);
    expect(level.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector("[data-open-tasks-list]")).toBeNull();
    // No badge on the workbook (handbook) button.
    expect(document.querySelector("[data-handbook-button]")?.textContent).toBe("");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.querySelector("[data-chevron]")?.getAttribute("class")).toContain("rotate-180");
    const rows = document.querySelectorAll("[data-open-task]");
    expect([...rows].map((r) => r.textContent)).toEqual(["Set your goalsGo", "Know who your customers areGo"]);
    fireEvent.click(screen.getByRole("button", { name: "Go: Know who your customers are" }));
    expect(onOpenTask).toHaveBeenCalledWith("dog-walking", "l2-s1-b2-t1");

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector("[data-open-tasks-list]")).toBeNull();
  });
});

describe("In Progress tile: workbook button beside Continue (as in c1f534c; Jasper's review of 6f914e1)", () => {
  it("with open tasks the 2-line label block keeps Continue, then the 56px workbook, in the row", () => {
    render(
      <LaunchpadHome
        inProgress={[{ ...L6, openTasks: [{ taskId: "l1-s2-b1-t1", title: "Set your goals" }] }]}
        onOpenVenture={() => {}}
        onOpenHandbook={() => {}}
        onOpenTask={() => {}}
      />,
    );
    const actions = document.querySelector("[data-tile-actions]") as HTMLElement;
    const book = actions.querySelector("[data-handbook-button]") as HTMLElement;
    const go = actions.querySelector("[data-continue-button]") as HTMLElement;
    expect(book).toBeTruthy();
    expect(book.className).toContain("size-14");
    expect(book.className).not.toContain("border-");
    expect(book.querySelector("source")?.getAttribute("srcset")).toBe("/launchpad/workbook/workbook-icon-512.webp");
    expect(go.className).toContain("min-w-[84px]");
    expect([...actions.children]).toEqual([go, book]);
    expect(actions.className).toContain("gap-[14px]");
    const level = document.querySelector("[data-tile-level-name]") as HTMLElement;
    const toggle = document.querySelector("[data-open-tasks-toggle]") as HTMLElement;
    expect(toggle.textContent).toMatch(/^1 saved for later/);
    expect(level.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle.className).toContain("col-span-3");
  });
});
