// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AcademyTestingCompleteModal } from "@/components/academy/academy-testing-complete-modal";
import { copyMatrix } from "@/constants/copyMatrix";

beforeEach(() => {
  const root = document.createElement("div");
  root.id = "modal-root";
  document.body.appendChild(root);
});

afterEach(() => {
  cleanup();
  document.body.innerHTML = "";
});

describe("AcademyTestingCompleteModal", () => {
  it("renders the thank-you card instead of a Module 2 intro", () => {
    render(<AcademyTestingCompleteModal isOpen onClose={vi.fn()} />);

    const dialog = screen.getByRole("dialog");
    const copy = copyMatrix.dashboard.academy.testingComplete;

    expect(dialog.textContent).toContain(copy.heading);
    expect(dialog.textContent).toContain(copy.body);
    expect(dialog.textContent).toContain(copy.cta);
    expect(dialog.textContent).not.toMatch(/beta/i);
    expect(dialog.textContent).not.toMatch(/Module 2/i);
    expect(dialog.textContent).not.toMatch(/Start making money/i);
    expect(dialog.className).toContain("items-center");
    expect(dialog.className).toContain("justify-center");
  });

  it("dismisses from Keep exploring, the close button, Escape, and the backdrop", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <AcademyTestingCompleteModal isOpen onClose={onClose} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Keep exploring" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<AcademyTestingCompleteModal isOpen onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).toHaveBeenCalledTimes(4);
  });
});
