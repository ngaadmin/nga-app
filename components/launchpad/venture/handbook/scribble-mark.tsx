import { activeArtName } from "@/lib/launchpad/content/venture-labels";

/**
 * Approved cuts-r2 scribbles. Placements are phone pixels on a 390×844 frame.
 * The image is letterboxed inside its footprint so the drawing is not cropped.
 */
export const SCRIBBLE_SRC = {
  calendar: "/launchpad/scribbles/calendar.png",
  heart: "/launchpad/scribbles/heart.png",
  bulb: "/launchpad/scribbles/bulb.png",
  star: "/launchpad/scribbles/star.png",
  sparkle: "/launchpad/scribbles/sparkle.png",
  smiley: "/launchpad/scribbles/smiley.png",
  "smiley-black": "/launchpad/scribbles/smiley-black-ink.png",
  coins: "/launchpad/scribbles/coins.png",
  growth: "/launchpad/scribbles/growth.png",
  jar: "/launchpad/scribbles/jar.png",
  wallet: "/launchpad/scribbles/wallet.png",
  /** TEST COPY placeholder for business-specific art not drawn yet. */
  "art-tbc": "/launchpad/scribbles/art-tbc.svg",
} as const;

/**
 * TEST COPY: business art roles. The shared screens name a role; each kit's
 * payload art says which file draws it. A kit without one shows the placeholder.
 */
export const BUSINESS_ART_ROLES = ["motif", "motif-long", "motif-pack", "mascot", "trail", "kit"] as const;
export type BusinessArtRole = (typeof BUSINESS_ART_ROLES)[number];

export type ScribbleName = keyof typeof SCRIBBLE_SRC | BusinessArtRole;

export function isScribbleName(name: string | undefined): name is ScribbleName {
  return !!name && (name in SCRIBBLE_SRC || (BUSINESS_ART_ROLES as readonly string[]).includes(name));
}

/** Image for a scribble: the active kit's art for a role, else the shared scribble, else the placeholder. */
export function scribbleSrc(name: ScribbleName | string): string {
  const shared = SCRIBBLE_SRC as Record<string, string>;
  const own = activeArtName(name);
  if (own !== name) return own.startsWith("/") || own.startsWith("http") ? own : (shared[own] ?? SCRIBBLE_SRC["art-tbc"]);
  return shared[name] ?? SCRIBBLE_SRC["art-tbc"];
}

const RHYTHM = ["motif", "motif-long", "heart", "star", "sparkle", "motif-pack"] as const;
const RHYTHM_ROT = [-8, 6, -4, 9];

type Pin = { name: ScribbleName; x: number; y: number; size?: number; /** Keep the gutter copy of this art. The pin is an extra placement, not a replacement. */ keepRhythm?: boolean };

/** Longer side in, native pixels out. A square box stretches the wide bone. */
const ART_RATIO: Partial<Record<ScribbleName, { w: number; h: number }>> = {
  "motif-long": { w: 185, h: 108 },
  "motif-pack": { w: 165, h: 162 },
};

function artSize(name: ScribbleName, longSide: number): { width: number; height: number } {
  const ratio = ART_RATIO[name];
  if (!ratio) return { width: longSide, height: longSide };
  const landscape = ratio.w >= ratio.h;
  const width = landscape ? longSide : Math.max(1, Math.round((longSide * ratio.w) / ratio.h));
  const height = landscape ? Math.max(1, Math.round((longSide * ratio.h) / ratio.w)) : longSide;
  return { width, height };
}

/** Phone-pixel pins for the pages Jasper marked. The paper card maps them onto the 390×844 frame. */
const FRAME_PINS: Record<string, readonly Pin[]> = {
  week: [
    { name: "motif", x: 326, y: 232 },
    { name: "motif-long", x: 308, y: 370 },
    { name: "heart", x: 326, y: 412 },
    { name: "star", x: 250, y: 560 },
    { name: "sparkle", x: 310, y: 600, size: 28 },
  ],
  "ready-c": [
    { name: "motif", x: 350, y: 248 },
    { name: "motif-long", x: 326, y: 456 },
    { name: "motif-pack", x: 326, y: 640 },
  ],
  "sales-tell": [
    { name: "star", x: 330, y: 206 },
    { name: "sparkle", x: 330, y: 308, size: 28 },
  ],
  // 255,620 clears the packing list. 255,600 still covered its last line.
  "ready-before": [{ name: "motif-pack", x: 255, y: 620, size: 70, keepRhythm: true }],
  "ready-after": [
    { name: "motif-long", x: 344, y: 368 },
    { name: "motif-long", x: 250, y: 630, size: 80 },
  ],
};

