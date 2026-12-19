// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BudgetSplit } from "@/components/launchpad/venture/handbook/budget-split";
import { LaunchpadAnswersProvider } from "@/components/launchpad/venture/identity/answers-context";
import type { LaunchpadAnswers } from "@/lib/launchpad/content/answers";
import { markBudgetMoneyMadeEdited, writeBudgetMoneyMade, writeBudgetSplit } from "@/lib/launchpad/content/budgeting/split";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const level5Answers = {
  "l5-product-sales-log": {
    kind: "product-sales-log",
    version: 1,
    rows: [{ product: "Earrings", qty: 4, totalPaid: 68, paymentMethod: "mixed", cashPaid: 60, digitalPaid: 8 }],
    totalPaid: 68,
  },
  "l5-product-cash-check": {
    kind: "product-cash-check",
    version: 1,
    startingChange: 10,
    cashInJar: 110,
    cashEarned: 100,
    notesTotal: 100,
    digitalPayments: 8,
    match: "match",
  },
} as unknown as LaunchpadAnswers;

function renderWithAnswers(answers: LaunchpadAnswers) {
  return render(
    <LaunchpadAnswersProvider value={{ answers } as never}>
      <BudgetSplit />
    </LaunchpadAnswersProvider>,
  );
}

const amount = (id: string) => document.querySelector("[data-budget-amount='" + id + "']")?.textContent;

describe("My budget split", () => {
  it("has no Money I earned box", () => {
    writeBudgetMoneyMade("200");
    render(<BudgetSplit percents={[40, 35, 15, 5, 5]} />);
    expect(screen.queryByRole("textbox", { name: "Money I earned" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit money I earned" })).toBeNull();
    expect(document.querySelector("#budget-earned")).toBeNull();
    expect(screen.queryByText("Money I earned")).toBeNull();
    expect(document.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $200");
    expect(amount("save")).toBe("$80");
    expect(amount("pay")).toBe("$70");
    expect(amount("grow")).toBe("$30");
    expect(amount("giving")).toBe("$10");
    expect(amount("emergencies")).toBe("$10");
  });

  it("keeps the jar dollars on Money made", () => {
    writeBudgetMoneyMade("80");
    render(<BudgetSplit percents={[5, 15, 40, 40]} />);
    expect(screen.getByText("$4")).toBeTruthy();
    expect(screen.getByText("$12")).toBeTruthy();
    expect(screen.getAllByText("$32")).toHaveLength(2);
    expect(window.localStorage.getItem("lp-venture-test:budget-money-made")).toBe("80");
  });

  it("leaves the bronze percents on the jars", () => {
    writeBudgetSplit([50, 20, 20, 5, 5]);
    writeBudgetMoneyMade("200");
    render(<BudgetSplit />);
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getAllByText("20%")).toHaveLength(2);
    expect(screen.getAllByText("5%")).toHaveLength(2);
    expect(screen.getByText("$100")).toBeTruthy();
    expect(screen.getAllByText("$40")).toHaveLength(2);
    expect(screen.getAllByText("$10")).toHaveLength(2);
  });

  it("shows the five preset jars with Save, Spend and Give labels", () => {
    writeBudgetMoneyMade("180");
    render(<BudgetSplit />);
    const text = document.body.textContent ?? "";
    for (const label of ["Save", "Spend", "Grow your business", "Give", "Emergencies"]) expect(text).toContain(label);
    expect(text).not.toContain("Pay yourself");
    expect(amount("save")).toBe("$81");
    expect(amount("pay")).toBe("$54");
    expect(amount("grow")).toBe("$27");
  });

  it("rounds $200 at 0/15/40/40 to $0, $30, $80 and $80", () => {
    writeBudgetMoneyMade("200");
    render(<BudgetSplit percents={[0, 0, 15, 40, 40]} />);
    expect(amount("save")).toBe("$0");
    expect(amount("grow")).toBe("$30");
    expect(amount("giving")).toBe("$80");
    expect(amount("emergencies")).toBe("$80");
  });

  it("shows the title, intro and record-only note from the workbook copy", () => {
    writeBudgetMoneyMade("180");
    render(<BudgetSplit />);
    expect(screen.getByRole("heading", { name: "My budget split" })).toBeTruthy();
    expect(document.querySelector("[data-budget-intro]")?.textContent).toBe("How I chose to split every dollar I earned across my five jars.");
    expect(document.querySelector("[data-budget-record-only]")?.textContent).toBe("This is a plan only. No real money is moved in the app.");
    expect(document.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $180");
    expect(screen.getByText("45%")).toBeTruthy();
    expect(screen.getByText("30%")).toBeTruthy();
    expect(screen.getByText("15%")).toBeTruthy();
    expect(screen.getAllByText("5%")).toHaveLength(2);
  });

  it("shows the empty fallback and no jar dollars when no Money made is known", () => {
    render(<BudgetSplit />);
    expect(document.querySelector("[data-money-made-empty]")?.textContent).toBe("Add how much you made to see your dollar amounts for each jar.");
    expect(document.querySelector("[data-money-made-playback]")).toBeNull();
    for (const id of ["save", "pay", "grow", "giving", "emergencies"]) expect(amount(id)).toBe("");
  });

  it("ignores the old untouched 100 default like Set your own split does", () => {
    writeBudgetMoneyMade("100");
    render(<BudgetSplit />);
    expect(document.querySelector("[data-money-made-empty]")).toBeTruthy();
  });

  it("pre-fills Money I made from the Level 5 total money collected", () => {
    renderWithAnswers(level5Answers);
    expect(document.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $108");
    const sum = ["save", "pay", "grow", "giving", "emergencies"].reduce((acc, id) => acc + Number((amount(id) ?? "").replace(/\D/g, "")), 0);
    expect(sum).toBe(108);
    expect(amount("save")).toBe("$49");
  });

  it("keeps a Money made the learner saved on Set your own split over the Level 5 total", () => {
    writeBudgetMoneyMade("150");
    markBudgetMoneyMadeEdited();
    renderWithAnswers(level5Answers);
    expect(document.querySelector("[data-money-made-playback]")?.textContent).toBe("Money I made: $150");
  });
});
