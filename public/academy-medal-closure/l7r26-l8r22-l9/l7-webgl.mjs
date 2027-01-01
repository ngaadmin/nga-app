// Lesson 7 WebGL 3D coin-medal renderer (Three.js PBR + studio environment + temporal motion blur)
import * as THREE from "./three.module.js";

const DISC_PTS = [[575.0, 19.0], [555.0, 19.0], [554.0, 20.0], [550.0, 20.0], [541.0, 23.0], [538.0, 25.0], [536.0, 25.0], [519.0, 33.0], [513.0, 35.0], [510.0, 35.0], [509.0, 36.0], [505.0, 36.0], [504.0, 37.0], [488.0, 36.0], [479.0, 33.0], [474.0, 30.0], [472.0, 30.0], [463.0, 25.0], [461.0, 25.0], [459.0, 23.0], [453.0, 21.0], [450.0, 21.0], [446.0, 19.0], [437.0, 19.0], [436.0, 18.0], [434.0, 19.0], [425.0, 19.0], [413.0, 23.0], [403.0, 30.0], [376.0, 58.0], [366.0, 64.0], [357.0, 67.0], [349.0, 67.0], [348.0, 68.0], [314.0, 68.0], [313.0, 69.0], [309.0, 69.0], [308.0, 70.0], [305.0, 70.0], [299.0, 72.0], [297.0, 74.0], [292.0, 76.0], [284.0, 83.0], [278.0, 91.0], [272.0, 103.0], [265.0, 125.0], [255.0, 141.0], [245.0, 151.0], [239.0, 155.0], [222.0, 163.0], [220.0, 163.0], [218.0, 165.0], [211.0, 168.0], [205.0, 172.0], [196.0, 181.0], [190.0, 190.0], [190.0, 192.0], [186.0, 200.0], [186.0, 204.0], [184.0, 209.0], [184.0, 226.0], [185.0, 227.0], [185.0, 235.0], [186.0, 236.0], [186.0, 254.0], [185.0, 255.0], [184.0, 263.0], [180.0, 272.0], [174.0, 281.0], [164.0, 292.0], [155.0, 304.0], [148.0, 317.0], [148.0, 319.0], [146.0, 322.0], [146.0, 326.0], [145.0, 327.0], [145.0, 343.0], [146.0, 344.0], [146.0, 348.0], [152.0, 362.0], [154.0, 364.0], [156.0, 369.0], [163.0, 380.0], [163.0, 382.0], [165.0, 385.0], [168.0, 394.0], [168.0, 399.0], [169.0, 400.0], [169.0, 416.0], [168.0, 417.0], [168.0, 422.0], [160.0, 446.0], [159.0, 454.0], [158.0, 455.0], [158.0, 475.0], [159.0, 476.0], [159.0, 479.0], [164.0, 491.0], [169.0, 498.0], [174.0, 503.0], [191.0, 516.0], [207.0, 533.0], [210.0, 539.0], [213.0, 548.0], [214.0, 555.0], [215.0, 556.0], [215.0, 561.0], [216.0, 562.0], [216.0, 567.0], [217.0, 568.0], [217.0, 575.0], [218.0, 576.0], [220.0, 589.0], [225.0, 600.0], [229.0, 606.0], [238.0, 614.0], [247.0, 619.0], [249.0, 619.0], [255.0, 622.0], [258.0, 622.0], [262.0, 624.0], [273.0, 626.0], [285.0, 630.0], [297.0, 637.0], [303.0, 642.0], [302.0, 645.0], [303.0, 647.0], [315.0, 659.0], [325.0, 674.0], [326.0, 674.0], [335.0, 684.0], [348.0, 693.0], [354.0, 696.0], [360.0, 697.0], [361.0, 698.0], [366.0, 698.0], [367.0, 699.0], [419.0, 699.0], [420.0, 700.0], [429.0, 701.0], [435.0, 704.0], [440.0, 705.0], [450.0, 710.0], [457.0, 715.0], [466.0, 719.0], [477.0, 726.0], [486.0, 729.0], [491.0, 734.0], [494.0, 734.0], [497.0, 731.0], [514.0, 731.0], [521.0, 728.0], [524.0, 728.0], [537.0, 722.0], [539.0, 720.0], [561.0, 709.0], [563.0, 707.0], [575.0, 702.0], [578.0, 702.0], [583.0, 700.0], [589.0, 700.0], [590.0, 699.0], [612.0, 699.0], [613.0, 700.0], [638.0, 699.0], [639.0, 698.0], [644.0, 698.0], [645.0, 697.0], [651.0, 696.0], [666.0, 687.0], [672.0, 681.0], [673.0, 681.0], [673.0, 680.0], [689.0, 663.0], [692.0, 658.0], [699.0, 651.0], [699.0, 650.0], [705.0, 644.0], [706.0, 644.0], [705.0, 642.0], [705.0, 639.0], [724.0, 628.0], [730.0, 626.0], [733.0, 626.0], [737.0, 624.0], [740.0, 624.0], [756.0, 618.0], [762.0, 614.0], [771.0, 605.0], [776.0, 597.0], [776.0, 595.0], [780.0, 586.0], [780.0, 582.0], [782.0, 577.0], [783.0, 565.0], [784.0, 564.0], [785.0, 553.0], [786.0, 552.0], [787.0, 546.0], [791.0, 539.0], [791.0, 537.0], [799.0, 526.0], [829.0, 499.0], [834.0, 492.0], [838.0, 484.0], [840.0, 478.0], [840.0, 474.0], [841.0, 473.0], [841.0, 456.0], [840.0, 455.0], [839.0, 447.0], [837.0, 443.0], [837.0, 440.0], [831.0, 422.0], [831.0, 416.0], [830.0, 415.0], [830.0, 399.0], [831.0, 398.0], [831.0, 393.0], [832.0, 392.0], [832.0, 389.0], [834.0, 383.0], [841.0, 370.0], [843.0, 368.0], [845.0, 363.0], [847.0, 361.0], [851.0, 352.0], [852.0, 346.0], [853.0, 345.0], [853.0, 339.0], [854.0, 338.0], [854.0, 329.0], [853.0, 328.0], [853.0, 323.0], [847.0, 308.0], [839.0, 297.0], [823.0, 279.0], [815.0, 264.0], [815.0, 261.0], [813.0, 256.0], [813.0, 230.0], [814.0, 229.0], [814.0, 218.0], [815.0, 217.0], [815.0, 214.0], [814.0, 213.0], [814.0, 206.0], [813.0, 205.0], [813.0, 201.0], [811.0, 197.0], [811.0, 194.0], [806.0, 184.0], [794.0, 171.0], [785.0, 165.0], [783.0, 165.0], [772.0, 159.0], [765.0, 157.0], [756.0, 152.0], [742.0, 139.0], [739.0, 135.0], [733.0, 123.0], [725.0, 98.0], [721.0, 90.0], [709.0, 77.0], [700.0, 72.0], [694.0, 70.0], [691.0, 70.0], [690.0, 69.0], [686.0, 69.0], [685.0, 68.0], [653.0, 68.0], [652.0, 67.0], [645.0, 67.0], [644.0, 66.0], [640.0, 66.0], [634.0, 64.0], [622.0, 57.0], [589.0, 25.0]];
const RIBBON_PTS = [[179.0, 887.0], [186.0, 886.0], [249.0, 866.0], [320.0, 847.0], [333.0, 877.0], [373.0, 982.0], [429.0, 865.0], [499.0, 724.0], [500.0, 707.0], [577.0, 855.0], [640.0, 982.0], [678.0, 878.0], [691.0, 847.0], [783.0, 871.0], [834.0, 888.0], [789.0, 798.0], [687.0, 606.0], [649.0, 560.0], [355.0, 560.0], [329.0, 593.0], [271.0, 704.0]];