function rhythmNames(pageNumber: number, count: number): ScribbleName[] {
  const names: ScribbleName[] = [];
  let cursor = Math.max(0, pageNumber - 1) * 3;
  for (let index = 0; index < count; index += 1) {
    if (index % 2 !== 1) continue;
    names[index] = RHYTHM[cursor % RHYTHM.length]!;
    cursor += 1;
  }
  return names;
}

/** A 32px doodle on the right of every second body paragraph. Price columns are left alone. Punch-list pages pin theirs in the gutter instead. */
export function layoutWorkbookDoodles(scroll: HTMLElement, pageNumber: number, sheet: string) {
  scroll.querySelectorAll("[data-rhythm-doodle]").forEach((node) => node.remove());
  const card = scroll.closest("[data-paper-card]") as HTMLElement | null;
  card?.querySelectorAll("[data-pinned-doodle]").forEach((node) => node.remove());
  const paras = [...scroll.querySelectorAll("p, li")].filter((el) => {
    if (el.closest("[data-scribble-large], [data-weekly-focus], [data-workbook-templates], button, [data-inline-editor], [data-cost-workbook], [data-price-sheet], [data-jobs-sheet], [data-cost-row], [data-budget-sheet], [data-no-rhythm-doodle]")) return false;
    return (el.textContent ?? "").trim().length > 0;
  });
  scroll.querySelectorAll("[data-doodle-spacer]").forEach((node) => node.remove());
  scroll.querySelectorAll("p, li, h3").forEach((node) => {
    (node as HTMLElement).style.paddingRight = "";
  });
  const flyer = (scroll.textContent ?? "").includes("What my flyer will say");
  const online = (scroll.textContent ?? "").includes("What my online post");
  const pins: Pin[] = [...(FRAME_PINS[sheet] ?? [])];
  if (flyer) pins.push({ name: "motif", x: 326, y: 662 });
  const pinned = new Set(pins.filter((pin) => !pin.keepRhythm).map((pin) => pin.name));
  const punch = pins.length > 0 || sheet === "pricing" || online;
  if (!punch || sheet !== "week") {
    const names = rhythmNames(pageNumber, paras.length);
    let placed = 0;
    paras.forEach((el, index) => {
      if (index % 2 !== 1) return;
      const name = names[index];
      if (!name) return;
      placed += 1;
      if (sheet === "pricing" && (name === "star" || name === "sparkle")) return;
      if (punch && pinned.has(name)) return;
      const img = document.createElement("img");
      img.src = scribbleSrc(name);
      img.alt = "";
      const rhythm = artSize(name, 32);
      img.width = rhythm.width;
      img.height = rhythm.height;
      img.dataset.rhythmDoodle = name;
      const turn = Math.floor(placed / 1);
      if (!punch || !card) {
        img.className = "pointer-events-none absolute top-1/2 z-raised h-auto w-8 -translate-y-1/2 mix-blend-multiply";
        img.style.right = "4px";
        img.style.transform = `translateY(-70%) rotate(${RHYTHM_ROT[turn % RHYTHM_ROT.length]}deg)`;
        const node = el as HTMLElement;
        node.classList.add("relative", "pr-[44px]");
        node.appendChild(img);
        return;
      }
      const para = el.getBoundingClientRect();
      const box = card.getBoundingClientRect();
      img.dataset.pinnedDoodle = name;
      img.dataset.doodleKind = "rhythm";
      img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
      img.style.width = `${rhythm.width}px`;
      img.style.height = `${rhythm.height}px`;
      img.style.left = `${Math.max(0, box.width - 44)}px`;
      img.style.top = `${Math.max(0, para.top - box.top)}px`;
      img.style.transform = `rotate(${RHYTHM_ROT[turn % RHYTHM_ROT.length]}deg)`;
      card.appendChild(img);
    });
  }
  if (!card) return;
  const dialog = card.closest("[data-handbook]") as HTMLElement | null;
  const dialogBox = (dialog ?? card).getBoundingClientRect();
  const cardBox = card.getBoundingClientRect();
  const originX = cardBox.left - dialogBox.left;
  const originY = cardBox.top - dialogBox.top;
  for (const pin of pins) {
    const size = artSize(pin.name, pin.size ?? 32);
    const img = document.createElement("img");
    img.src = scribbleSrc(pin.name);
    img.alt = "";
    img.width = size.width;
    img.height = size.height;
    img.dataset.pinnedDoodle = pin.name;
    img.dataset.doodleKind = "pin";
    img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
    img.style.left = `${pin.x - originX}px`;
    img.style.top = `${pin.y - originY}px`;
    img.style.width = `${size.width}px`;
    img.style.height = `${size.height}px`;
    card.appendChild(img);
  }
  if (sheet === "pricing") {
    placeAnchorDoodle(card, scroll, "differently", "star", 32);
    placeAnchorDoodle(card, scroll, "price-calc", "sparkle", 28);
  }
  if (sheet === "growth-plan") parkGrowthPlanDoodles(card, scroll);
  if (punch) settleDoodles(card, scroll);
  if (sheet in PRODUCT_L5_DOODLE_SHEETS) parkProductL5Doodles(card, scroll, sheet);
}

