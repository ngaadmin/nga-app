"use client";

import { useState } from "react";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { FREDOKA_CLASS } from "@/components/launchpad/venture/identity/identity-fonts";
import type { LaunchpadAnswers, OfferAnswer, ProductVisionAnswer } from "@/lib/launchpad/content/answers";
import { offerOf, productVisionOf } from "@/lib/launchpad/content/answers";
import { chosenServices } from "@/lib/launchpad/content/know-your-cost/logic";
import { joinList } from "@/lib/launchpad/content/level-up/model";
import type {
  LaunchpadFloor,
  LaunchpadProductSellUpgradeScreen,
  LaunchpadProductVisionScreen,
} from "@/lib/launchpad/content/types";
import {
  BronzeFirstLead,
  LESSON_HINT,
  LessonContinue,
  LessonSurface,
  ScreenPrompt,
} from "@/components/launchpad/venture/screens/screen-ui";

function toggle(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

const BOXES_PER_PAGE = 2;

export function ProductVisionFlow({
  screen,
  floors: floorsProp,
  answers: answersProp,
  setAnswer: setAnswerProp,
  onExit = () => {},
  onFinish = () => {},
}: {
  screen: LaunchpadProductVisionScreen;
  floors?: readonly LaunchpadFloor[];
  answers?: LaunchpadAnswers;
  setAnswer?: (key: string, answer: ProductVisionAnswer) => void;
  onExit?: () => void;
  onFinish?: (answer: ProductVisionAnswer) => void;
}) {
  const ctx = useLaunchpadAnswers();
  const s = useSurfaceCopy();
  const floors = floorsProp ?? ctx?.floors ?? [];
  const answers = answersProp ?? ctx?.answers ?? {};
  const persist = setAnswerProp ?? ((key, answer) => ctx?.setAnswer(key, answer));
  const services = chosenServices(floors, answers, screen.servicesFrom);
  const saved = productVisionOf(answers, screen.answerKey);

  const [descriptions, setDescriptions] = useState<Record<string, string>>(() => ({ ...(saved?.descriptions ?? {}) }));
  const [page, setPage] = useState(0);

  const totalPages = Math.max(1, Math.ceil(services.length / BOXES_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const slice = services.slice(safePage * BOXES_PER_PAGE, (safePage + 1) * BOXES_PER_PAGE);
  const isLastPage = safePage >= totalPages - 1;

  const listLabel = joinList(
    services.map((item) => item.label),
    s.list.and,
  );
  const contextText = screen.context.split("{l1_offer_list}").join(listLabel);

  const write = (next: Record<string, string>) => {
    setDescriptions(next);
    persist(screen.answerKey, { kind: "product-vision", version: 1, descriptions: next });
  };

  const pageReady = slice.length > 0 && slice.every((item) => (descriptions[item.id] ?? "").trim().length > 0);
  const allReady = services.length > 0 && services.every((item) => (descriptions[item.id] ?? "").trim().length > 0);
  const ctaLabel = isLastPage ? screen.ctaLabel : screen.nextLabel;

  return (
    <LessonSurface
      title={screen.heading}
      air="plain"
      onBack={() => (safePage > 0 ? setPage(safePage - 1) : onExit())}
      footer={
        <button
          type="button"
          disabled={isLastPage ? !allReady : !pageReady}
          onClick={() => {
            if (!isLastPage) {
              if (pageReady) setPage(safePage + 1);
              return;
            }
            if (!allReady) return;
            const trimmed: Record<string, string> = {};
            for (const item of services) trimmed[item.id] = (descriptions[item.id] ?? "").trim();
            const answer: ProductVisionAnswer = { kind: "product-vision", version: 1, descriptions: trimmed };
            persist(screen.answerKey, answer);
            onFinish(answer);
          }}
          className="mx-auto flex h-11 min-w-[140px] items-center justify-center rounded-full bg-[#19347D] px-6 font-heading text-[16px] font-semibold leading-none text-white disabled:cursor-not-allowed disabled:opacity-[0.35]"
        >
          {ctaLabel}
        </button>
      }
    >
      <div data-task-screen="product-vision" data-vision-page={safePage + 1} data-vision-total={totalPages}>
        <BronzeFirstLead flush tight question={screen.prompt} context={contextText} guidance={screen.guidance} />
        {totalPages > 1 && (
          <p className={"mt-1 " + LESSON_HINT} data-vision-indicator="">
            {screen.pageIndicator.replace("{current}", String(safePage + 1)).replace("{total}", String(totalPages))}
          </p>
        )}
        <div className="mt-2 flex flex-col gap-3">
          {slice.map((item) => {
            const placeholder =
              screen.placeholders[item.id] ?? screen.placeholders[item.label] ?? screen.fallbackPlaceholder;
            return (
              <label key={item.id} className="block">
                <span className={"block " + FREDOKA_CLASS + " text-[18px] font-semibold leading-[24px] text-[#19347D]"}>
                  {item.label}
                </span>
                <textarea
                  rows={2}
                  maxLength={220}
                  value={descriptions[item.id] ?? ""}
                  onChange={(event) => write({ ...descriptions, [item.id]: event.target.value })}
                  placeholder={placeholder}
                  className="mt-1 w-full resize-none rounded-xl bg-white px-3 py-2 font-sans text-[18px] leading-[25px] text-[#19347D] shadow-[inset_0_0_0_1.5px_#D9DEE8] outline-none placeholder:text-[#6B7280] focus:shadow-[inset_0_0_0_2px_#0CC1E0]"
                />
              </label>
            );
          })}
        </div>
        {services.length === 0 && <p className={"mt-4 " + LESSON_HINT}>{s.offer.pickService}</p>}
      </div>
    </LessonSurface>
  );
}

export function ProductSellUpgradeFlow({
  screen,
  floors: floorsProp,
  answers: answersProp,
  setAnswer: setAnswerProp,
  onExit = () => {},
  onFinish = () => {},
}: {
  screen: LaunchpadProductSellUpgradeScreen;
  floors?: readonly LaunchpadFloor[];
  answers?: LaunchpadAnswers;
  setAnswer?: (key: string, answer: OfferAnswer) => void;
  onExit?: () => void;
  onFinish?: (answer: OfferAnswer) => void;
}) {
  const ctx = useLaunchpadAnswers();
  const floors = floorsProp ?? ctx?.floors ?? [];
  const answers = answersProp ?? ctx?.answers ?? {};
  const persist = setAnswerProp ?? ((key, answer) => ctx?.setAnswer(key, answer));
  const services = chosenServices(floors, answers, screen.servicesFrom);
  const saved = offerOf(answers, screen.answerKey);

  const [formats, setFormats] = useState<string[]>(() => [...(saved?.productFormats ?? [])]);
  const [formatExtra, setFormatExtra] = useState<string>(() => saved?.productFormatsExtra ?? "");
  const [upgrades, setUpgrades] = useState<string[]>(() => [...(saved?.productUpgrades ?? [])]);
  const [upgradeExtra, setUpgradeExtra] = useState<string>(() => saved?.productUpgradesExtra ?? "");
  const [openExtra, setOpenExtra] = useState<"format" | "upgrade" | null>(null);

  const buildAnswer = (
    nextFormats: readonly string[],
    nextFormatExtra: string,
    nextUpgrades: readonly string[],
    nextUpgradeExtra: string,
  ): OfferAnswer => {
    const trimmedFormat = nextFormatExtra.trim();
    const trimmedUpgrade = nextUpgradeExtra.trim();
    return {
      kind: "offer",
      version: 1,
      offerings: services.map((service) => ({
        serviceId: service.id,
        packages: [...nextFormats],
        ...(trimmedFormat ? { packagesExtra: trimmedFormat } : {}),
        addons: [...nextUpgrades],
        ...(trimmedUpgrade ? { addonsExtra: trimmedUpgrade } : {}),
      })),
      availability: [],
      productFormats: [...nextFormats],
      ...(trimmedFormat ? { productFormatsExtra: trimmedFormat } : {}),
      productUpgrades: [...nextUpgrades],
      ...(trimmedUpgrade ? { productUpgradesExtra: trimmedUpgrade } : {}),
    };
  };

  const commit = (
    nextFormats: readonly string[],
    nextFormatExtra: string,
    nextUpgrades: readonly string[],
    nextUpgradeExtra: string,
  ) => {
    persist(screen.answerKey, buildAnswer(nextFormats, nextFormatExtra, nextUpgrades, nextUpgradeExtra));
  };

  const ready = formats.length > 0 || formatExtra.trim().length > 0;

  return (
    <LessonSurface
      title={screen.heading}
      air="plain"
      onBack={onExit}
      footer={
        <LessonContinue
          disabled={!ready}
          onClick={() => {
            if (!ready) return;
            const answer = buildAnswer(formats, formatExtra, upgrades, upgradeExtra);
            persist(screen.answerKey, answer);
            onFinish(answer);
          }}
        >
          {screen.ctaLabel}
        </LessonContinue>
      }
    >
      <div data-task-screen="product-sell-upgrade">
        <BronzeFirstLead flush tight question={screen.prompt} guidance={screen.guidance} />

        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 [&_p]:mt-0">
          <ScreenPrompt tone="section" flush>
            {screen.formatsHeading}
          </ScreenPrompt>
          <p className={LESSON_HINT}>{screen.formatsHint}</p>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5" data-sell-formats="">
          {screen.formats.map((item) => {
            const selected = formats.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const next = toggle(formats, item.id);
                  setFormats(next);
                  commit(next, formatExtra, upgrades, upgradeExtra);
                }}
                className={"inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-left font-sans text-[18px] font-medium leading-[23px] text-[#19347D] " + (selected ? "border-[#0CC1E0] bg-[#F0FAFC]" : "border-[#D9DEE8] bg-white")}
              >
                {selected && <span aria-hidden="true">✓</span>}
                {item.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="mt-1.5 text-[16px] font-semibold leading-[22px] text-[#0CC1E0]"
          onClick={() => setOpenExtra(openExtra === "format" ? null : "format")}
        >
          {screen.addFormatLabel}
        </button>
        {openExtra === "format" && (
          <input
            aria-label={screen.addFormatLabel}
            maxLength={50}
            value={formatExtra}
            placeholder={screen.addFormatPlaceholder}
            onChange={(event) => {
              const val = event.target.value;
              setFormatExtra(val);
              commit(formats, val, upgrades, upgradeExtra);
            }}
            className="mt-1.5 h-11 w-full rounded-xl px-3 font-sans text-[18px] text-[#19347D] shadow-[inset_0_0_0_1.5px_#0CC1E0] outline-none"
          />
        )}

        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 [&_p]:mt-0">
          <ScreenPrompt tone="section" flush>
            {screen.upgradesHeading}
          </ScreenPrompt>
          <p className={LESSON_HINT}>{screen.upgradesHint}</p>
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5" data-sell-upgrades="">
          {screen.upgrades.map((item) => {
            const selected = upgrades.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  const next = toggle(upgrades, item.id);
                  setUpgrades(next);
                  commit(formats, formatExtra, next, upgradeExtra);
                }}
                className={"inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-left font-sans text-[18px] font-medium leading-[23px] text-[#19347D] " + (selected ? "border-[#F5B942] bg-[#FFFBF0]" : "border-[#D9DEE8] bg-white")}
              >
                {selected && <span aria-hidden="true">✓</span>}
                {item.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="mt-1.5 text-[16px] font-semibold leading-[22px] text-[#0CC1E0]"
          onClick={() => setOpenExtra(openExtra === "upgrade" ? null : "upgrade")}
        >
          {screen.addUpgradeLabel}
        </button>
        {openExtra === "upgrade" && (
          <input
            aria-label={screen.addUpgradeLabel}
            maxLength={50}
            value={upgradeExtra}
            placeholder={screen.addUpgradePlaceholder}
            onChange={(event) => {
              const val = event.target.value;
              setUpgradeExtra(val);
              commit(formats, formatExtra, upgrades, val);
            }}
            className="mt-1.5 h-11 w-full rounded-xl px-3 font-sans text-[18px] text-[#19347D] shadow-[inset_0_0_0_1.5px_#0CC1E0] outline-none"
          />
        )}
      </div>
    </LessonSurface>
  );
}
