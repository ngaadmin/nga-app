"use client";

import { useId, useRef, useState } from "react";
import { useSurfaceCopy } from "@/components/launchpad/venture/surface-copy";
import {
  LAUNCHPAD_HOME_COPY,
  categoryPillOpacity,
  flatLaunchpadTiles,
  openLaunchpadIdeas,
  type LaunchpadTile,
} from "@/lib/launchpad/venture-test/launchpad-home-data";
import { LiveShopFrontArt, LockBadgeArt } from "@/components/launchpad/venture-test/launchpad-home-art";
import { WorkbookMark } from "@/components/launchpad/venture/workbook-mark";
import { WORKBOOK_FLOOR_LABEL } from "@/lib/launchpad/venture-test/handbook";
import { COME_BACK_LATER_COPY, savedForLaterLabel } from "@/lib/launchpad/venture-test/come-back-later";

export type InProgressVenture = {
  ventureId: string;
  name: string;
  level: number;
  /** The current level's name, e.g. "Budgeting". */
  floorName: string;
  /** Silvers done across the whole business. */
  done: number;
  /** Every silver in the business's content. */
  total: number;
  /** At least one completed silver: the card shows the handbook button. */
  hasHandbook: boolean;
  /** Tasks left open ("Come back to this later") across the business, in order. Absent or empty: none. */
  openTasks?: readonly OpenTaskLink[];
  /** The rooftop celebration was reached. Shown under My Businesses, not In Progress. */
  complete?: boolean;
};

/** One open task on the home tile: its name, and the id the Go link deep-links to. */
export type OpenTaskLink = { taskId: string; title: string };

const TILES = flatLaunchpadTiles();
const OPEN_IDEAS = openLaunchpadIdeas();

/** 56px shop-front icon. Live tiles use the color web size; locked tiles use the grey master. */
function ShopFrontIcon({ icon, locked }: { icon: string; locked: boolean }) {
  const src = locked ? `/launchpad/shopfront/locked/${icon}.png` : `/launchpad/shopfront/web/${icon}-256.png`;
  return <img src={src} alt="" width={56} height={56} draggable={false} className="pointer-events-none size-14" />;
}

function IdeaTile({
  tile,
  pill,
  pillOpacity,
  onOpen,
  onLocked,
  openVentureIds,
  openAriaLabel,
}: {
  tile: Extract<LaunchpadTile, { kind: "idea" }>;
  pill: string | null;
  pillOpacity: number;
  onOpen: (ventureId: string) => void;
  onLocked: (name: string) => void;
  /** TEST COPY: when given, only these ventures open (the ones this page loaded). */
  openVentureIds?: readonly string[];
  /** Distinct accessible name when the same tile also appears in the carousel. */
  openAriaLabel?: string;
}) {
  const live = tile.ventureId !== null && (!openVentureIds || openVentureIds.includes(tile.ventureId));
  return (
    <button
      type="button"
      aria-disabled={!live}
      aria-label={live ? (openAriaLabel ?? `${tile.name}. Open`) : `${tile.name}. Locked`}
      onClick={() => (live ? onOpen(tile.ventureId!) : onLocked(tile.name))}
      className={`relative block w-[100px] flex-none text-left ${live ? "" : "cursor-default"}`}
    >
      {pill && (
        <span
          className="absolute left-0 top-[-24px] z-raised whitespace-nowrap rounded-full bg-nga-ink px-[9px] py-[3px] font-heading text-[10.5px] font-bold leading-[1.5] text-white transition-opacity duration-150"
          style={{ opacity: pillOpacity }}
          aria-hidden={pillOpacity === 0}
        >
          {pill}
        </span>
      )}
      <span className="relative block h-[84px] w-[100px] overflow-hidden rounded-2xl">
        <LiveShopFrontArt awning={tile.awning} />
        <span className="absolute left-[22px] top-[22px] block size-14">
          <ShopFrontIcon icon={tile.icon} locked={!live} />
        </span>
      </span>
      {tile.featured && (
        <span className="absolute left-1/2 top-[66px] -translate-x-1/2 whitespace-nowrap rounded-full bg-nga-ink px-2 py-[3px] font-heading text-[10px] font-bold leading-[1.5] text-white">
          {LAUNCHPAD_HOME_COPY.featured}
        </span>
      )}
      {tile.isNew && (
        <span className="absolute left-1/2 top-[66px] -translate-x-1/2 whitespace-nowrap rounded-full bg-[#FFA503] px-2 py-[3px] font-heading text-[10px] font-bold leading-[1.5] text-white">
          {LAUNCHPAD_HOME_COPY.newTag}
        </span>
      )}
      {!live && (
        <span className="absolute right-[7px] top-[7px] flex size-5 items-center justify-center rounded-full bg-white">
          <LockBadgeArt />
        </span>
      )}
      <span
        className="-mx-1 mt-[7px] line-clamp-2 block w-[108px] px-px text-center font-heading text-[11px] font-bold leading-[1.25] tracking-[-0.1px]"
        style={{ color: live ? "#031f82" : "rgba(3,31,130,.45)" }}
      >
        {tile.name}
      </span>
    </button>
  );
}