/**
 * TEST COPY: Handmade Jewelry Level 5 workbook pages (Jasper, Cath-approved 19 Dec 2026).
 * Rhythm doodles are placed beside paragraphs, which put them on dollar figures, teal
 * underlines and the Total profit pill. Any doodle that touches text, a heading underline
 * or the profit pill moves into that page's open space. Dog Walking and Yard Maintenance
 * never use these product sheets, so their pages are untouched.
 */
const PRODUCT_L5_DOODLE_SHEETS: Record<string, "lower-right" | "beside-restock" | "lower-half" | "bottom-right"> = {
  "product-plan-a": "lower-right",
  "product-plan-b": "lower-right",
  "product-sales-record": "lower-right",
  "product-stock-take": "beside-restock",
  "product-feedback": "lower-half",
  "product-profit": "bottom-right",
};

function overlaps(a: DOMRect, b: DOMRect, pad = 2): boolean {
  return a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
}

function parkProductL5Doodles(card: HTMLElement, scroll: HTMLElement, sheet: string) {
  const doodles = [
    ...([...scroll.querySelectorAll("[data-rhythm-doodle]")] as HTMLImageElement[]),
    ...([...card.querySelectorAll(":scope > [data-pinned-doodle]")] as HTMLImageElement[]),
  ];
  const cardBox = card.getBoundingClientRect();
  const mode = PRODUCT_L5_DOODLE_SHEETS[sheet];
  // Pages whose rhythm placed no doodle still get their small motif in the open space.
  if (!doodles.length && (mode === "lower-right" || mode === "lower-half" || mode === "bottom-right")) {
    const img = document.createElement("img");
    img.src = scribbleSrc("motif");
    img.alt = "";
    img.dataset.rhythmDoodle = "motif";
    img.dataset.addedDoodle = sheet;
    img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
    img.style.left = "-999px";
    img.style.top = "-999px";
    img.style.width = "32px";
    img.style.height = "32px";
    card.appendChild(img);
    doodles.push(img);
  }
  if (!doodles.length) return;
  const targets: DOMRect[] = [];
  const walker = document.createTreeWalker(scroll, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if ((node.textContent ?? "").trim()) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of boxList(range)) if (rect.width > 0 && rect.height > 0) targets.push(rect);
    }
    node = walker.nextNode();
  }
  for (const el of scroll.querySelectorAll("svg, [data-total-profit-pill], [data-plan-pitch]")) targets.push(el.getBoundingClientRect());
  const moving = doodles.filter((img) => {
    if (img.dataset.addedDoodle) return true;
    const box = img.getBoundingClientRect();
    return targets.some((t) => overlaps(box, t));
  });
  // Stock take: every doodle on the page moves beside the restock list, so none stays on the underline.
  // Profit: the sparkle stays up by the definition; only scribbles go to the bottom-right corner.
  const group = mode === "beside-restock" ? doodles : mode === "bottom-right" ? moving.filter((img) => (img.dataset.rhythmDoodle ?? img.dataset.pinnedDoodle) !== "sparkle" && (img.dataset.rhythmDoodle ?? img.dataset.pinnedDoodle) !== "star") : moving;
  if (!group.length) return;
  const staying = doodles.filter((d) => !group.includes(d)).map((d) => d.getBoundingClientRect());
  // Bottom limit: keep clear of the "Page N" marker in the card's bottom-right corner.
  const bottomLimit = cardBox.bottom - 34;
  let lastBottom = cardBox.top;
  for (const t of targets) lastBottom = Math.max(lastBottom, t.bottom);
  const marker = card.querySelector(":scope > p");
  const markerLeft = marker ? marker.getBoundingClientRect().left : cardBox.right - 60;
  const markerTop = marker ? marker.getBoundingClientRect().top : cardBox.bottom - 28;
  const placed: DOMRect[] = [...staying];
  const profitHeights: number[] = [];
  group.forEach((img, i) => {
    const r = img.getBoundingClientRect();
    const w = img.dataset.addedDoodle ? 32 : r.width || 32;
    const h = img.dataset.addedDoodle ? 32 : r.height || 32;
    img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
    img.style.right = "";
    img.style.transform = "";
    img.dataset.pinnedDoodle = img.dataset.rhythmDoodle ?? img.dataset.pinnedDoodle ?? "";
    img.dataset.productL5Parked = sheet;
    let left = cardBox.right - w - 16;
    let top: number;
    if (mode === "beside-restock") {
      const list = scroll.querySelector("[data-product-workbook='product-stock-take'] ul");
      const lb = list?.getBoundingClientRect();
      if (lb) {
        let widest = lb.left;
        const lw = document.createTreeWalker(list!, NodeFilter.SHOW_TEXT);
        let n = lw.nextNode();
        while (n) {
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const rect of boxList(range)) widest = Math.max(widest, rect.right);
          n = lw.nextNode();
        }
        // Open space to the right of the short restock list; extra doodles stack downward.
        left = Math.min(cardBox.right - w - 16, Math.max(widest + 28, cardBox.right - w - 40));
        top = lb.top + Math.max(0, (lb.height - h) / 2) + i * (h + 10);
      } else {
        top = Math.min(bottomLimit - h, lastBottom + 20) + i * (h + 10);
      }
    } else if (mode === "lower-half") {
      const mid = cardBox.top + cardBox.height / 2;
      top = Math.min(Math.max(mid, lastBottom + 24) + i * (h + 10), bottomLimit - h);
    } else if (mode === "bottom-right") {
      // Open bottom-right corner: right of the footer's lines, above the page marker.
      const band = targets.filter((t) => t.bottom > lastBottom - 56 && t.bottom <= lastBottom + 1);
      const textRight = band.length ? Math.max(...band.map((t) => t.right)) : cardBox.left;
      left = Math.max(textRight + 10, cardBox.right - w - 16);
      if (left + w > cardBox.right - 8) left = cardBox.right - 8 - w;
      // Stack upward from just above the page marker; shrink a little when two scribbles share the corner.
      const scale = group.length > 1 ? 0.78 : 1;
      const sw = Math.round(w * scale);
      const sh = Math.round(h * scale);
      img.style.width = `${sw}px`;
      img.style.height = `${sh}px`;
      left = Math.max(textRight + 8, cardBox.right - sw - 14);
      if (left + sw > cardBox.right - 6) left = cardBox.right - 6 - sw;
      let below = markerTop - 4;
      for (let k = 0; k < i; k += 1) below -= profitHeights[k]! + 4;
      top = below - sh;
      profitHeights.push(sh);
    } else {
      // lower-right: open space below the last line of content, left of the page marker.
      left = Math.min(cardBox.right - w - 16, markerLeft - w - 10);
      top = lastBottom + 6;
      if (top + h > cardBox.bottom - 4) top = cardBox.bottom - 4 - h;
      if (i > 0) left = left - i * (w + 10);
    }
    img.style.left = `${Math.max(0, left - cardBox.left)}px`;
    img.style.top = `${Math.max(0, top - cardBox.top)}px`;
    if (mode !== "bottom-right" || !img.style.width) {
      img.style.width = `${w}px`;
      img.style.height = `${h}px`;
    }
    card.appendChild(img);
    placed.push(img.getBoundingClientRect());
  });
}

