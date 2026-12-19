"use client";

import { activeServiceIds } from "@/lib/launchpad/content/venture-labels";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import { competitorOf, costsOf, customerOf, jobsOf, offerOf, priceOf, fundingOf, productVisionOf } from "@/lib/launchpad/content/answers";
import { JOBS_COVER_ANSWER_KEY, SET_PRICE_ANSWER_KEY } from "@/lib/launchpad/content/pricing/screens";
import { COMPETITOR_ANSWER_KEY, CUSTOMER_ANSWER_KEY, OFFER_ANSWER_KEY } from "@/lib/launchpad/content/planning/screens";
import { chipLabel, joinMid, joinPhrase, lowerFirst, playedBackTimes, WHEN_OPTIONS } from "@/lib/launchpad/content/planning/catalog";
import { joinList } from "@/lib/launchpad/content/level-up/model";
import type { LaunchpadFloor, LaunchpadProductSellUpgradeScreen, LaunchpadProductVisionScreen, LaunchpadSilver } from "@/lib/launchpad/content/types";
import { weeklyKeep } from "@/lib/launchpad/content/pricing/calc";
import { FUNDING_ANSWER_KEY } from "@/lib/launchpad/content/planning/funding";
import { formatWorkbookMoney } from "@/lib/dashboard/currency/format-money";
import { formatStartupMoney, workbookView, chosenServices, offerOptions } from "@/lib/launchpad/content/know-your-cost/logic";
import { readCurrencyPreference } from "@/lib/dashboard/currency/currency-storage";
import { useLaunchpadAnswers } from "@/components/launchpad/venture/identity/answers-context";
import { ChosenValue } from "@/components/launchpad/venture/handbook/chosen-value";
import { AccentLabel, WORKBOOK_ANSWER, WORKBOOK_BODY, WORKBOOK_HINT, WORKBOOK_PRICE_ROW, WORKBOOK_SUB } from "@/components/launchpad/venture/handbook/paper-art";
import { BlankSlot, useTemplateBlanks } from "@/components/launchpad/venture/handbook/template-blanks";
import { LargeScribble } from "@/components/launchpad/venture/handbook/scribble-mark";

function WeekBar({ label, width }: { label: string; width: number }) {
  return (
    <div className="mt-2">
      <div className={`flex items-center justify-between ${WORKBOOK_HINT}`}>
        <span>{label}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#E7E1D6]" aria-hidden="true">
        <div className="h-full bg-[#3FB7DA]" style={{ width: `${Math.max(8, Math.min(100, width))}%` }} />
      </div>
    </div>
  );
}

function availabilitySentence(floors: readonly LaunchpadFloor[], when: string): string {
  for (const floor of floors) {
    for (const silver of floor.silvers) {
      for (const bronze of silver.bronzes) {
        for (const task of bronze.tasks) {
          for (const screen of task.screens) {
            if (screen.type === "offer-loop" && screen.copy.whenSummary.includes("{when}")) {
              return screen.copy.whenSummary.split("{when}").join(when);
            }
          }
        }
      }
    }
  }
  return when;
}

function nameFor(id: string, labels: readonly { id: string; label: string }[]): string {
  return labels.find((row) => row.id === id)?.label ?? id;
}

/** The stored pick is the short phrase. The on-screen words, including "others", come from the payload. */
function comparedPhrase(value: string | undefined, price: { lower: string; same: string; higher: string }): string {
  if (value === "lower than") return price.lower;
  if (value === "higher than") return price.higher;
  return price.same;
}