function MoreTile({ pill, pillOpacity }: { pill: string | null; pillOpacity: number }) {
  return (
    <div className="relative w-[100px] flex-none">
      {pill && (
        <span className="absolute left-0 top-[-24px] rounded-full bg-nga-ink px-[9px] py-[3px] font-heading text-[10.5px] font-bold text-white" style={{ opacity: pillOpacity }}>
          {pill}
        </span>
      )}
      <div className="box-border flex h-[84px] w-[100px] items-center justify-center rounded-2xl border-2 border-dashed border-nga-panel bg-white px-2.5 text-center font-heading text-xs font-semibold leading-[1.3] text-[#8a9bb0]">
        {LAUNCHPAD_HOME_COPY.moreIdeas}
      </div>
    </div>
  );
}

/** Shared shape for the tile's two buttons: same height, corner radius and weight. */
/** The bar never looks empty: a visible sliver even at 0 done. */
const MIN_FILL_PCT = 6;
const TILE_BTN = "h-11 min-w-11 rounded-xl border-2";

/** Small shop-front thumbnail for a business, matching its Business Ideas tile. */
function VentureThumb({ ventureId }: { ventureId: string }) {
  const idea = TILES.map((t) => t.tile).find(
    (t): t is Extract<LaunchpadTile, { kind: "idea" }> => t.kind === "idea" && t.ventureId === ventureId,
  );
  return (
    <span className="relative block h-[30px] w-[36px] overflow-hidden rounded-md" data-tile-thumb="">
      {idea && (
        <span className="absolute left-0 top-0 block h-[84px] w-[100px] origin-top-left scale-[0.36]">
          <LiveShopFrontArt awning={idea.awning} />
          <span className="absolute left-[22px] top-[22px] block size-14">
            <ShopFrontIcon icon={idea.icon} locked={false} />
          </span>
        </span>
      )}
    </span>
  );
}