function placeAnchorDoodle(card: HTMLElement, scroll: HTMLElement, anchor: string, name: ScribbleName, size: number) {
  const el = scroll.querySelector(`[data-doodle-anchor='${anchor}']`) as HTMLElement | null;
  if (!el) return;
  const para = el.getBoundingClientRect();
  const box = card.getBoundingClientRect();
  const img = document.createElement("img");
  img.src = scribbleSrc(name);
  img.alt = "";
  img.dataset.pinnedDoodle = name;
  img.dataset.doodleKind = "anchor";
  img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
  img.style.width = `${size}px`;
  img.style.height = `${size}px`;
  img.style.left = `${Math.max(0, box.width - size - 16)}px`;
  img.style.top = `${Math.max(0, para.top - box.top)}px`;
  card.appendChild(img);
}

/**
 * Page 26. The treats cluster sits on "prepays" and the paw sits on "upfront"
 * when two growth ideas are saved. Park those two in the right margin.
 * Other doodles stay on their lines.
 */
function parkGrowthPlanDoodles(card: HTMLElement, scroll: HTMLElement) {
  const plan = scroll.querySelector("[data-growth-plan]");
  if (!plan) return;
  const cardBox = card.getBoundingClientRect();
  const words = ["prepays", "upfront"];
  const imgs = [...plan.querySelectorAll("[data-rhythm-doodle]")] as HTMLImageElement[];
  for (const img of imgs) {
    const word = words.find((item) => doodleHitsText(img, plan, item));
    if (!word) continue;
    const name = (img.dataset.rhythmDoodle || "motif") as ScribbleName;
    const size = artSize(name, 32);
    const hostBox = textBox(plan, word) ?? plan.getBoundingClientRect();
    img.className = "pointer-events-none absolute z-raised mix-blend-multiply";
    img.style.transform = "";
    img.style.right = "";
    img.style.width = `${size.width}px`;
    img.style.height = `${size.height}px`;
    img.dataset.pinnedDoodle = name;
    img.dataset.doodleKind = "rhythm";
    const left = Math.max(0, cardBox.width - size.width - 14);
    let top = hostBox.bottom - cardBox.top + 10;
    if (hostBox.right + 16 + size.width <= cardBox.right - 6) {
      img.style.left = `${hostBox.right - cardBox.left + 16}px`;
      top = hostBox.top - cardBox.top + (hostBox.height - size.height) / 2;
    } else {
      img.style.left = `${left}px`;
    }
    img.style.top = `${Math.max(0, top)}px`;
    card.appendChild(img);
  }
  const parked = [...card.querySelectorAll("[data-pinned-doodle]")] as HTMLImageElement[];
  parked.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (let i = 1; i < parked.length; i += 1) {
    const above = parked[i - 1]!.getBoundingClientRect();
    const below = parked[i]!;
    const cur = below.getBoundingClientRect();
    const ix = Math.min(above.right, cur.right) - Math.max(above.left, cur.left);
    const iy = Math.min(above.bottom, cur.bottom) - Math.max(above.top, cur.top);
    if (ix > 4 && iy > 4) below.style.top = `${parseFloat(below.style.top) + (above.bottom + 8 - cur.top)}px`;
  }
}