const STAGE_SIZE = 144.724; // 194 * 0.746 CSS px
const SCALE = STAGE_SIZE / 1000;
const W = 390, H = 844;
const FOV = 38;
const CAM_Z = (H / 2) / Math.tan(THREE.MathUtils.degToRad(FOV / 2));

const SLOT_X = [-124, 0, 124]; // 71, 195, 319 relative to 195
const SLOT_Y = 226;            // 422 - (99 + 97)

function clamp(v, a = 0, b = 1) { return Math.min(b, Math.max(a, v)); }

function makeShape(pts, inset = 0) {
  // Compute centroid for slight radial inset so bevelSize preserves exact outer silhouette
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  const shape = new THREE.Shape();
  pts.forEach(([px, py], idx) => {
    let x = (px - 500) * SCALE;
    let y = (500 - py) * SCALE;
    if (inset > 0) {
      const dx = x - (cx - 500) * SCALE;
      const dy = y - (500 - cy) * SCALE;
      const len = Math.hypot(dx, dy) || 1;
      x -= (dx / len) * inset;
      y -= (dy / len) * inset;
    }
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  return shape;
}

function buildCoinGeometry(pts, depth, bevelThickness, bevelSize, bevelSegments) {
  const shape = makeShape(pts, bevelSize * 0.85);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments: 1
  });
  geo.translate(0, 0, -depth / 2);
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  nonIdx.computeVertexNormals();

  const pos = nonIdx.attributes.position;
  const norm = nonIdx.attributes.normal;
  const triCount = pos.count / 3;

  // Separate triangles into front cap (0), back cap (1), and rim/bevel (2)
  const frontTris = [], backTris = [], rimTris = [];
  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const nz = (norm.getZ(i0) + norm.getZ(i0 + 1) + norm.getZ(i0 + 2)) / 3;
    if (nz > 0.96) frontTris.push(t);
    else if (nz < -0.96) backTris.push(t);
    else rimTris.push(t);
  }

  const ordered = [...frontTris, ...backTris, ...rimTris];
  const newPos = new Float32Array(pos.count * 3);
  const newNorm = new Float32Array(pos.count * 3);
  const newUv = new Float32Array(pos.count * 2);

  let outV = 0;
  for (const t of ordered) {
    const isBack = t >= 0 && backTris.includes(t);
    const i0 = t * 3;
    for (let k = 0; k < 3; k++) {
      const src = i0 + k;
      const x = pos.getX(src), y = pos.getY(src), z = pos.getZ(src);
      newPos[outV * 3] = x;
      newPos[outV * 3 + 1] = y;
      newPos[outV * 3 + 2] = z;
      newNorm[outV * 3] = norm.getX(src);
      newNorm[outV * 3 + 1] = norm.getY(src);
      newNorm[outV * 3 + 2] = norm.getZ(src);
      const uRaw = x / STAGE_SIZE + 0.5;
      const vRaw = y / STAGE_SIZE + 0.5;
      newUv[outV * 2] = isBack ? (1 - uRaw) : uRaw;
      newUv[outV * 2 + 1] = vRaw;
      outV++;
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(newPos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(newNorm, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(newUv, 2));
  out.clearGroups();
  out.addGroup(0, frontTris.length * 3, 0);
  out.addGroup(frontTris.length * 3, backTris.length * 3, 1);
  out.addGroup((frontTris.length + backTris.length) * 3, rimTris.length * 3, 2);
  return out;
}

function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xc8d4e6);

  const softbox = (w, h, color, intensity, pos, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    envScene.add(m);
  };

  // High-contrast studio lighting dome so brushed silver rims & faces gleam like real heavy metal
  softbox(30, 14, 0xffffff, 3.0, [0, 15, 6], [Math.PI / 2, 0, 0]);
  softbox(12, 24, 0xfffbf4, 3.2, [-14, 5, 11], [0.15, 0.78, 0]);
  softbox(12, 24, 0xd8e8ff, 2.6, [15, 4, 10], [0.1, -0.82, 0]);
  // Crisp dark navy-slate negative-fill flags for rich sterling-silver specular contrast
  softbox(5.5, 26, 0x16233d, 1.0, [-7.5, 0, 14], [0, 0.35, 0]);
  softbox(5.5, 26, 0x182642, 1.0, [8.5, -1, 13.5], [0, -0.38, 0]);
  softbox(26, 5.0, 0x243659, 1.0, [0, -10, 11], [-0.55, 0, 0]);
  // Soft cool bounce from below
  softbox(28, 20, 0xe8eef8, 1.2, [0, -15, 2], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return rt.texture;
}

// Clamped cubic spline through keyframes (C2 continuous, zero velocity at endpoints)
function makeSpline(xs, ys) {
  const n = xs.length;
  const h = xs.slice(0, -1).map((v, i) => xs[i + 1] - v);
  const lower = Array(n).fill(0), diag = Array(n).fill(0), upper = Array(n).fill(0), rhs = Array(n).fill(0);
  diag[0] = 2 * h[0]; upper[0] = h[0];
  rhs[0] = 6 * (ys[1] - ys[0]) / h[0];
  for (let i = 1; i < n - 1; i++) {
    lower[i] = h[i - 1];
    diag[i] = 2 * (h[i - 1] + h[i]);
    upper[i] = h[i];
    rhs[i] = 6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1]);
  }
  lower[n - 1] = h[n - 2]; diag[n - 1] = 2 * h[n - 2];
  rhs[n - 1] = -6 * (ys[n - 1] - ys[n - 2]) / h[n - 2];
  for (let i = 1; i < n; i++) {
    const f = lower[i] / diag[i - 1];
    diag[i] -= f * upper[i - 1];
    rhs[i] -= f * rhs[i - 1];
  }
  const m = Array(n).fill(0);
  m[n - 1] = rhs[n - 1] / diag[n - 1];
  for (let i = n - 2; i >= 0; i--) m[i] = (rhs[i] - upper[i] * m[i + 1]) / diag[i];
  return p => {
    p = clamp(p);
    if (p <= 0) return ys[0];
    if (p >= 1) return ys[n - 1];
    let k = 0;
    while (k < n - 2 && p > xs[k + 1]) k++;
    const d = h[k];
    const a = (xs[k + 1] - p) / d, b = (p - xs[k]) / d;
    return a * ys[k] + b * ys[k + 1] + ((a * a * a - a) * m[k] + (b * b * b - b) * m[k + 1]) * d * d / 6;
  };
}