/** My price, written on the page. The coin stack sits below the figures. */
export function PriceSheet() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const price = priceOf(ctx?.answers, SET_PRICE_ANSWER_KEY);
  const offer = offerOf(ctx?.answers, OFFER_ANSWER_KEY);
  const competitor = competitorOf(ctx?.answers, COMPETITOR_ANSWER_KEY);
  const labels = chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer");
  const currency = readCurrencyPreference();
  const templates = useTemplateBlanks();
  if (!price) {
    if (!templates) return null;
    return (
      <div data-price-sheet="">
        <AccentLabel as="h2">{s.price.myPrice}</AccentLabel>
        <p className={`mt-2 ${WORKBOOK_HINT}`}>{s.price.eachService}</p>
        <p className={`mt-2 ${WORKBOOK_BODY}`}>Price <BlankSlot /> {s.price.forOne} <BlankSlot /></p>
      </div>
    );
  }
  return (
    <div data-price-sheet="">
      <AccentLabel as="h2">{s.price.myPrice}</AccentLabel>
      <p className={`mt-2 ${WORKBOOK_HINT}`}>{s.price.eachService}</p>
      {price.prices.map((row) => {
        const pkg = offer?.offerings.find((item) => item.serviceId === row.serviceId)?.packages[0];
        const compared = row.serviceId === activeServiceIds()[0] || row.serviceId === competitor?.jobComparedId;
        return (
        <div key={row.serviceId} className="mt-2 border-t border-dashed border-[#E4D3B4] pt-2">
          <div className={WORKBOOK_PRICE_ROW}>
            <h3 className={WORKBOOK_ANSWER}>{nameFor(row.serviceId, labels)}</h3>
            <span className="text-left"><ChosenValue>{formatWorkbookMoney(row.price, currency)}</ChosenValue></span>
          </div>
          <p className={`mt-1 ${WORKBOOK_BODY}`}>{s.price.forOne} <ChosenValue>{pkg ? chipLabel(pkg) : "job"}</ChosenValue></p>
          <p className={WORKBOOK_BODY}>
            {compared && competitor ? (
              <>
                {s.price.othersCharge} <ChosenValue>{formatWorkbookMoney(competitor.priceLow, currency)}</ChosenValue> to <ChosenValue>{formatWorkbookMoney(competitor.priceHigh, currency)}</ChosenValue>{s.price.mineIsShort} <ChosenValue>{comparedPhrase(row.comparedToOthers, s.price)}</ChosenValue>.
              </>
            ) : (
              s.price.notCheckedPeriod
            )}
          </p>
          <p className={`mt-2 ${WORKBOOK_BODY}`}>Price <ChosenValue>{formatWorkbookMoney(row.price, currency)}</ChosenValue></p>
          <p className={WORKBOOK_BODY}>{s.price.jobCostPerJob} <ChosenValue>{formatWorkbookMoney(row.costPerJob, currency)}</ChosenValue></p>
          <p className={WORKBOOK_BODY}>{s.jobs.iKeep} <ChosenValue>{formatWorkbookMoney(row.keptPerJob, currency)}</ChosenValue></p>
          <p className={WORKBOOK_HINT}>
            {formatWorkbookMoney(row.price, currency)} − {formatWorkbookMoney(row.costPerJob, currency)} = {formatWorkbookMoney(row.keptPerJob, currency)}
          </p>
        </div>
        );
      })}
      <p className={`mt-3 ${WORKBOOK_HINT}`}>{s.price.jobCostFrom}</p>
      <LargeScribble name="coins" />
    </div>
  );
}

