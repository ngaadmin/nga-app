import { describe, expect, it } from "vitest";
import { kitSeedPayload } from "@/lib/launchpad/kits/kit-seed";
import { launchpadTestVentureSeed } from "@/lib/launchpad/content/seed/launchpad-test-venture-seed";
import { gettingReadyWorkbookSheets } from "@/lib/launchpad/content/getting-ready/workbook-sheets";

const jewelry = kitSeedPayload("handmade-jewelry")!;
const dog = launchpadTestVentureSeed("dog-walking");
const lawn = kitSeedPayload("lawn-mowing")!;

describe("Product L3, L5, L7 test-preview updates (TEST COPY)", () => {
  it("Level 3: Handmade Jewelry updates b2, excludes b3 on screen & workbook, rewords b4; services untouched", () => {
    const hjL3S1 = jewelry.floors.find((f) => f.level === 3)!.silvers.find((s) => s.id === "l3-s1")!;
    expect(hjL3S1.bronzes.map((b) => b.id)).toEqual(["l3-s1-b1", "l3-s1-b2", "l3-s1-b4"]);
    const b2 = hjL3S1.bronzes.find((b) => b.id === "l3-s1-b2")!;
    expect(b2.title).toBe("Agree the order");
    const b2Screen = b2.tasks[0]!.screens[0]!;
    expect(b2Screen.type).toBe("getting-ready");
    if (b2Screen.type === "getting-ready") {
      expect(b2Screen.title).toBe("Agree the order");
      const costSec = b2Screen.agreeSections?.find((s) => s.id === "cost_payment");
      expect(costSec?.bullets).toEqual([
        "The price for each item",
        "Any bundle deal when a buyer picks more than one item",
        "When payment happens for a custom order (with a parent's help if needed)",
      ]);
      expect(JSON.stringify(b2Screen.agreeSections)).not.toContain("Restock for one piece");
      expect(JSON.stringify(b2Screen.agreeSections)).not.toContain("Prepaid party pack");
    }

    const b4 = hjL3S1.bronzes.find((b) => b.id === "l3-s1-b4")!;
    expect(b4.title).toBe("Finishing up a sale");
    const b4Screen = b4.tasks[0]!.screens[0]!;
    if (b4Screen.type === "getting-ready") {
      expect(b4Screen.title).toBe("Finishing up a sale");
      expect(b4Screen.question).toBe("How will you wrap up a sale?");
      expect(b4Screen.payment?.options.map((o) => o.label)).toEqual(["Cash on the day", "Bank transfer", "An app"]);
      expect(b4Screen.feedback?.options.map((o) => o.label)).toEqual(["In person", "Text", "Email", "A short note"]);
    }

    const wb = gettingReadyWorkbookSheets({}, "Earrings", false, undefined, hjL3S1);
    const readyB = wb.find((s) => s.id === "ready-b")!;
    expect(JSON.stringify(readyB)).not.toContain("How I'll deliver the job");
    expect(JSON.stringify(readyB)).toContain("How I'll wrap up a sale");

    // Services untouched
    const dogL3S1 = dog.floors.find((f) => f.level === 3)!.silvers.find((s) => s.id === "l3-s1")!;
    expect(dogL3S1.bronzes.map((b) => b.id)).toEqual(["l3-s1-b1", "l3-s1-b2", "l3-s1-b3", "l3-s1-b4"]);
    expect(dogL3S1.bronzes.find((b) => b.id === "l3-s1-b2")!.title).toBe("Agree the job");
    expect(dogL3S1.bronzes.find((b) => b.id === "l3-s1-b4")!.title).toBe("Finishing up a job");
    const dogWb = gettingReadyWorkbookSheets({}, "Dog walking", false, undefined, dogL3S1);
    expect(JSON.stringify(dogWb.find((s) => s.id === "ready-b"))).toContain("How I'll deliver the job");
  });

  it("Level 5: Handmade Jewelry has Make the sale, 5 build-first screens, order-first swaps without deliverFrom; services untouched", () => {
    const hjL5 = jewelry.floors.find((f) => f.level === 5)!;
    const s2 = hjL5.silvers.find((s) => s.id === "l5-s2")!;
    expect(s2.title).toBe("Make the sale");
    expect(s2.bronzes.map((b) => b.id)).toEqual(["l5-s2-b0", "l5-s2-b1", "l5-s2-b2"]);
    expect(s2.bronzes[0]!.tasks[0]!.screens.map((sc) => sc.id)).toEqual([
      "l5-s2-b0-t1-s1",
      "l5-s2-b0-t1-s2",
      "l5-s2-b0-t1-s3",
      "l5-s2-b0-t1-s4",
      "l5-s2-b0-t1-s5",
    ]);
    const b1Screen = s2.bronzes[1]!.tasks[0]!.screens[0]!;
    if (b1Screen.type === "delivery") {
      expect(b1Screen.deliverFrom).toBeUndefined();
      expect(b1Screen.title).toBe("Get the order ready");
      expect(b1Screen.ready?.hideLeave).toBe(true);
      expect(b1Screen.ready?.aboutBefore).toBe("I will remind the customer about ");
    }
    const b2Screen = s2.bronzes[2]!.tasks[0]!.screens[0]!;
    if (b2Screen.type === "delivery") {
      expect(b2Screen.deliverFrom).toBeUndefined();
      expect(b2Screen.title).toBe("Hand over and wrap up the sale");
      expect(b2Screen.wrap?.hideProof).toBe(true);
    }
    const s3Screen = hjL5.silvers.find((s) => s.id === "l5-s3")!.bronzes[0]!.tasks[0]!.screens[0]!;
    if (s3Screen.type === "delivery") {
      expect(s3Screen.deliverFrom).toBeUndefined();
      expect(s3Screen.title).toBe("Record your sales and see what's left");
      expect(s3Screen.record?.addJob).toBe("+ Record another sale");
    }

    // Services untouched
    const dogL5S2 = dog.floors.find((f) => f.level === 5)!.silvers.find((s) => s.id === "l5-s2")!;
    expect(dogL5S2.title).toBe("Do the job");
    expect(dogL5S2.bronzes.map((b) => b.id)).toEqual(["l5-s2-b1", "l5-s2-b2"]);
  });

  it("Level 7: Handmade Jewelry applies Entry 36 product swaps; services untouched", () => {
    const hjL7 = JSON.stringify(jewelry.floors.find((f) => f.level === 7));
    expect(hjL7).toContain("Making and selling");
    expect(hjL7).not.toContain("Doing the job");
    expect(hjL7).toContain("makes your next sale go even better");
    expect(hjL7).toContain("Choose the order you want to tackle each focus.");
    expect(hjL7).toContain("Work on each focus over the next three months.");
    expect(hjL7).toContain("Each goal you set has its own timeline.");
    expect(hjL7).toContain("Build product bundles");
    expect(hjL7).toContain("Add a new product");
    expect(hjL7).toContain("Prepaid holiday gift packs");
    expect(hjL7).toContain("new customers buy through a referral");

    const lawnL7 = JSON.stringify(lawn.floors.find((f) => f.level === 7));
    expect(lawnL7).toContain("Doing the job");
    expect(lawnL7).toContain("Build service bundles");
  });
});