function textBox(root: Element, word: string): DOMRect | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if ((node.textContent ?? "").toLowerCase().includes(word)) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const boxes = boxList(range);
      return boxes[0] ?? range.getBoundingClientRect();
    }
    node = walker.nextNode();
  }
  return null;
}

function doodleHitsText(img: HTMLImageElement, root: Element, word: string): boolean {
  const dr = img.getBoundingClientRect();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const text = node.textContent ?? "";
    if (text.toLowerCase().includes(word)) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const box of boxList(range)) {
        const ix = Math.min(box.right, dr.right) - Math.max(box.left, dr.left);
        const iy = Math.min(box.bottom, dr.bottom) - Math.max(box.top, dr.top);
        if (ix > 2 && iy > 2) return true;
      }
    }
    node = walker.nextNode();
  }
  return false;
}

/** jsdom's Range#getClientRects is not iterable, so walk the list by index. */
function boxList(range: Range): DOMRect[] {
  const rects = typeof range.getClientRects === "function" ? range.getClientRects() : undefined;
  if (!rects || typeof rects.length !== "number") return [];
  const boxes: DOMRect[] = [];
  for (let i = 0; i < rects.length; i += 1) {
    const box = rects.item(i);
    if (box) boxes.push(box);
  }
  return boxes;
}