/** One compact "In Progress" tile: thumb + name | level name | Continue + workbook, slim progress bar under. */
function InProgressTile({
  venture: v,
  onOpenVenture,
  onContinueVenture,
  onOpenHandbook,
  onOpenTask,
}: {
  venture: InProgressVenture;
  onOpenVenture: (ventureId: string) => void;
  onContinueVenture?: (ventureId: string) => void;
  onOpenHandbook?: (ventureId: string, level: number) => void;
  onOpenTask?: (ventureId: string, taskId: string) => void;
}) {
  const open = v.openTasks ?? [];
  const savedForLater = useSurfaceCopy().home.savedForLater;
  const [expanded, setExpanded] = useState(false);
  const listId = useId();
  const pct = Math.round((v.done / Math.max(1, v.total)) * 100);
  const progressLabel = `${v.done} of ${v.total} milestones done`;
  return (
    <div
      className="mb-2 max-sm:-mx-[calc(var(--lp-home-inset,0px)+1.25rem)] max-sm:w-[calc(100%+(var(--lp-home-inset,0px)+1.25rem)*2)] rounded-2xl border border-nga-mist bg-white px-2 py-1.5"
      data-in-progress={v.ventureId}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1" data-tile-row="">
        <div className="flex w-14 flex-none flex-col items-center" data-tile-identity="">
          <VentureThumb ventureId={v.ventureId} />
          <p className="mt-0.5 w-full whitespace-normal text-center font-heading text-[11px] font-bold leading-[13px] text-nga-ink" data-tile-venture-name="">
            {v.name}
          </p>
        </div>
        <div className="flex min-w-0 flex-col items-start">
          <p className="min-w-0 w-full whitespace-normal font-heading text-[14px] font-bold leading-[18px] text-nga-ink" data-tile-level-name="">
            {v.floorName}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-[14px]" data-tile-actions="">
          <button
            type="button"
            onClick={() => (onContinueVenture ?? onOpenVenture)(v.ventureId)}
            className={`${TILE_BTN} min-w-[84px] shrink-0 border-nga-ink bg-nga-ink px-4 font-heading text-[14px] font-bold text-white`}
            data-continue-button=""
          >
            Continue
          </button>
          {onOpenHandbook && (
            <button
              type="button"
              aria-label={WORKBOOK_FLOOR_LABEL}
              onClick={() => onOpenHandbook(v.ventureId, v.level)}
              className="flex size-14 shrink-0 items-center justify-center"
              data-handbook-button=""
            >
              <WorkbookMark />
            </button>
          )}
        </div>
        {open.length >= 1 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((e) => !e)}
            className="col-span-3 flex w-full items-center gap-0.5 whitespace-nowrap rounded py-0.5 text-left font-heading text-[13px] font-bold text-nga-cta-hover min-[360px]:col-span-1 min-[360px]:col-start-2 min-[360px]:whitespace-normal"
            data-open-tasks-toggle=""
          >
            <span>{savedForLaterLabel(savedForLater, open.length)}</span>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={`shrink-0 ${expanded ? "rotate-180" : ""}`} data-chevron="">
              <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-[3px] bg-nga-mist"
        role="progressbar"
        aria-label={progressLabel}
        aria-valuemin={0}
        aria-valuemax={v.total}
        aria-valuenow={v.done}
      >
        <i className="block h-full rounded-[3px] bg-nga-secondary" style={{ width: `${Math.max(pct, MIN_FILL_PCT)}%` }} />
      </div>
      {open.length > 0 && expanded && (
        <ul id={listId} className="mt-1 border-t border-nga-mist" data-open-tasks-list="">
          {open.map((t) => (
            <li key={t.taskId} className="flex items-center justify-between gap-3 border-b border-nga-mist last:border-b-0" data-open-task={t.taskId}>
              <span className="min-w-0 truncate text-[14px] text-nga-ink">{t.title}</span>
              <button
                type="button"
                onClick={() => onOpenTask?.(v.ventureId, t.taskId)}
                className="min-h-11 flex-none px-2 font-heading text-[14px] font-bold text-nga-ink underline underline-offset-4"
                aria-label={`${COME_BACK_LATER_COPY.go}: ${t.title}`}
              >
                {COME_BACK_LATER_COPY.go}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** TEST-ONLY Launchpad landing page (Jasper's r12 home). */
export function LaunchpadHome({
  inProgress,
  onOpenVenture,
  onContinueVenture,
  onOpenHandbook,
  onOpenTask,
  openVentureIds,
}: {
  inProgress: InProgressVenture[];
  /** TEST COPY: ventures this page loaded. A live tile whose venture did not load shows as locked. */
  openVentureIds?: readonly string[];
  onOpenVenture: (ventureId: string) => void;
  /** Continue on an in-progress card: resume the last bronze step. Falls back to onOpenVenture. */
  onContinueVenture?: (ventureId: string) => void;
  /** Go on an open task in the expanded tile: straight into that task. */
  onOpenTask?: (ventureId: string, taskId: string) => void;
  /** Opens the business's handbook read-only. */
  onOpenHandbook?: (ventureId: string, level: number) => void;
}) {
  const home = useSurfaceCopy().home;
  const [scrollLeft, setScrollLeft] = useState(0);
  const [lockedNote, setLockedNote] = useState<string | null>(null);
  const frame = useRef<number | null>(null);
  const openForTesting = OPEN_IDEAS.filter(
    (tile) => tile.ventureId !== null && (!openVentureIds || openVentureIds.includes(tile.ventureId)),
  );

  return (
    <section className="px-5 pb-6 pt-2">
      <div className="flex items-center gap-2">
        <h1 className="font-heading text-2xl font-bold leading-[35px] text-nga-ink">Launchpad</h1>
        <span
          className="flex size-6 items-center justify-center rounded-full bg-nga-mist font-heading text-[13px] font-extrabold text-nga-ink"
          aria-hidden="true"
        >
          i
        </span>
      </div>

      <h2 className="mb-3 mt-[22px] font-heading text-lg font-bold text-nga-ink">{home.businessIdeas}</h2>
      <div
        className="-mr-5 overflow-x-auto pt-[26px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="list"
        aria-label={home.businessIdeas}
        data-testid="lp-carousel"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (frame.current !== null) cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame(() => setScrollLeft(el.scrollLeft));
        }}
      >
        <div className="flex w-max items-start gap-2.5 pr-5">
          {TILES.map(({ tile, pill, x }) => {
            const op = pill ? categoryPillOpacity(x, scrollLeft) : 1;
            return (
              <div role="listitem" key={tile.key}>
                {tile.kind === "more" ? (
                  <MoreTile pill={pill} pillOpacity={op} />
                ) : (
                  <IdeaTile
                    tile={tile}
                    pill={pill}
                    pillOpacity={op}
                    onOpen={onOpenVenture}
                    openVentureIds={openVentureIds}
                    onLocked={(name) => setLockedNote(LAUNCHPAD_HOME_COPY.lockedNote(name))}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className={`text-[13px] leading-[17px] text-nga-slate ${lockedNote ? "mt-2" : ""}`} role="status">
        {lockedNote}
      </p>

      {openForTesting.length > 0 && (
        <>
          <h2 className={`mb-3 font-heading text-lg font-bold text-nga-ink ${lockedNote ? "mt-3" : "mt-[22px]"}`}>
            {LAUNCHPAD_HOME_COPY.openForTesting}
          </h2>
          <div
            className="-mr-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mr-0 sm:overflow-visible"
            role="list"
            aria-label={LAUNCHPAD_HOME_COPY.openForTesting}
            data-testid="lp-open-for-testing"
          >
            <div className="flex w-max items-start gap-2.5 pr-5 sm:pr-0">
              {openForTesting.map((tile) => (
                <div role="listitem" key={tile.key} data-open-for-testing={tile.ventureId ?? undefined}>
                  <IdeaTile
                    tile={tile}
                    pill={null}
                    pillOpacity={1}
                    onOpen={onOpenVenture}
                    openVentureIds={openVentureIds}
                    onLocked={(name) => setLockedNote(LAUNCHPAD_HOME_COPY.lockedNote(name))}
                    openAriaLabel={`${tile.name}. Open for testing`}
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <h2 className={`mb-3 font-heading text-lg font-bold text-nga-ink ${openForTesting.length > 0 || !lockedNote ? "mt-[22px]" : "mt-3"}`}>{home.inProgress}</h2>
      {inProgress.filter((v) => !v.complete).length === 0 ? (
        <p className="rounded-2xl bg-nga-mist p-[18px] text-base font-medium text-nga-slate">{LAUNCHPAD_HOME_COPY.emptyInProgress}</p>
      ) : (
        inProgress.filter((v) => !v.complete).map((v) => (
          <InProgressTile
            key={v.ventureId}
            venture={v}
            onOpenVenture={onOpenVenture}
            onContinueVenture={onContinueVenture}
            onOpenHandbook={onOpenHandbook}
            onOpenTask={onOpenTask}
          />
        ))
      )}
      {inProgress.some((v) => v.complete) && (
        <>
          <h2 className="mb-3 mt-[22px] font-heading text-lg font-bold text-nga-ink">{home.myBusinesses}</h2>
          {inProgress.filter((v) => v.complete).map((v) => (
            <div key={v.ventureId} className="mb-2 rounded-2xl border border-nga-mist bg-white px-2 py-1.5" data-my-business={v.ventureId}>
              <div className="flex items-center gap-2">
                <VentureThumb ventureId={v.ventureId} />
                <div className="flex min-w-0 flex-1 flex-col items-start">
                  <p className="min-w-0 w-full whitespace-normal font-heading text-[14px] font-bold leading-[18px] text-nga-ink">{v.name}</p>
                  <p className="min-w-0 w-full whitespace-normal font-heading text-[14px] font-bold text-nga-ink">{home.complete}</p>
                </div>
                <button type="button" onClick={() => onOpenVenture(v.ventureId)} className="shrink-0 font-heading text-[14px] font-bold text-nga-ink" data-reopen-business="">
                  {home.reopen}
                </button>
                {onOpenHandbook && (
                  <button type="button" aria-label={WORKBOOK_FLOOR_LABEL} onClick={() => onOpenHandbook(v.ventureId, v.level)} className="flex size-11 shrink-0 items-center justify-center" data-handbook-button="">
                    <WorkbookMark />
                  </button>
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-[3px] bg-nga-mist" role="progressbar" aria-label={home.complete} aria-valuenow={v.total} aria-valuemax={v.total} aria-valuemin={0}>
                <i className="block h-full rounded-[3px] bg-nga-secondary" style={{ width: "100%" }} />
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
