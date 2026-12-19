// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LessonCashProvider, useEntryCash, useLessonCash } from "@/components/academy/lesson/lesson-cash";
import { MultipleChoiceScreen } from "@/components/academy/lesson/screens/multiple-choice-screen";
import type { CashUpdate } from "@/lib/academy/lessons/payload/cash-placeholder";

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

function CashProbe() {
  const { cash } = useLessonCash();
  return <output data-testid="cash">{cash === null ? "unset" : String(cash)}</output>;
}

function EntryHarness({ updates }: { updates: (CashUpdate | undefined)[] }) {
  const [index, setIndex] = useState(0);
  const [tick, setTick] = useState(0);
  useEntryCash(updates[index], index);
  return (
    <>
      <button type="button" onClick={() => setIndex((value) => value + 1)}>
        next
      </button>
      <button type="button" onClick={() => setTick(tick + 1)}>
        rerender
      </button>
      <CashProbe />
    </>
  );
}

describe("lesson cash on entry and continue", () => {
  it("applies an ENTRY update once when the screen opens", () => {
    render(
      <LessonCashProvider>
        <EntryHarness updates={[undefined, { op: "set", amount: 9 }, { op: "adjust", delta: -5 }]} />
      </LessonCashProvider>,
    );
    expect(screen.getByTestId("cash").textContent).toBe("unset");
    fireEvent.click(screen.getByText("next"));
    expect(screen.getByTestId("cash").textContent).toBe("9");
    fireEvent.click(screen.getByText("rerender"));
    expect(screen.getByTestId("cash").textContent).toBe("9");
    fireEvent.click(screen.getByText("next"));
    expect(screen.getByTestId("cash").textContent).toBe("4");
  });

  it("applies a continue update before going to the GO screen", () => {
    const setScreenIndex = vi.fn();
    const flow = { setScreenIndex, handleNext: vi.fn() } as never;
    render(
      <LessonCashProvider>
        <EntryHarness updates={[{ op: "set", amount: 9 }]} />
        <MultipleChoiceScreen
          screen={{
            type: "binary-choice",
            id: "screen-5-redirect",
            prompt: "He goes back and gets it.",
            options: [],
            wrongError: "",
            continueToLabel: "5-buy",
            continueToIndex: 13,
            continueCashUpdate: { op: "adjust", delta: -5 },
          }}
          screenIndex={12}
          flow={flow}
          rewards={{} as never}
        />
      </LessonCashProvider>,
    );
    expect(screen.getByTestId("cash").textContent).toBe("9");
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByTestId("cash").textContent).toBe("4");
    expect(setScreenIndex).toHaveBeenCalledWith(13);
  });
});