/** Keep punch-list doodles off the words and at least 12px above the page number. */
function settleDoodles(card: HTMLElement, scroll: HTMLElement) {
  const hosts = [...scroll.querySelectorAll("p, li, h3")].filter((el) => !el.closest("[data-scribble-large], button, [data-cost-workbook]")) as HTMLElement[];
  const doodles = () => [...card.querySelectorAll("[data-pinned-doodle]")] as HTMLImageElement[];
  const stacked = doodles().sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  for (let i = 1; i < stacked.length; i += 1) {
    const above = stacked[i - 1]!;
    const below = stacked[i]!;
    const prev = above.getBoundingClientRect();
    const cur = below.getBoundingClientRect();
    const ix = Math.min(prev.right, cur.right) - Math.max(prev.left, cur.left);
    const iy = Math.min(prev.bottom, cur.bottom) - Math.max(prev.top, cur.top);
    if (ix <= 6 || iy <= 6) continue;
    const mover = below.dataset.doodleKind === "pin" && above.dataset.doodleKind !== "pin" ? above : below;
    if (mover.dataset.doodleKind === "pin") continue;
    const stay = mover === below ? above : below;
    const stayBox = stay.getBoundingClientRect();
    const moveBox = mover.getBoundingClientRect();
    if (moveBox.top < stayBox.bottom + 4) mover.style.top = `${parseFloat(mover.style.top) + (stayBox.bottom + 4 - moveBox.top)}px`;
  }
  const label = [...card.children].find((el) => el instanceof HTMLElement && el.tagName === "P" && /^Page \d+/.test((el.textContent ?? "").trim()));
  if (label instanceof HTMLElement) {
    const lr = label.getBoundingClientRect();
    const art = [...doodles(), ...([...card.querySelectorAll("[data-scribble-large] img")] as HTMLImageElement[])];
    for (const img of art) {
      const r = img.getBoundingClientRect();
      const ix = Math.min(r.right, lr.right) - Math.max(r.left, lr.left);
      if (ix > 0 && r.bottom > lr.top - 12) {
        const shift = r.bottom - (lr.top - 12);
        if (img.dataset.pinnedDoodle) img.style.top = `${parseFloat(img.style.top) - shift}px`;
        else img.style.transform = `translateY(-${shift}px)`;
      }
    }
  }
  for (const para of hosts) {
    const paraBox = para.getBoundingClientRect();
    const pending: { drop: number; width: number; height: number }[] = [];
    for (const img of doodles()) {
      const dr = img.getBoundingClientRect();
      let width = 0;
      const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if ((node.textContent ?? "").trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const box of boxList(range)) {
            const ix = Math.min(box.right, dr.right) - Math.max(box.left, dr.left);
            const iy = Math.min(box.bottom, dr.bottom) - Math.max(box.top, dr.top);
            if (ix > 6 && iy > 2) width = Math.max(width, Math.ceil(box.right - dr.left + 8));
          }
        }
        node = walker.nextNode();
      }
      if (width <= 0) continue;
      // A spacer only ever needs to clear the doodle itself. Measure from the
      // paragraph's right edge to the doodle's left edge, and never reserve more
      // than the doodle's own width (+ gap) or 40% of the paragraph. A doodle
      // measured mid-shift (left edge far left, or partly off the card) used to
      // produce a near-full-width spacer, which left one letter on line 1 and
      // pushed the rest of the paragraph below the float.
      const clear = Math.ceil(paraBox.right - dr.left + 8);
      const cap = Math.min(Math.ceil(dr.width) + 12, Math.floor(paraBox.width * 0.4));
      width = Math.min(width, clear, cap);
      if (width <= 0) continue;
      pending.push({ drop: Math.max(0, Math.round(dr.top - paraBox.top)), width, height: Math.ceil(dr.height) });
    }
    pending.sort((a, b) => b.drop - a.drop);
    for (const block of pending) {
      const spacer = document.createElement("span");
      spacer.dataset.doodleSpacer = "";
      spacer.setAttribute("aria-hidden", "true");
      spacer.style.float = "right";
      spacer.style.width = `${block.width}px`;
      // No margin-top on the float: the spacer box starts at the paragraph top
      // and runs down past the doodle, and shape-outside cuts away the part
      // above the doodle so only the doodle band narrows the text.
      spacer.style.height = `${block.drop + block.height}px`;
      if (block.drop > 0) spacer.style.setProperty("shape-outside", `inset(${block.drop}px 0 0 0)`);
      para.insertBefore(spacer, para.firstChild);
    }
  }
  const pageLabel = [...card.children].find((el) => el instanceof HTMLElement && el.tagName === "P" && /^Page \d+/.test((el.textContent ?? "").trim()));
  const textHit = (img: HTMLImageElement, minX: number) => {
    let worst = 0;
    for (const para of hosts) {
      const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        if ((node.textContent ?? "").trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const box of boxList(range)) {
            const dr = img.getBoundingClientRect();
            const ix = Math.min(box.right, dr.right) - Math.max(box.left, dr.left);
            const iy = Math.min(box.bottom, dr.bottom) - Math.max(box.top, dr.top);
            if (ix > minX && iy > 2) worst = Math.max(worst, ix);
          }
        }
        node = walker.nextNode();
      }
    }
    return worst;
  };
  for (const img of doodles()) {
    if (img.dataset.doodleKind !== "pin" || textHit(img, 6) === 0) continue;
    for (const para of hosts) {
      if (!para.querySelector("[data-doodle-spacer]")) continue;
      const walker = document.createTreeWalker(para, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      let hit = false;
      while (node && !hit) {
        if ((node.textContent ?? "").trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const box of boxList(range)) {
            const dr = img.getBoundingClientRect();
            const ix = Math.min(box.right, dr.right) - Math.max(box.left, dr.left);
            const iy = Math.min(box.bottom, dr.bottom) - Math.max(box.top, dr.top);
            if (ix > 6 && iy > 2) hit = true;
          }
        }
        node = walker.nextNode();
      }
      if (hit) para.querySelectorAll("[data-doodle-spacer]").forEach((spacer) => spacer.remove());
    }
  }
  for (const img of doodles()) {
    if (img.dataset.doodleKind === "pin" || textHit(img, 6) === 0) continue;
    const floor = pageLabel instanceof HTMLElement ? pageLabel.getBoundingClientRect().top - 12 - img.getBoundingClientRect().height : Number.POSITIVE_INFINITY;
    for (let step = 0; step < 14 && textHit(img, 6) > 0 && img.getBoundingClientRect().top < floor; step += 1) {
      img.style.top = `${parseFloat(img.style.top) + 22}px`;
    }
  }
}

/** End-of-page scribble, about 80px, right aligned. */
export function LargeScribble({ name, className = "mt-8" }: { name: ScribbleName; className?: string }) {
  return (
    <div className={`${className} flex justify-end pr-16`} data-scribble-large={name}>
      <img src={scribbleSrc(name)} alt="" width={80} height={80} draggable={false} className="h-auto w-20 mix-blend-multiply" />
    </div>
  );
}

export function ScribbleMark({
  name,
  x,
  y,
  w,
  h,
  angle = 0,
  frame,
}: {
  name: ScribbleName;
  x: number;
  y: number;
  w: number;
  h?: number;
  angle?: number;
  /** Top-left of this paper on the 390×844 frame, so phone pixels land on the card. */
  frame: { left: number; top: number };
}) {
  return (
    <span
      aria-hidden="true"
      data-scribble={name}
      className="pointer-events-none absolute z-raised flex items-center justify-center"
      style={{
        left: x - frame.left,
        top: y - frame.top,
        width: w,
        height: h ?? w,
        transform: angle ? `rotate(${angle}deg)` : undefined,
      }}
    >
      <img src={scribbleSrc(name)} alt="" draggable={false} className="max-h-full max-w-full object-contain" />
    </span>
  );
}