export function JobsSheet() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const jobs = jobsOf(ctx?.answers, JOBS_COVER_ANSWER_KEY);
  const labels = chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer");
  const currency = readCurrencyPreference();
  const templates = useTemplateBlanks();
  if (!jobs) {
    if (!templates) return null;
    return (
      <div data-jobs-sheet="">
        <AccentLabel as="h2">{s.jobs.coverMine}</AccentLabel>
        <p className={`mt-3 ${WORKBOOK_BODY}`}><BlankSlot /> {s.jobs.jobsAWeekKeep} <BlankSlot /></p>
        <p className={`mt-3 ${WORKBOOK_BODY}`}>{s.jobs.weeklyKeep} <BlankSlot /></p>
        <p className={WORKBOOK_BODY}>{s.jobs.startupToCover} <BlankSlot /></p>
        <p className={`mt-1 ${WORKBOOK_BODY}`}>About <BlankSlot /> {s.jobs.weeksToCover}</p>
      </div>
    );
  }
  return (
    <div data-jobs-sheet="">
      <AccentLabel as="h2">{s.jobs.coverMine}</AccentLabel>
      {jobs.mode === "multi" && jobs.typicalWeek ? (
        <ul className="mt-3">
          {jobs.typicalWeek.map((row) => (
            <li key={row.serviceId} className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-dashed border-[#E4D3B4] py-2 ${WORKBOOK_BODY}`}>
              <span className="whitespace-nowrap"><ChosenValue>{row.jobsPerWeek}</ChosenValue> {nameFor(row.serviceId, labels)}</span>
              <span className="shrink-0 whitespace-nowrap">{s.jobs.iKeep} <ChosenValue>{formatWorkbookMoney(row.subtotal, currency)}</ChosenValue></span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`mt-3 ${WORKBOOK_BODY}`}>
          <ChosenValue>{jobs.jobsPerWeek}</ChosenValue> {s.jobs.jobsAWeekKeep} <ChosenValue>{formatWorkbookMoney(jobs.keptPerJob ?? 0, currency)}</ChosenValue>
        </p>
      )}
      <p className={`mt-3 ${WORKBOOK_BODY}`}>{s.jobs.weeklyKeep} <ChosenValue>{formatWorkbookMoney(jobs.weeklyKeep ?? 0, currency)}</ChosenValue></p>
      <p className={WORKBOOK_BODY}>{s.jobs.startupToCover} <ChosenValue>{formatStartupMoney(jobs.startupTotal, currency)}</ChosenValue></p>
      <p className={`mt-1 ${WORKBOOK_BODY}`}>About <ChosenValue>{jobs.weeksNeeded}</ChosenValue> {s.jobs.weeksToCover}</p>
      <p className={`mt-1 ${WORKBOOK_HINT}`}>
        {formatStartupMoney(jobs.startupTotal, currency)} ÷ {formatWorkbookMoney(jobs.weeklyKeep ?? 0, currency)} {s.jobs.aWeek}
        {jobs.weeklyKeep ? ` = ${(jobs.startupTotal / jobs.weeklyKeep).toFixed(2)}${s.jobs.roundUp} ${jobs.weeksNeeded}` : ""}.
      </p>
      <WeekBar label={s.jobs.week1} width={100} />
      {jobs.weeksNeeded > 1 && <WeekBar label={s.jobs.week2} width={Math.round(((jobs.startupTotal / (jobs.weeklyKeep || 1)) - 1) * 100)} />}
      <LargeScribble name="growth" />
    </div>
  );
}

/** Funding wrap. Source and payback only. No lender. */
export function FundingSheet() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const funding = fundingOf(ctx?.answers, FUNDING_ANSWER_KEY);
  const templates = useTemplateBlanks();
  if (!funding) {
    if (!templates) return <p className={WORKBOOK_HINT}>{s.chrome.notAnswered}</p>;
    return (
      <div data-funding-wrap="">
        <AccentLabel as="h2">Planning</AccentLabel>
        <AccentLabel>{s.sheets.howIllCover}</AccentLabel>
        <p className={`mt-2 ${WORKBOOK_BODY}`}>
          {s.sheets.illCover} <BlankSlot /> {s.sheets.fromOwnCash}
        </p>
      </div>
    );
  }
  const currency = funding.currency === "USD" ? "USD" : funding.currency;
  const total = formatStartupMoney(funding.startupTotal, currency as "USD");
  const pay = funding.fundingPeriodPayment !== undefined ? formatWorkbookMoney(funding.fundingPeriodPayment, currency as "USD") : "";
  const weekly = funding.fundingWeeklyAmount !== undefined ? formatWorkbookMoney(funding.fundingWeeklyAmount, currency as "USD") : "";
  return (
    <div data-funding-wrap="">
      <AccentLabel as="h2">Planning</AccentLabel>
      <AccentLabel>{s.sheets.howIllCover}</AccentLabel>
      {funding.fundingSource === "own_cash" ? (
        <p className={`mt-2 ${WORKBOOK_BODY}`}>
          {s.sheets.illCover} <ChosenValue>{total}</ChosenValue> {s.sheets.fromOwnCash}
        </p>
      ) : funding.fundingSource === "combination" ? (
        <p className={`mt-2 ${WORKBOOK_BODY}`}>
          {s.sheets.combinationBefore} <ChosenValue>{total}</ChosenValue>
          {s.sheets.combinationWith}
          <ChosenValue>{formatStartupMoney(funding.ownAmount ?? 0, currency as "USD")}</ChosenValue>
          {s.sheets.combinationOwn}
          <ChosenValue>{formatStartupMoney(funding.borrowedAmount ?? 0, currency as "USD")}</ChosenValue>
          {s.sheets.combinationBorrowed}
        </p>
      ) : (
        <ul className={`mt-2 list-disc pl-5 ${WORKBOOK_BODY}`}>
          <li>{s.sheets.illBorrow} <ChosenValue>{total}</ChosenValue></li>
          <li>
            {funding.fundingRepayMode === "fixed_over_time" ? (
              <>
                {s.sheets.illPayFixed} <ChosenValue>{pay}</ChosenValue> each {funding.fundingRepayUnit === "months" ? "month" : "week"} for <ChosenValue>{funding.fundingRepayCount}</ChosenValue> {funding.fundingRepayUnit}.
              </>
            ) : (
              <>
                {s.sheets.illPay} <ChosenValue>{weekly}</ChosenValue> {s.sheets.aWeekAbout} <ChosenValue>{funding.fundingWeeksToRepay}</ChosenValue> weeks.
              </>
            )}
          </li>
        </ul>
      )}
      {funding.fundingSource === "borrow" && (
        <p className={`mt-2 ${WORKBOOK_HINT}`}>{s.sheets.interestNote}</p>
      )}
      <LargeScribble name="wallet" />
    </div>
  );
}

/** Pricing workbook page. The competitor lesson form stays separate. */
export function PricingSummarySheet() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const competitor = competitorOf(ctx?.answers, COMPETITOR_ANSWER_KEY);
  const addons = joinMid([...(competitor?.addons.map((id) => chipLabel(id)) ?? []), competitor?.addonsExtra ?? ""], s.list.comma, s.list.and);
  const idea = joinMid([competitor ? chipLabel(competitor.doDifferently) : "", competitor?.doDifferentlyExtra ?? ""], s.list.comma, s.list.and);
  const comparedName = competitor?.jobComparedId ? nameFor(competitor.jobComparedId, chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer")) : "";
  const comparedExtra = competitor?.jobComparedExtra?.trim() ?? "";
  return (
    <div data-pricing-summary="">
      <AccentLabel as="h2">Pricing</AccentLabel>
      <p className={`mt-3 ${WORKBOOK_BODY}`} data-often-include="">
        {addons ? (
          <>
            {s.competitor.oftenInclude} <ChosenValue>{addons}</ChosenValue>.
          </>
        ) : (
          s.competitor.notCheckedIncludes
        )}
      </p>
      <p className={`mt-2 ${WORKBOOK_BODY}`} data-could-differently="">{idea ? <>{s.competitor.couldDifferently} <ChosenValue>{idea}</ChosenValue>.</> : ""}</p>
      {(comparedName || comparedExtra) && (
        <p className={`mt-1 ${WORKBOOK_BODY}`} data-job-compared="">
          {s.competitor.jobCompared}: {comparedName ? <span>{comparedName}</span> : null}
          {comparedName && comparedExtra ? ` ${s.list.and} ` : null}
          {comparedExtra ? <ChosenValue>{lowerFirst(comparedExtra)}</ChosenValue> : null}
        </p>
      )}
      <LargeScribble name="coins" />
    </div>
  );
}

export function SellingCustomersPage({ silver }: { silver?: LaunchpadSilver } = {}) {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const templates = useTemplateBlanks();
  const offer = offerOf(ctx?.answers, OFFER_ANSWER_KEY);
  const customer = customerOf(ctx?.answers, CUSTOMER_ANSWER_KEY);
  const labels = chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer");
  const silverScreens = silver?.bronzes.flatMap((b) => b.tasks.flatMap((t) => t.screens)) ?? [];
  const visionScreen = silverScreens.find((sc): sc is LaunchpadProductVisionScreen => sc.type === "product-vision");
  const sellScreen = silverScreens.find((sc): sc is LaunchpadProductSellUpgradeScreen => sc.type === "product-sell-upgrade");

  if (visionScreen || sellScreen) {
    const vision = visionScreen ? productVisionOf(ctx?.answers, visionScreen.answerKey) : null;
    const formatsList = offer?.productFormats
      ? joinPhrase([...offer.productFormats.map(chipLabel), offer.productFormatsExtra ?? ""], s.list.comma, s.list.and)
      : "";
    const upgradesList = offer?.productUpgrades
      ? joinPhrase([...offer.productUpgrades.map(chipLabel), offer.productUpgradesExtra ?? ""], s.list.comma, s.list.and)
      : "";
    return (
      <div data-product-ideas-workbook="">
        <AccentLabel>{visionScreen?.workbookTitle ?? s.sheets.selling}</AccentLabel>
        {labels.map((item) => {
          const text = vision?.descriptions[item.id]?.trim();
          return (
            <div key={item.id} className="mt-2.5" data-product-idea-row={item.id}>
              <h3 className={WORKBOOK_ANSWER}>{item.label}</h3>
              <p className={"mt-0.5 " + WORKBOOK_BODY}>
                {text ? <ChosenValue>{text}</ChosenValue> : templates ? <BlankSlot /> : s.chrome.notAnswered}
              </p>
            </div>
          );
        })}
        {sellScreen && (
          <div className="mt-4" data-product-sell-summary="">
            <AccentLabel>{sellScreen.workbookHeading}</AccentLabel>
            <p className={"mt-1.5 " + WORKBOOK_BODY}>
              {sellScreen.formatsHeading}: {formatsList ? <ChosenValue>{formatsList}</ChosenValue> : templates ? <BlankSlot /> : s.chrome.notAnswered}
            </p>
            {upgradesList ? (
              <p className={"mt-1 " + WORKBOOK_BODY}>
                {sellScreen.upgradesHeading}: <ChosenValue>{upgradesList}</ChosenValue>
              </p>
            ) : null}
          </div>
        )}
        {customer && (
          <div className="mt-4" data-product-customer-summary="">
            <AccentLabel>{s.sheets.whoWants}</AccentLabel>
            <p className={"mt-1.5 " + WORKBOOK_BODY}>
              {s.sheets.iAsked} <ChosenValue>{customer.numberAsked}</ChosenValue> {s.sheets.peopleInterested}{" "}
              <ChosenValue>
                {joinMid(
                  [...customer.interests.map((id) => nameFor(id, labels) || chipLabel(id)), customer.interestExtra ?? ""],
                  s.list.comma,
                  s.list.and,
                )}
              </ChosenValue>
              .
            </p>
          </div>
        )}
        <LargeScribble name="trail" />
      </div>
    );
  }

  return (
    <div>
      <AccentLabel>{s.sheets.selling}</AccentLabel>
      {offer?.offerings.map((row) => {
        const packages = joinPhrase([...row.packages.map(chipLabel), row.packagesExtra ?? ""], s.list.comma, s.list.and);
        const extras = joinMid([...row.addons.map(chipLabel), row.addonsExtra ?? ""], s.list.comma, s.list.and);
        return (
          <p key={row.serviceId} className={`mt-1 ${WORKBOOK_BODY}`}>
            {nameFor(row.serviceId, labels)}: {packages ? <ChosenValue>{packages}</ChosenValue> : null}
            {extras ? (
              <>
                {" "}
                with <ChosenValue>{extras}</ChosenValue>
              </>
            ) : null}
            .
          </p>
        );
      })}
      <AccentLabel>{s.sheets.whenWho}</AccentLabel>
      <p className={`mt-1 ${WORKBOOK_BODY}`}>
        {offer && playedBackTimes(offer.availability, offer.availabilityExtra, s.list.comma, s.list.and) ? (
          <ChosenValue>{availabilitySentence(ctx?.floors ?? [], playedBackTimes(offer.availability, offer.availabilityExtra, s.list.comma, s.list.and))}</ChosenValue>
        ) : templates ? (
          <BlankSlot />
        ) : (
          s.chrome.notAnswered
        )}
      </p>
      {customer && (
        <p className={`mt-1 ${WORKBOOK_BODY}`}>
          {s.sheets.iAsked} <ChosenValue>{customer.numberAsked}</ChosenValue> {s.sheets.peopleInterested} <ChosenValue>{joinMid([...customer.interests.filter((id) => !WHEN_OPTIONS.some((time) => time.id === id)).map(chipLabel), customer.interestExtra ?? ""], s.list.comma, s.list.and)}</ChosenValue>.
          {playedBackTimes(customer.times ?? [], customer.timesExtra, s.list.comma, s.list.and, true) ? <> {s.sheets.wantedWalks} <ChosenValue>{playedBackTimes(customer.times ?? [], customer.timesExtra, s.list.comma, s.list.and, true)}</ChosenValue>.</> : null}
        </p>
      )}
      <LargeScribble name="trail" />
    </div>
  );
}

function PlanCosts() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const costs = costsOf(ctx?.answers, "l2-costs");
  const view = costs ? workbookView(costs) : null;
  const currency = readCurrencyPreference();
  if (!view) return null;
  return (
    <div>
      <AccentLabel>{s.workbook.myCosts}</AccentLabel>
      {[...view.marketing, ...view.starterGear].map((line) => (
        <div key={line.id} className={`${WORKBOOK_PRICE_ROW} border-b border-dashed border-[#E4D3B4] py-1 ${WORKBOOK_BODY}`} data-cost-row="">
          <span className="min-w-0">{line.label}</span>
          <span className="text-left tabular-nums"><ChosenValue>{formatStartupMoney(line.amount, currency)}</ChosenValue></span>
        </div>
      ))}
      <div className={`${WORKBOOK_PRICE_ROW} mt-2 ${WORKBOOK_BODY}`}>
        <span>{s.costs.startupTotal}</span>
        <span className="text-left tabular-nums"><ChosenValue>{formatStartupMoney(view.startupTotal, currency)}</ChosenValue></span>
      </div>
      <p className={`mt-2 ${WORKBOOK_BODY}`}>
        {s.costs.ongoingCostLine} {view.ongoing.map((row, index) => (
          <span key={row.serviceId}>
            {index > 0 ? ", " : ""}
            {row.label} <ChosenValue>{formatWorkbookMoney(row.perJob, currency)}</ChosenValue>
          </span>
        ))}
        .
      </p>
    </div>
  );
}