// r25: wide, flat, smooth perspective carousel. Screen coordinates, CSS px.
// Each medal follows a true ellipse passing exactly through its own home slot.
// All three share the same centre x, width and horizontal bottom crossing.
// Travel decreases theta: leftward along the top, down around the left,
// left to right along the near bottom, up around the right, then home along the top.
const OVAL = { cx: 195, rx: 164, homeY: 196, bottom: 292 };
const SLOT_SCREEN_X = [71, 195, 319];

const MEDAL_OVALS = SLOT_SCREEN_X.map(x => {
  const c = (x - OVAL.cx) / OVAL.rx;
  const theta = -Math.acos(c);
  const ry = (OVAL.bottom - OVAL.homeY) / (1 - Math.sin(theta));
  return { cx: OVAL.cx, cy: OVAL.bottom - ry, rx: OVAL.rx, ry, theta };
});
const HOME_TH = MEDAL_OVALS.map(o => o.theta);

function ellipsePoint(th, i = 1) {
  const o = MEDAL_OVALS[i];
  return [o.cx + o.rx * Math.cos(th), o.cy + o.ry * Math.sin(th)];
}

function smootherstep(u) {
  u = clamp(u);
  return u * u * u * (u * (u * 6 - 15) + 10);
}

// Smooth acceleration from rest, steady cruise, and smooth deceleration to rest.
function cruise(p, a = 0.12, b = 0.18) {
  p = clamp(p);
  const intEase = u => u ** 6 - 3 * u ** 5 + 2.5 * u ** 4;
  const total = 1 - a * 0.5 - b * 0.5;
  let dist;
  if (p < a) dist = a * intEase(p / a);
  else if (p <= 1 - b) dist = p - a * 0.5;
  else {
    const u = (1 - p) / b;
    dist = total - b * intEase(u);
  }
  return dist / total;
}

