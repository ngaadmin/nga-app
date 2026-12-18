/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductSellUpgradeFlow, ProductVisionFlow } from "@/components/launchpad/venture/screens/product-offer-flows";
import { CustomerCheckFlow } from "@/components/launchpad/venture/screens/module2-flows";
import { productL2Tasks } from "@/lib/launchpad/kits/product-l2-screens";
import { selectionAnswer } from "@/lib/launchpad/content/answers";
import { bronzeEntryTaskIndex, EMPTY_VENTURE_TEST_PROGRESS } from "@/lib/launchpad/venture-test/venture-test-progress";
import type { LaunchpadCustomerScreen, LaunchpadFloor, LaunchpadProductSellUpgradeScreen, LaunchpadProductVisionScreen } from "@/lib/launchpad/content/types";

afterEach(cleanup);

const FLOORS: LaunchpadFloor[] = [
  {
    level: 1,
    name: "Vision and Goals",
    floorType: "corridor",
    gold: { id: "l1-g", title: "L1" },
    silvers: [
      {
        id: "l1-s1",
        title: "Offer",
        placeholder: false,
        bronzes: [
          {
            id: "l1-s1-b1",
            title: "Pick",
            placeholder: false,
            tasks: [
              {
                id: "l1-s1-b1-t1",
                title: "Pick",
                placeholder: false,
                screens: [
                  {
                    id: "l1-s1-b1-t1-s2",
                    type: "choice-capture",
                    mode: "multi",
                    answerKey: "l1-offer",
                    prompt: "Pick",
                    options: [
                      { id: "earrings", label: "Earrings" },
                      { id: "necklace-with-pendant", label: "Necklace with pendant" },
                      { id: "rings", label: "Rings" },
                      { id: "keychains-bag-charms", label: "Keychains and bag charms" },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];

const [taskA, taskB] = productL2Tasks({
  placeholders: {
    earrings: "For example: tiny daisy studs and two-tone rainbow drops",
    "necklace-with-pendant": "For example: marbled circle pendants on a black cord",
    rings: "For example: chunky pastel swirl rings and mini flower bands",
    "keychains-bag-charms": "For example: mini donut bag charms and bright initial keychains",
  },
  formats: [
    { id: "single-item", label: "Single item" },
    { id: "set-of-three", label: "Set of three" },
    { id: "matching-jewelry-set", label: "Matching jewelry set" },
    { id: "custom-order", label: "Custom order" },
  ],
  upgrades: [
    { id: "specialized-clay", label: "Specialized clay (such as glow-in-the-dark or glitter)" },
    { id: "glossy-finish", label: "Glossy finish" },
    { id: "custom-color-mix", label: "Custom color mix" },
    { id: "hand-painted-details", label: "Hand-painted details" },
    { id: "personalized-initial-charm", label: "Personalized initial charm" },
  ],
});

const screenA = taskA.screens[0] as LaunchpadProductVisionScreen;
const screenB = taskB.screens[0] as LaunchpadProductSellUpgradeScreen;

describe("Product Level 2 two-screen swap", () => {
  it("Screen A paginates 4 categories into 2 views of 2 boxes and saves verbatim text", () => {
    const onFinish = vi.fn();
    render(
      <ProductVisionFlow
        screen={screenA}
        floors={FLOORS}
        answers={{ "l1-offer": selectionAnswer(["earrings", "necklace-with-pendant", "rings", "keychains-bag-charms"]) }}
        setAnswer={() => {}}
        onFinish={onFinish}
      />,
    );
    expect(screen.getByText("Picture your products")).toBeTruthy();
    expect(screen.getByText(/Part 1 of 2/)).toBeTruthy();
    expect(screen.getAllByRole("textbox")).toHaveLength(2);

    const [box1, box2] = screen.getAllByRole("textbox");
    fireEvent.change(box1!, { target: { value: "Tiny pastel flower studs" } });
    fireEvent.change(box2!, { target: { value: "Ocean swirl pendants" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText(/Part 2 of 2/)).toBeTruthy();
    const [box3, box4] = screen.getAllByRole("textbox");
    fireEvent.change(box3!, { target: { value: "Chunky rainbow rings" } });
    fireEvent.change(box4!, { target: { value: "Mini donut charms" } });
    fireEvent.click(screen.getByRole("button", { name: "Save to my workbook" }));

    expect(onFinish).toHaveBeenCalledWith({
      kind: "product-vision",
      version: 1,
      descriptions: {
        earrings: "Tiny pastel flower studs",
        "necklace-with-pendant": "Ocean swirl pendants",
        rings: "Chunky rainbow rings",
        "keychains-bag-charms": "Mini donut charms",
      },
    });
  });

  it("Screen A and Screen B are 100% content-led (changing payload changes rendered text)", () => {
    const customA: LaunchpadProductVisionScreen = { ...screenA, heading: "Sketch your craft line", ctaLabel: "Store ideas" };
    render(
      <ProductVisionFlow
        screen={customA}
        floors={FLOORS}
        answers={{ "l1-offer": selectionAnswer(["earrings"]) }}
        setAnswer={() => {}}
      />,
    );
    expect(screen.getByText("Sketch your craft line")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Store ideas" })).toBeTruthy();
    cleanup();

    const customB: LaunchpadProductSellUpgradeScreen = {
      ...screenB,
      heading: "Custom sell heading",
      formats: [{ id: "single-item", label: "One-off piece" }],
    };
    const onFinish = vi.fn();
    render(
      <ProductSellUpgradeFlow
        screen={customB}
        floors={FLOORS}
        answers={{ "l1-offer": selectionAnswer(["earrings"]) }}
        setAnswer={() => {}}
        onFinish={onFinish}
      />,
    );
    expect(screen.getByText("Custom sell heading")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "One-off piece" }));
    fireEvent.click(screen.getByRole("button", { name: "Glossy finish" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onFinish).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "offer",
        availability: [],
        productFormats: ["single-item"],
        productUpgrades: ["glossy-finish"],
      }),
    );
  });

  it("CustomerCheckFlow with hideTimes completes without showing availability times", () => {
    const onFinish = vi.fn();
    const custScreen: LaunchpadCustomerScreen = {
      id: "l2-s1-b2-t1-customers",
      type: "customer-check",
      answerKey: "l2-customers",
      offerFrom: "l2-offer",
      servicesFrom: "l1-offer",
      times: [],
      productPhrase: "my handmade jewelry business",
      title: "Know who your customers are",
      sectionHeading: "From what you offer",
      sentence: "I asked {number} people about {product}. The answer to my idea was {yesNo}. The items that got the biggest reaction:",
      yesLabel: "Yes",
      noLabel: "No",
      timesTitle: "When did your customers want orders?",
      timesHint: "",
      addTime: "Add another",
      hideTimes: true,
      copy: {
        intro: "Ask three people who wear or buy handmade jewelry. Pick the items that got the biggest reaction, and add your own if needed.",
        addInterest: "Add another",
      },
    };
    render(
      <CustomerCheckFlow
        screen={custScreen}
        floors={FLOORS}
        answers={{ "l1-offer": selectionAnswer(["earrings", "rings"]) }}
        setAnswer={() => {}}
        onFinish={onFinish}
      />,
    );
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Earrings" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ numberAsked: 3, interests: ["earrings"], times: [] }));
    expect(screen.queryByText("When did your customers want orders?")).toBeNull();
  });
  it("returning user with old l2-s1-b1-t1 completed still lands on Screen A first, never skips to Screen B", () => {
    const bronze = { id: "l2-s1-b1", title: "Decide what to sell", placeholder: false as const, tasks: [taskA, taskB] };
    const returningProgress = {
      ...EMPTY_VENTURE_TEST_PROGRESS,
      completedTaskIds: ["l2-s1-b1-t1", "l2-s1-b2-t1"],
    };
    expect(taskA.id).toBe("l2-s1-b1-product-vision");
    expect(taskB.id).toBe("l2-s1-b1-sell-and-upgrade");
    expect(bronzeEntryTaskIndex(returningProgress, bronze)).toBe(0);
    const afterA = { ...returningProgress, completedTaskIds: [...returningProgress.completedTaskIds, taskA.id] };
    expect(bronzeEntryTaskIndex(afterA, bronze)).toBe(1);
  });
});