export function PricingPlaybackPage() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const competitor = competitorOf(ctx?.answers, COMPETITOR_ANSWER_KEY);
  const price = priceOf(ctx?.answers, SET_PRICE_ANSWER_KEY);
  const currency = readCurrencyPreference();
  const labels = chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer");
  const addons = joinMid([...(competitor?.addons.map((id) => chipLabel(id)) ?? []), competitor?.addonsExtra ?? ""], s.list.comma, s.list.and);
  const differently = joinMid([competitor ? chipLabel(competitor.doDifferently) : "", competitor?.doDifferentlyExtra ?? ""], s.list.comma, s.list.and);
  return (
    <div>
      <AccentLabel>{s.price.whatOthersCharge}</AccentLabel>
      <p className={`mt-1 ${WORKBOOK_BODY}`}>
        {competitor
          ? (
            <>
              {competitor.servicePrices?.length ? (
                <>
                  {s.competitor.iChecked} <ChosenValue>{competitor.walkersChecked}</ChosenValue> {s.competitor.checkedWalkers}{" "}
                  {competitor.servicePrices.flatMap((row) => row.offers.map((id) => (
                    <span key={`${row.serviceId}-${id}`}>
                      {s.competitor.offerLead} <ChosenValue>{chipLabel(id)}</ChosenValue> {s.competitor.atAverage} <ChosenValue>{formatWorkbookMoney(row.averages[id] ?? 0, currency)}</ChosenValue>.{" "}
                    </span>
                  )))}
                </>
              ) : (
                <>
                  <ChosenValue>{competitor.walkersChecked}</ChosenValue> {s.price.otherWalkers}{" "}
                  <ChosenValue>{formatWorkbookMoney(competitor.priceLow, currency)}</ChosenValue> to <ChosenValue>{formatWorkbookMoney(competitor.priceHigh, currency)}</ChosenValue>
                </>
              )}
              {addons ? <>{competitor.servicePrices?.length ? s.competitor.oftenInclude : s.price.theyIncludePeriod} <ChosenValue>{addons}</ChosenValue>.</> : null}
            </>
          )
          : s.price.notCheckedShort}
      </p>
      {competitor && (
        <p className={`mt-1 ${WORKBOOK_BODY}`} data-doodle-anchor="differently">
          {s.competitor.couldDifferently} <ChosenValue>{differently}</ChosenValue>.
        </p>
      )}
      <AccentLabel>{s.price.myPrice}</AccentLabel>
      {price?.prices.map((row) => (
        <div key={row.serviceId} className="mt-2">
          <p className={WORKBOOK_BODY}>
            {nameFor(row.serviceId, labels)}
            {s.price.namePriceSep}
            <ChosenValue>{formatWorkbookMoney(row.price, currency)}</ChosenValue>
          </p>
          <p className={WORKBOOK_BODY}>{s.jobs.iKeep} <ChosenValue>{formatWorkbookMoney(row.keptPerJob, currency)}</ChosenValue></p>
          <p className={WORKBOOK_HINT} data-doodle-anchor={row === price?.prices[0] ? "price-calc" : undefined}>
            {formatWorkbookMoney(row.price, currency)} − {formatWorkbookMoney(row.costPerJob, currency)} = {formatWorkbookMoney(row.keptPerJob, currency)}
          </p>
          {row.comparedToOthers ? <p className={WORKBOOK_BODY} data-price-compared="">{s.price.mineIsStart} <ChosenValue>{comparedPhrase(row.comparedToOthers, s.price)}</ChosenValue>.</p> : null}
        </div>
      ))}
    </div>
  );
}

