import { MEDAL_CLOSURE_ASSET_BASE } from "@/lib/academy/lessons/medal-closure/medal-closure-gate";
import {
  medalClosureFront,
  type MedalClosureSkill,
} from "@/lib/academy/lessons/medal-closure/skill-faces";

const T = {
  7: { start: 200, stagger: 280, dur: [2400, 2400, 2400], text: 3220, total: 3640 },
  8: { start: 200, dur: 3200, text: 3400, total: 3750 },
  9: { start: 150, dur: 1200, stagger: 850, settle: 220, shine: 450, text: 2950, total: 3300 },
} as const;

const COPY = {
  7: { h1: "All three skills practised together", support: "Next up: the mastery check" },
  8: { h1: "All three skills used in your choices", support: "Next up: the mastery check" },
  9: { h1: "Module complete", support: "All three skills mastered" },
} as const;

type LessonKey = 7 | 8 | 9;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      const d = dx(t);
      if (Math.abs(e) < 1e-6) break;
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    return sy(t);
  };
}
const easeInOutCubic = bezier(0.65, 0, 0.35, 1);
const smoother = (t: number) => {
  t = clamp(t);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

const TIER = {
  silver: {
    back: `${MEDAL_CLOSURE_ASSET_BASE}/silver-back-disc.png`,
    backRibbon: `${MEDAL_CLOSURE_ASSET_BASE}/silver-back-ribbon.png`,
    discMask: `${MEDAL_CLOSURE_ASSET_BASE}/medal-disc-mask.png`,
    ribbonMask: `${MEDAL_CLOSURE_ASSET_BASE}/medal-ribbon-mask.png`,
    disc: [[0, "#8E9BAE"], [16, "#B4C0CF"], [31, "#D5DEE8"], [43, "#AAB7C8"], [64, "#8A98AC"], [82, "#748298"], [100, "#8997AA"]] as const,
    ribbon: [[55, "#8997A9"], [72, "#A3B0C1"], [94, "#7F8DA0"]] as const,
  },
  gold: {
    back: `${MEDAL_CLOSURE_ASSET_BASE}/gold-back-disc.png`,
    backRibbon: `${MEDAL_CLOSURE_ASSET_BASE}/gold-back-ribbon.png`,
    discMask: `${MEDAL_CLOSURE_ASSET_BASE}/gold-disc-mask.png`,
    ribbonMask: `${MEDAL_CLOSURE_ASSET_BASE}/gold-ribbon-mask.png`,
    disc: [[0, "#C68A0B"], [16, "#E5AD16"], [31, "#F6C83D"], [43, "#DC9F0F"], [64, "#C18408"], [82, "#A96E05"], [100, "#BC8009"]] as const,
    ribbon: [[55, "#063D87"], [72, "#084B9F"], [94, "#053878"]] as const,
  },
};

function sampleGradient(stops: readonly (readonly [number, string])[], y: number) {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const position = y * 100;
  let colour = rgb(stops[0]![1]);
  if (position >= stops[stops.length - 1]![0]) colour = rgb(stops[stops.length - 1]![1]);
  else if (position > stops[0]![0]) {
    for (let i = 1; i < stops.length; i++) {
      if (position <= stops[i]![0]) {
        const a = stops[i - 1]!;
        const b = stops[i]!;
        const t = (position - a[0]) / (b[0] - a[0]);
        const ca = rgb(a[1]);
        const cb = rgb(b[1]);
        colour = ca.map((v, k) => Math.round(v + (cb[k]! - v) * t));
        break;
      }
    }
  }
  return "rgb(" + colour.join(",") + ")";
}

function applyTier(
  stage: HTMLElement,
  tier: "silver" | "gold",
  front: { disc: string; ribbon: string; shineMask: string },
  skillName: string,
) {
  const config = TIER[tier];
  stage.dataset.tier = tier;
  const gradient = (stops: readonly (readonly [number, string])[]) =>
    "linear-gradient(180deg, " + stops.map(([p, c]) => c + " " + p + "%").join(", ") + ")";
  stage.style.setProperty("--medal-edge", gradient(config.disc));
  stage.style.setProperty("--ribbon-edge", gradient(config.ribbon));
  stage.style.setProperty("--medal-disc-mask", `url("${config.discMask}")`);
  stage.style.setProperty("--medal-ribbon-mask", `url("${config.ribbonMask}")`);
  stage.style.setProperty("--medal-front-mask", `url("${front.shineMask}")`);
  const frontImg = stage.querySelector<HTMLImageElement>(".medal-front img");
  const ribbonImg = stage.querySelector<HTMLImageElement>(".ribbon-front img");
  const backImg = stage.querySelector<HTMLImageElement>(".medal-back img");
  const ribbonBack = stage.querySelector<HTMLImageElement>(".ribbon-back img");
  if (frontImg) {
    frontImg.src = front.disc;
    frontImg.alt = `${skillName} ${tier} medal`;
  }
  if (ribbonImg) ribbonImg.src = front.ribbon;
  if (backImg) backImg.src = config.back;
  if (ribbonBack) ribbonBack.src = config.backRibbon;
  for (const wall of stage.querySelectorAll<HTMLElement>(".side-wall")) {
    const [a, b] = (wall.dataset.wallY ?? "0,0").split(",").map(Number);
    const stops = wall.classList.contains("disc-wall") ? config.disc : config.ribbon;
    wall.style.background =
      "linear-gradient(90deg," + sampleGradient(stops, a ?? 0) + "," + sampleGradient(stops, b ?? 0) + ")";
  }
}

function setRotor(stage: HTMLElement, angle: number, settleScale: number) {
  const rotor = stage.querySelector<HTMLElement>(".medal-rotor");
  const scale = stage.querySelector<HTMLElement>(".medal-scale");
  if (rotor) rotor.style.transform = "rotateY(" + angle.toFixed(3) + "deg)";
  if (scale) scale.style.transform = "scale(" + settleScale.toFixed(4) + ")";
}

function shineAt(t: number, start: number, dur: number) {
  const p = (t - start) / dur;
  if (p <= 0 || p >= 1) return { o: 0, pos: 120 };
  const o = p < 0.2 ? p / 0.2 : p > 0.8 ? (1 - p) / 0.2 : 1;
  return { o, pos: lerp(120, -20, easeInOut(p)) };
}

type L7Api = {
  createL7WebGL: (
    canvas: HTMLCanvasElement,
    tl: { start: number; stagger: number; dur: number[]; text: number; total: number },
    fronts?: { discs: string[]; ribbons: string[]; bumps: string[] },
  ) => Promise<{ renderFrame: (t: number, allowBlur?: boolean) => void }>;
};

export async function runMedalClosure(
  stage: HTMLElement,
  lesson: LessonKey,
  moduleNumber: number,
  skills: MedalClosureSkill[],
): Promise<() => void> {
  const screen = stage.querySelector<HTMLElement>(".screen") ?? stage;
  screen.dataset.lesson = String(lesson);
  screen.dataset.module = String(moduleNumber);
  const tl = T[lesson];
  const copy = COPY[lesson];
  const copyNode = screen.querySelector<HTMLElement>(".medal-copy");
  if (copyNode) {
    const eyebrow = copyNode.querySelector<HTMLElement>(".eyebrow");
    if (eyebrow) eyebrow.style.display = "none";
    screen.classList.add("no-eyebrow");
    const h1 = copyNode.querySelector("h1");
    const support = copyNode.querySelector(".support");
    if (h1) h1.textContent = copy.h1;
    if (support) support.textContent = copy.support;
  }

  const slots = [...screen.querySelectorAll<HTMLElement>(".slot")].map((slot, index) => {
    const skill = skills[index]!;
    const slotIndex = index as 0 | 1 | 2;
    const silver = slot.querySelector<HTMLElement>(".tier-silver")!;
    const gold = slot.querySelector<HTMLElement>(".tier-gold")!;
    const silverFront = medalClosureFront(moduleNumber, slotIndex, "silver", skill);
    const goldFront = medalClosureFront(moduleNumber, slotIndex, "gold", skill);
    applyTier(silver, "silver", silverFront, skill.skillName);
    applyTier(gold, "gold", goldFront, skill.skillName);
    for (const el of slot.querySelectorAll<HTMLElement>(".gold-tint, .gold-band")) {
      el.style.webkitMaskImage = `url("${goldFront.disc}")`;
      el.style.maskImage = `url("${goldFront.disc}")`;
    }
    let rippleLayer = slot.querySelector<HTMLElement>(".ripple-layer");
    if (!rippleLayer) {
      rippleLayer = document.createElement("div");
      rippleLayer.className = "ripple-layer";
      rippleLayer.setAttribute("aria-hidden", "true");
      const rippleDisc = document.createElement("img");
      rippleDisc.className = "ripple-gold-disc";
      rippleDisc.src = goldFront.disc;
      rippleDisc.alt = "";
      const rippleRibbon = document.createElement("img");
      rippleRibbon.className = "ripple-navy-ribbon";
      rippleRibbon.src = goldFront.ribbon;
      rippleRibbon.alt = "";
      const sheenDisc = document.createElement("div");
      sheenDisc.className = "ripple-sheen-disc";
      sheenDisc.style.webkitMaskImage = `url("${silverFront.disc}")`;
      sheenDisc.style.maskImage = `url("${silverFront.disc}")`;
      const sheenRibbon = document.createElement("div");
      sheenRibbon.className = "ripple-sheen-ribbon";
      sheenRibbon.style.webkitMaskImage = `url("${silverFront.ribbon}")`;
      sheenRibbon.style.maskImage = `url("${silverFront.ribbon}")`;
      rippleLayer.append(rippleRibbon, rippleDisc, sheenRibbon, sheenDisc);
      slot.querySelector(".fit")?.appendChild(rippleLayer);
    }
    let label = screen.querySelector<HTMLElement>(`.skill-name[data-skill="${index + 1}"]`);
    if (!label) {
      label = document.createElement("p");
      label.className = "skill-name";
      label.dataset.skill = String(index + 1);
      label.style.left = slot.style.left;
      screen.appendChild(label);
    }
    label.textContent = skill.skillName;
    return {
      slot,
      silver,
      gold,
      rippleLayer,
      rippleDisc: rippleLayer.querySelector<HTMLElement>(".ripple-gold-disc")!,
      rippleRibbon: rippleLayer.querySelector<HTMLElement>(".ripple-navy-ribbon")!,
      sheenDisc: rippleLayer.querySelector<HTMLElement>(".ripple-sheen-disc")!,
      sheenRibbon: rippleLayer.querySelector<HTMLElement>(".ripple-sheen-ribbon")!,
      slotX: parseFloat(slot.style.left),
    };
  });

  const skillLabels = [...screen.querySelectorAll<HTMLElement>(".skill-name")];
  let l7: { renderFrame: (t: number, allowBlur?: boolean) => void } | null = null;
  if (lesson === 7) {
    const canvas = screen.querySelector<HTMLCanvasElement>("#l7-canvas");
    if (canvas) {
      const mod = (await import(
        /* webpackIgnore: true */ `${MEDAL_CLOSURE_ASSET_BASE}/l7-webgl.mjs`
      )) as L7Api;
      const fronts = {
        discs: skills.map((skill, i) => medalClosureFront(moduleNumber, i as 0 | 1 | 2, "silver", skill).disc),
        ribbons: skills.map((skill, i) => medalClosureFront(moduleNumber, i as 0 | 1 | 2, "silver", skill).ribbon),
        bumps: [1, 2, 3].map((n) => `${MEDAL_CLOSURE_ASSET_BASE}/bump-s${n}.png`),
      };
      l7 = await mod.createL7WebGL(
        canvas,
        { start: T[7].start, stagger: T[7].stagger, dur: [...T[7].dur], text: T[7].text, total: T[7].total },
        fronts,
      );
    }
  }

  const render = (t: number) => {
    if (lesson === 7) {
      const hide = smoother((t - T[7].start) / 280);
      const show = smoother((t - 2860) / 380);
      const opacity = Math.max(1 - hide, show).toFixed(4);
      skillLabels.forEach((label) => {
        label.style.opacity = opacity;
      });
      const tp = clamp((t - tl.text) / 300);
      if (copyNode) copyNode.style.opacity = easeOut(tp).toFixed(3);
      l7?.renderFrame(t, true);
      return;
    }
    skillLabels.forEach((label) => {
      label.style.opacity = "1";
    });
    const tp = clamp((t - tl.text) / 300);
    if (copyNode) copyNode.style.opacity = easeOut(tp).toFixed(3);

    slots.forEach((m, i) => {
      const stagger = lesson === 9 ? T[9].stagger : 0;
      const st = tl.start + i * stagger;
      m.silver.style.opacity = "";
      m.gold.style.opacity = "";
      m.gold.style.visibility = "hidden";
      m.silver.style.visibility = "visible";
      setRotor(m.silver, 0, 1);
      setRotor(m.gold, 0, 1);
      m.slot.style.zIndex = String(10 + i);
      m.rippleLayer.style.opacity = "0";
      for (const shine of m.gold.querySelectorAll<HTMLElement>(".medal-shine")) {
        shine.style.opacity = "0";
      }

      if (lesson === 8) {
        const p = (t - T[8].start) / T[8].dur;
        if (p > 0 && p < 1) {
          const sweep = 0.5 - 0.5 * Math.cos(Math.PI * p);
          const waveX = lerp(-105, 495, sweep);
          const centerPct = 50 + ((waveX - m.slotX) / 144.724) * 100;
          if (centerPct > -48 && centerPct < 148) {
            const a0 = (centerPct - 36).toFixed(2);
            const a1 = (centerPct - 16).toFixed(2);
            const a2 = centerPct.toFixed(2);
            const a3 = (centerPct + 16).toFixed(2);
            const a4 = (centerPct + 36).toFixed(2);
            const maskGrad =
              "linear-gradient(114deg, transparent " +
              a0 +
              "%, rgba(0,0,0,0.45) " +
              a1 +
              "%, rgba(0,0,0,1) " +
              a2 +
              "%, rgba(0,0,0,0.45) " +
              a3 +
              "%, transparent " +
              a4 +
              "%)";
            m.rippleDisc.style.webkitMaskImage = maskGrad;
            m.rippleDisc.style.maskImage = maskGrad;
            m.rippleRibbon.style.webkitMaskImage = maskGrad;
            m.rippleRibbon.style.maskImage = maskGrad;
            const s0 = (centerPct - 15).toFixed(2);
            const s1 = (centerPct - 5).toFixed(2);
            const s2 = (centerPct + 2).toFixed(2);
            const s3 = (centerPct + 10).toFixed(2);
            const s4 = (centerPct + 20).toFixed(2);
            const sheenBg =
              "linear-gradient(114deg, transparent " +
              s0 +
              "%, rgba(255,248,226,0.26) " +
              s1 +
              "%, rgba(255,253,245,0.45) " +
              s2 +
              "%, rgba(255,247,220,0.24) " +
              s3 +
              "%, transparent " +
              s4 +
              "%)";
            m.sheenDisc.style.background = sheenBg;
            m.sheenRibbon.style.background = sheenBg;
            m.rippleLayer.style.opacity = "1";
          }
        }
      } else if (lesson === 9) {
        const dur = T[9].dur;
        const p = clamp((t - st) / dur);
        const angle = 360 * easeInOutCubic(p);
        const goldShown = angle >= 270;
        let settle = 1;
        const land = st + dur;
        if (t > land && t < land + T[9].settle) {
          const q = (t - land) / T[9].settle;
          settle = 1 + 0.03 * Math.sin(Math.PI * q);
        }
        if (goldShown) {
          m.gold.style.visibility = "visible";
          m.silver.style.visibility = "hidden";
          setRotor(m.gold, angle >= 360 ? 0 : angle, settle);
        } else {
          setRotor(m.silver, angle, 1);
        }
        const sh = shineAt(t, land + T[9].settle * 0.5, T[9].shine);
        const shine = m.gold.querySelector<HTMLElement>(".medal-shine");
        if (shine) {
          shine.style.opacity = sh.o.toFixed(3);
          shine.style.backgroundPosition = sh.pos.toFixed(2) + "% 0";
        }
      }
    });
  };

  const renderReduced = (t: number) => {
    const p = clamp(t / 400);
    if (copyNode) copyNode.style.opacity = p.toFixed(3);
    skillLabels.forEach((label) => {
      label.style.opacity = "1";
    });
    if (lesson === 7) {
      l7?.renderFrame(0, false);
      return;
    }
    slots.forEach((m) => {
      m.rippleLayer.style.opacity = "0";
      setRotor(m.silver, 0, 1);
      setRotor(m.gold, 0, 1);
      if (lesson === 9) {
        m.silver.style.visibility = p >= 1 ? "hidden" : "visible";
        m.gold.style.visibility = p <= 0 ? "hidden" : "visible";
        m.gold.style.opacity = p.toFixed(3);
      } else {
        m.gold.style.visibility = "hidden";
        m.silver.style.visibility = "visible";
      }
    });
  };

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let startTime: number | null = null;
  let raf = 0;
  const frame = (now: number) => {
    if (startTime === null) startTime = now;
    const current = now - startTime;
    (reduced.matches ? renderReduced : render)(current);
    if (current < (reduced.matches ? 400 : tl.total)) raf = requestAnimationFrame(frame);
  };

  screen.classList.add("ready");
  render(0);
  raf = requestAnimationFrame(frame);
  stage.dataset.medalClosure = String(lesson);
  stage.dataset.medalClosureTotal = String(tl.total);

  return () => cancelAnimationFrame(raf);
}
