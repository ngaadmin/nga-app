"use client";

import { useEffect } from "react";
import { ModalShell } from "@/components/ui/modal-shell";
import { copyMatrix } from "@/constants/copyMatrix";

type AcademyTestingCompleteModalProps = {
  isOpen: boolean;
  onClose: () => void;
};

const TITLE_ID = "academy-testing-complete-title";
const BODY_ID = "academy-testing-complete-body";

/**
 * Centered thank-you card after Module 1. Uses ModalShell so ClientPortal
 * and LAYER_CLASS.modal keep it in the middle of the viewport.
 */
export function AcademyTestingCompleteModal({
  isOpen,
  onClose,
}: AcademyTestingCompleteModalProps) {
  const copy = copyMatrix.dashboard.academy.testingComplete;

  useEffect(() => {
    if (!isOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      onClose();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      labelledBy={TITLE_ID}
      describedBy={BODY_ID}
      align="center"
      backdropClassName="bg-[#031F82]/50"
      panelClassName="relative max-w-md rounded-2xl border-0 bg-white p-5 shadow-md sm:p-6"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={copy.closeAriaLabel}
        className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full text-[#031F82]/70 transition-colors hover:bg-[#BDE9FB]/50 hover:text-[#031F82] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#031F82]"
      >
        <span aria-hidden className="font-heading text-2xl leading-none">
          ×
        </span>
      </button>
      <h2
        id={TITLE_ID}
        className="pr-10 font-heading text-xl font-extrabold leading-tight text-[#031F82] sm:text-2xl"
      >
        {copy.heading}
      </h2>
      <p
        id={BODY_ID}
        className="mt-3 font-sans text-sm leading-relaxed text-[#1E3A5F]"
      >
        {copy.body}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 flex h-[54px] w-full items-center justify-center rounded-full border-0 bg-[#FFA503] px-4 text-center font-heading text-[18px] font-extrabold text-[#031F82] shadow-[0_5px_0_#C88202] transition-opacity duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#031F82] active:translate-y-[3px] active:shadow-[0_2px_0_#C88202]"
      >
        {copy.cta}
      </button>
    </ModalShell>
  );
}