export function TypicalWeekPage() {
  const s = useSurfaceCopy();
  const ctx = useLaunchpadAnswers();
  const jobs = jobsOf(ctx?.answers, JOBS_COVER_ANSWER_KEY);
  const labels = chosenServices(ctx?.floors ?? [], ctx?.answers, "l1-offer");
  const currency = readCurrencyPreference();
  const templates = useTemplateBlanks();
  if (!jobs) return templates ? <p className={`mt-2 ${WORKBOOK_BODY}`}>{s.jobs.aTypicalWeek} <BlankSlot /></p> : null;
  // Old saved answers can still name an item the kit no longer offers (for
  // example custom-made-pieces). Leave those rows off rather than print the id.
  const offered = new Set(offerOptions(ctx?.floors ?? [], "l1-offer").map((o) => o.id));
  const rows = (jobs.mode === "multi"
    ? (jobs.typicalWeek ?? [])
    : jobs.jobsPerWeek
      ? [{ serviceId: labels[0]?.id ?? "", jobsPerWeek: jobs.jobsPerWeek, keptPerJob: jobs.keptPerJob ?? 0 }]
      : []).filter((row) => offered.size === 0 || !row.serviceId || offered.has(row.serviceId));
  // Optional payload hook: when the payload names item forms, the sentence
  // lists items by their own singular or plural name and adds no job word.
  const itemForms = (s.jobs as { itemForms?: Readonly<Record<string, { one: string; many: string }>> }).itemForms;
  const mix = joinList(
    rows.map((row) => {
      const count = row.jobsPerWeek;
      const form = itemForms?.[row.serviceId];
      if (itemForms) return `${count} ${form ? (count === 1 ? form.one : form.many) : nameFor(row.serviceId, labels).toLowerCase()}`;
      const word = count === 1 ? s.jobs.jobWord : s.jobs.jobsWord;
      return `${count} ${nameFor(row.serviceId, labels)} ${word}`.trim();
    }),
    s.list.and,
  );
  const keep = weeklyKeep(rows);
  const math = rows.map((row) => `${row.jobsPerWeek} × ${formatWorkbookMoney(row.keptPerJob, currency)}`).join(" + ");
  return (
    <div>
      <AccentLabel>{s.jobs.coverMine}</AccentLabel>
      <h3 className={`mt-2 ${WORKBOOK_SUB}`}>{s.jobs.typicalWeek}</h3>
      <p className={`mt-1 max-w-[248px] ${WORKBOOK_BODY}`}>{s.jobs.inATypicalWeek}<ChosenValue>{mix}</ChosenValue>.</p>
      <p className={WORKBOOK_BODY}>{s.jobs.iKeep} <ChosenValue>{formatWorkbookMoney(keep, currency)}</ChosenValue> {s.jobs.aWeekPeriod}</p>
      {math && (
        <p className={WORKBOOK_HINT}>
          {math} = {formatWorkbookMoney(keep, currency)} {s.jobs.aWeekPeriod}
        </p>
      )}
      <p className={`max-w-[248px] ${WORKBOOK_BODY}`}>{s.jobs.weeksToCoverLead}<ChosenValue>{jobs.weeksNeeded}</ChosenValue>{s.jobs.weeksToCoverMid}<ChosenValue>{formatStartupMoney(jobs.startupTotal, currency)}</ChosenValue>{s.jobs.weeksToCoverEnd}</p>
      <div className="mt-4 flex justify-end">
        <LargeScribble name="jar" />
      </div>
    </div>
  );
}