function blendWeight(q) {
  const rise = smootherstep(q / 0.10);
  const fall = smootherstep((1 - q) / 0.10);
  return Math.min(rise, fall);
}

function loopPoint(i, q) {
  const th = HOME_TH[i] - q * Math.PI * 2;
  const [x, y] = ellipsePoint(th, i);
  return [x, y, th];
}

function depthAt(y) {
  return clamp((y - OVAL.homeY) / (OVAL.bottom - OVAL.homeY));
}


// Precompute a reduced set of contour points, including the bevel, for edge fitting.
const FIT_POINTS = [...DISC_PTS.filter((_, k) => k % 3 === 0), ...RIBBON_PTS].flatMap(([px, py]) => {
  const x = (px - 500) * SCALE, y = (500 - py) * SCALE;
  return [-8, 8].map(z => new THREE.Vector3(x, y, z));
});

function fitScaleToScreen(x, y, scale, z, rx, ry, rz) {
  const pScale = (CAM_Z - z) / CAM_Z;
  const px = (x - 195) * pScale;
  const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ"));
  const el = matrix.elements;
  const margin = 4;
  let limit = Infinity;
  for (const v of FIT_POINTS) {
    const vx = (el[0] * v.x + el[4] * v.y + el[8] * v.z) * pScale;
    const vz = (el[2] * v.x + el[6] * v.y + el[10] * v.z) * pScale;
    // left projection constraint: worldX * CAM_Z - L * (CAM_Z - worldZ) >= 0
    const L = margin - 195;
    const aL = CAM_Z * vx - L * (-vz);
    const bL = CAM_Z * px - L * (CAM_Z - z);
    if (aL < -1e-8) limit = Math.min(limit, -bL / aL);

    const R = 390 - margin - 195;
    const aR = CAM_Z * vx - R * (-vz);
    const bR = CAM_Z * px - R * (CAM_Z - z);
    if (aR > 1e-8) limit = Math.min(limit, -bR / aR);
  }
  return limit;
}

function smoothMin(a, b, k = 0.04) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function poseAt(i, p) {
  p = clamp(p);
  const q = cruise(p);
  const [x, y, th] = loopPoint(i, q);
  const depth = depthAt(y);
  const sn = Math.sin(th);
  const u = (sn + 1) / 2;       // 0 top, 1 bottom
  const side = Math.cos(th) ** 2;
  const onEllipse = 1 + 0.25 * u - 0.435 * side;
  const w = blendWeight(q);
  const scale = 1 + (onEllipse - 1) * w;

  // Independent carousel depth: near arc in front of the home row,
  // returning far arc behind it. Depth does not depend on visual scale.
  const carouselZ = 160 + 230 * sn - 70 * sn * sn;
  const z = w * carouselZ;

  const o = MEDAL_OVALS[i];
  let tx = o.rx * sn;           // derivative with respect to -theta
  let ty = -o.ry * Math.cos(th);
  const tl2 = Math.hypot(tx, ty) || 1;
  tx /= tl2; ty /= tl2;

  const e = Math.min(smootherstep(q / 0.08), smootherstep((1 - q) / 0.08));
  // Turn slightly more at the ends to show the rim and keep the wider loop inside the screen.
  const c4 = Math.cos(th) ** 4;
  const ry = (-24 * tx * (1 - c4) + 33 * Math.cos(th) ** 3) * e;
  const rx = 8 * ty * e + 8 * depth * e;
  const rz = -4 * tx * e;
  const arx = THREE.MathUtils.degToRad(rx), ary = THREE.MathUtils.degToRad(ry), arz = THREE.MathUtils.degToRad(rz);
  const fitted = p <= 0 || p >= 1 ? scale : smoothMin(scale, fitScaleToScreen(x, y, scale, z, arx, ary, arz));
  return { x, y, scale: fitted, z, rx: arx, ry: ary, rz: arz, depth, q };
}

export { poseAt, ellipsePoint, MEDAL_OVALS };

export async function createL7WebGL(displayCanvas, tl, fronts) {
  const dpr = 2;
  displayCanvas.width = W * dpr;
  displayCanvas.height = H * dpr;
  const ctx2d = displayCanvas.getContext("2d");

  const glCanvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W * dpr, H * dpr, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 10, 4000);
  camera.position.set(0, 0, CAM_Z);
  camera.lookAt(0, 0, 0);

  const envMap = createStudioEnvironment(renderer);
  scene.environment = envMap;

  // Studio 3-point lighting + dynamic specular accent
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc8d4e8, 0.42);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfffdf8, 1.15);
  keyLight.position.set(240, 340, 480);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xc2dcff, 1.05);
  rimLight.position.set(-320, -120, 240);
  scene.add(rimLight);

  const glintLight = new THREE.PointLight(0xffffff, 1.35, 1600, 1.4);
  glintLight.position.set(-160, 340, 560);
  scene.add(glintLight);

  const loader = new THREE.TextureLoader();
  const loadTex = (url, isColor = true) => new Promise((resolve, reject) => {
    loader.load(url, tex => {
      tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      resolve(tex);
    }, undefined, reject);
  });

  const frontDiscFiles = fronts?.discs ?? ["/academy-medal-closure/l7r26-l8r22-l9/silver-front-disc.png", "/academy-medal-closure/l7r26-l8r22-l9/s2-silver-front-disc.png", "/academy-medal-closure/l7r26-l8r22-l9/s3-silver-front-disc.png"];
  const frontRibFiles  = fronts?.ribbons ?? ["/academy-medal-closure/l7r26-l8r22-l9/silver-front-ribbon.png", "/academy-medal-closure/l7r26-l8r22-l9/s2-silver-front-ribbon.png", "/academy-medal-closure/l7r26-l8r22-l9/s3-silver-front-ribbon.png"];
  const bumpFiles      = fronts?.bumps ?? ["/academy-medal-closure/l7r26-l8r22-l9/bump-s1.png", "/academy-medal-closure/l7r26-l8r22-l9/bump-s2.png", "/academy-medal-closure/l7r26-l8r22-l9/bump-s3.png"];

  const [backDiscTex, backRibTex, backBumpTex, frontDiscTexs, frontRibTexs, bumpTexs] = await Promise.all([
    loadTex("/academy-medal-closure/l7r26-l8r22-l9/silver-back-disc.png", true),
    loadTex("/academy-medal-closure/l7r26-l8r22-l9/silver-back-ribbon.png", true),
    loadTex("/academy-medal-closure/l7r26-l8r22-l9/bump-back.png", false),
    Promise.all(frontDiscFiles.map(f => loadTex(f, true))),
    Promise.all(frontRibFiles.map(f => loadTex(f, true))),
    Promise.all(bumpFiles.map(f => loadTex(f, false)))
  ]);

  // Shared chunky coin & ribbon geometries
  const discGeo = buildCoinGeometry(DISC_PTS, 10.6, 2.0, 1.45, 6);
  const ribGeo  = buildCoinGeometry(RIBBON_PTS, 2.2, 0.5, 0.4, 3);

  const discRimMat = new THREE.MeshPhysicalMaterial({
    color: 0xaab8cc,
    metalness: 0.94,
    roughness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.10,
    envMapIntensity: 1.75
  });

  const ribRimMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2cfe0,
    metalness: 0.78,
    roughness: 0.26,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.35
  });

  const backDiscMat = new THREE.MeshPhysicalMaterial({
    map: backDiscTex,
    bumpMap: backBumpTex,
    bumpScale: 0.65,
    metalness: 0.30,
    roughness: 0.22,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.05
  });

  const backRibMat = new THREE.MeshPhysicalMaterial({
    map: backRibTex,
    metalness: 0.24,
    roughness: 0.32,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    envMapIntensity: 0.95
  });

  const medals = [0, 1, 2].map(i => {
    const group = new THREE.Group();
    const frontDiscMat = new THREE.MeshPhysicalMaterial({
      map: frontDiscTexs[i],
      bumpMap: bumpTexs[i],
      bumpScale: 1.15,
      metalness: 0.38,
      roughness: 0.22,
      clearcoat: 0.90,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.15
    });
    const frontRibMat = new THREE.MeshPhysicalMaterial({
      map: frontRibTexs[i],
      metalness: 0.22,
      roughness: 0.32,
      clearcoat: 0.38,
      clearcoatRoughness: 0.20,
      envMapIntensity: 0.95
    });

    const discMesh = new THREE.Mesh(discGeo, [frontDiscMat, backDiscMat, discRimMat]);
    const ribMesh  = new THREE.Mesh(ribGeo,  [frontRibMat,  backRibMat,  ribRimMat]);
    ribMesh.position.z = -3.4;
    group.add(ribMesh);
    group.add(discMesh);
    group.position.set(SLOT_X[i], SLOT_Y, 0);
    scene.add(group);

    return { group };
  });

  function applyTime(t) {
    const gp = clamp(t / tl.total);
    glintLight.position.set(-220 + 440 * gp, 340 + 40 * Math.sin(gp * Math.PI), 620);

    let maxSpeed = 0;
    const poses = [];
    for (let i = 0; i < 3; i++) {
      const st = tl.start + i * tl.stagger;
      const p = clamp((t - st) / tl.dur[i]);
      poses.push(poseAt(i, p));
    }
    // Nearer medals draw over farther ones.
    const order = [0, 1, 2].sort((a, b) => poses[a].z - poses[b].z || a - b);
    order.forEach((i, rank) => { medals[i].group.renderOrder = 10 + rank; });

    for (let i = 0; i < 3; i++) {
      const st = tl.start + i * tl.stagger;
      const p = clamp((t - st) / tl.dur[i]);
      const pose = poses[i];
      const m = medals[i];
      const screenX = pose.x - 195;
      const screenY = 422 - pose.y;
      const pScale = (CAM_Z - pose.z) / CAM_Z;
      m.group.position.set(screenX * pScale, screenY * pScale, pose.z);
      // Compensate the projected size for the independent depth, preserving the medal proportions.
      m.group.scale.setScalar(pose.scale * pScale);
      m.group.rotation.set(pose.rx, pose.ry, pose.rz, "YXZ");
      for (const child of m.group.children) child.renderOrder = m.group.renderOrder;
      m.group.traverse(o => { o.renderOrder = m.group.renderOrder; });

      if (p > 0.002 && p < 0.998) {
        const dt = 8;
        const pa = poseAt(i, clamp((t - dt - st) / tl.dur[i]));
        const pb = poseAt(i, clamp((t + dt - st) / tl.dur[i]));
        const spd = Math.hypot(pb.x - pa.x, pb.y - pa.y) / (2 * dt) * 16.7;
        if (spd > maxSpeed) maxSpeed = spd;
      }

    }
    return maxSpeed;
  }

  function renderFrame(t, allowBlur = true) {
    const spd = applyTime(t);
    ctx2d.clearRect(0, 0, displayCanvas.width, displayCanvas.height);

    // Tasteful photographic shutter motion blur only when moving fast (no discrete ghosts!)
    if (allowBlur && spd > 0.7) {
      const shutter = clamp((spd - 0.7) / 4.5, 0.2, 1) * 3; // up to 3 ms, subtle
      const samples = 7;
      for (let k = 0; k < samples; k++) {
        const offset = ((k / (samples - 1)) - 0.5) * shutter;
        applyTime(Math.max(0, t + offset));
        renderer.render(scene, camera);
        ctx2d.globalAlpha = 1 / (k + 1);
        ctx2d.drawImage(glCanvas, 0, 0);
      }
      ctx2d.globalAlpha = 1;
    } else {
      renderer.render(scene, camera);
      ctx2d.globalAlpha = 1;
      ctx2d.drawImage(glCanvas, 0, 0);
    }
  }

  renderFrame(0, false);
  return { renderFrame };
}
