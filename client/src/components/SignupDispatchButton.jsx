import React, { useEffect, useId, useRef, useState } from "react";
import "./SignupDispatchButton.css";

const SVG_NS = "http://www.w3.org/2000/svg";
const DEG = 180 / Math.PI;

const STAGE = {
  W: 216,
  H: 56,
  P: 500,
  S: 0.72,
  XS: 14,
  PX: 18.5,
  PZ: 24,
  RAIL_Z: 28,
  OUT: 52,
  AIR: 10,
  HOLD: 0.52,
  WIPE: 18,
};

const PASS = {
  w: 20,
  h: 14.5,
  d: 5.4,
  label: { left: 6.4, top: 5.8, w: 11.4, h: 4.5 },
};

const SHUTTLE = {
  b: 28,
  profile: [
    [-34, -5],
    [-34, -31],
    [-31, -34],
    [17, -34],
    [29, -18],
    [34, -15],
    [34, -6],
    [32, -5],
  ],
  wheels: [-21, 20],
  door: { x: -4, y: -29.5, w: 17, h: 23 },
  axle: 0,
  loadX: 4.5,
  loadUp: 7.5,
};

const HOP = { T: 0.32, g: 920 };
const TIP_SPRING = { k: 210, c: 22 };

// Checkmark vertices inside the 20x16 SVG box
const CHECK_PTS = [
  [2.2, 8.6],
  [7.4, 13.8],
  [18.2, 2.2],
];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

let softwareWebGLCache = null;

function isSoftwareRendering() {
  if (softwareWebGLCache !== null) return softwareWebGLCache;
  if (typeof document === "undefined") return true;
  if (document.querySelectorAll("canvas").length >= 6) {
    softwareWebGLCache = false;
    return false;
  }
  softwareWebGLCache = true;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return true;
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(
      (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || ""
    );
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const soft = /swiftshader|llvmpipe|softpipe|microsoft basic render|mesa offscreen/i.test(
      renderer
    );
    softwareWebGLCache = soft;
    return soft;
  } catch {
    return true;
  }
}

class Spring {
  constructor(x = 0, k = 170, c = 26, rest = 0.002) {
    this.x = x;
    this.target = x;
    this.v = 0;
    this.k = k;
    this.c = c;
    this.rest = rest;
  }

  step(dt) {
    this.v += (-this.k * (this.x - this.target) - this.c * this.v) * dt;
    this.x += this.v * dt;
    if (this.resting()) {
      this.x = this.target;
      this.v = 0;
    }
  }

  resting() {
    return (
      Math.abs(this.x - this.target) < this.rest &&
      Math.abs(this.v) < this.rest * 30
    );
  }

  set(x) {
    this.x = x;
    this.target = x;
    this.v = 0;
  }
}

function makeEl(className, cssText = "") {
  const el = document.createElement("span");
  if (className) el.className = className;
  if (cssText) el.style.cssText = cssText;
  return el;
}

function makeSvg(tag, attrs = {}, children = []) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  el.append(...children);
  return el;
}

function tone(colorVar, factor) {
  const pct = Math.round(clamp(factor, 0.25, 1) * 100);
  return `color-mix(in srgb, ${colorVar} ${pct}%, #0c0c0e)`;
}

function cameraTransform(m, K) {
  const rx = mix(-7, -90, m);
  const ry = mix(-9, 0, m);
  const yOff = mix(13.5, 0, m);
  const sc = STAGE.S * K;
  return `translate3d(0,${(yOff * K).toFixed(2)}px,0) rotateX(${rx.toFixed(
    3
  )}deg) rotateY(${ry.toFixed(3)}deg) scale3d(${sc.toFixed(4)},${sc.toFixed(
    4
  )},${sc.toFixed(4)})`;
}

function projectPoint(m, x, y, z) {
  const rx = (mix(-7, -90, m) * Math.PI) / 180;
  const ry = (mix(-9, 0, m) * Math.PI) / 180;
  const yOff = mix(13.5, 0, m);

  const sx = x * STAGE.S;
  const sy = y * STAGE.S;
  const sz = z * STAGE.S;

  const cosY = Math.cos(ry);
  const sinY = Math.sin(ry);
  const x1 = sx * cosY + sz * sinY;
  const y1 = sy;
  const z1 = -sx * sinY + sz * cosY;

  const cosX = Math.cos(rx);
  const sinX = Math.sin(rx);
  const x2 = x1;
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;

  const y3 = y2 + yOff;
  const sc = STAGE.P / (STAGE.P - z2);
  return { x: x2 * sc, y: y3 * sc, scale: sc };
}

function buildRoundedRoute(p0, p1, p2, radius) {
  const v1x = p0[0] - p1[0];
  const v1z = p0[1] - p1[1];
  const d1 = Math.hypot(v1x, v1z) || 1;
  const v2x = p2[0] - p1[0];
  const v2z = p2[1] - p1[1];
  const d2 = Math.hypot(v2x, v2z) || 1;

  const r = Math.min(radius, d1 * 0.48, d2 * 0.48);
  const a = [p1[0] + (v1x / d1) * r, p1[1] + (v1z / d1) * r];
  const b = [p1[0] + (v2x / d2) * r, p1[1] + (v2z / d2) * r];

  const pts = [p0];
  const arcSteps = 18;
  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const mt = 1 - t;
    const x = mt * mt * a[0] + 2 * mt * t * p1[0] + t * t * b[0];
    const z = mt * mt * a[1] + 2 * mt * t * p1[1] + t * t * b[1];
    pts.push([x, z]);
  }
  pts.push(p2);

  const dist = [0];
  for (let i = 1; i < pts.length; i++) {
    dist.push(
      dist[i - 1] +
        Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    );
  }
  return { pts, dist, total: dist[dist.length - 1] };
}

function sampleRoute(route, s) {
  const u = clamp(s, 0, route.total);
  const { pts, dist } = route;
  let i = 0;
  while (i < dist.length - 2 && dist[i + 1] < u) i++;
  const segLen = dist[i + 1] - dist[i] || 1;
  const t = clamp((u - dist[i]) / segLen);
  const x = mix(pts[i][0], pts[i + 1][0], t);
  const z = mix(pts[i][1], pts[i + 1][1], t);
  const heading =
    Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]) * DEG;
  return { x, z, heading };
}

function sliceRoute(route, s) {
  const u = clamp(s, 0, route.total);
  const out = [route.pts[0]];
  for (let i = 1; i < route.pts.length; i++) {
    if (route.dist[i] <= u) {
      out.push(route.pts[i]);
    } else {
      const prevD = route.dist[i - 1];
      const seg = route.dist[i] - prevD || 1;
      const t = clamp((u - prevD) / seg);
      out.push([
        mix(route.pts[i - 1][0], route.pts[i][0], t),
        mix(route.pts[i - 1][1], route.pts[i][1], t),
      ]);
      break;
    }
  }
  return out;
}

function computeHop(time, targetUp) {
  const t = clamp(time, 0, HOP.T);
  const v0 = (targetUp + (HOP.g * HOP.T * HOP.T) / 2) / HOP.T;
  const up = Math.max(0, v0 * t - (HOP.g * t * t) / 2);
  const across = clamp((t / HOP.T - 0.14) / 0.86);
  const tilt = -12 * Math.sin((Math.PI * t) / HOP.T);
  return { up, across, tilt };
}

function createBox(parent, { x = 0, y = 0, z = 0, sx, sy, sz, color, skip = [] }) {
  const light = { top: 1, front: 0.92, back: 0.62, bow: 0.76, stern: 0.88, bottom: 0.42 };
  const faces = {};
  const add = (name, w, h, turn) => {
    if (skip.includes(name)) return;
    const face = makeEl(
      "vx-dp-face",
      `width:${w}px;height:${h}px;margin:${(-h / 2).toFixed(2)}px 0 0 ${(-w / 2).toFixed(
        2
      )}px;transform:translate3d(${x}px,${y}px,${z}px) ${turn};background:${tone(
        color,
        light[name]
      )}`
    );
    parent.append(face);
    faces[name] = face;
  };
  add("front", sx, sy, `translateZ(${sz / 2}px)`);
  add("back", sx, sy, `rotateY(180deg) translateZ(${sz / 2}px)`);
  add("bow", sz, sy, `rotateY(90deg) translateZ(${sx / 2}px)`);
  add("stern", sz, sy, `rotateY(-90deg) translateZ(${sx / 2}px)`);
  add("top", sx, sz, `rotateX(90deg) translateZ(${sy / 2}px)`);
  add("bottom", sx, sz, `rotateX(-90deg) translateZ(${sy / 2}px)`);
  return faces;
}

/**
 * 3D Voxa Member Pass / Workspace Keycard.
 * Archival paper slab with vermilion header stripe, yellow verified chip,
 * and ink nameplate strip where the button label shrinks and lands.
 */
function buildMemberPass() {
  const root = makeEl("vx-dp-pass");
  const body = makeEl("vx-dp-group");
  const shadow = makeEl(
    "vx-dp-pass-shadow",
    `width:26px;height:14px;margin:-7px 0 0 -13px;transform:translate3d(2px,-0.3px,1px) rotateX(90deg)`
  );

  const faces = createBox(body, {
    y: -PASS.h / 2,
    sx: PASS.w,
    sy: PASS.h,
    sz: PASS.d,
    color: "var(--vx-dp-pass)",
    skip: ["bottom"],
  });

  if (faces.top) {
    faces.top.style.background = "var(--vx-dp-stripe)";
  }

  if (faces.front) {
    faces.front.style.boxShadow = "inset 0 0 0 0.7px rgba(12,12,14,0.45)";
    faces.front.append(
      makeEl("vx-dp-pass-band"),
      makeEl("vx-dp-pass-chip"),
      makeEl(
        "vx-dp-pass-label",
        `left:${PASS.label.left}px;top:${PASS.label.top}px;width:${PASS.label.w}px;height:${PASS.label.h}px`
      )
    );
  }

  if (faces.back) {
    faces.back.append(makeEl("vx-dp-pass-band"));
  }

  root.append(shadow, body);

  return {
    el: root,
    set({ x = 0, z = 0, up = 0, heading = 0, tilt = 0, scale = 1, shade = 1 }) {
      root.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(
        2
      )}px) rotateY(${(-heading).toFixed(2)}deg)`;
      body.style.transform = `translateY(${(-up).toFixed(2)}px) rotateZ(${tilt.toFixed(
        2
      )}deg) scale3d(${scale.toFixed(4)},${scale.toFixed(4)},${scale.toFixed(4)})`;
      shadow.style.opacity = (
        shade *
        Math.min(1, scale) *
        Math.max(0.22, 1 - up / 36)
      ).toFixed(3);
    },
  };
}

/**
 * 3D Voxa Studio Shuttle / Team Express Pod.
 * Extruded archival-paper faceted hull, obsidian cockpit visor, vermilion racing stripe,
 * sliding cabin portal door, glowing studio beacon, and spinning wheels.
 */
function buildStudioShuttle() {
  const root = makeEl("vx-dp-shuttle");
  const body = makeEl("vx-dp-group");
  const B = SHUTTLE.b;
  const halfB = B / 2;

  const shadow = makeEl(
    "vx-dp-shuttle-shadow",
    `width:86px;height:36px;margin:-18px 0 0 -43px;transform:translate3d(2px,-0.3px,0) rotateX(90deg)`
  );

  // Extruded hull ribbon planes around the 8-point studio profile
  const profile = SHUTTLE.profile;
  const keyLight = { x: -0.35, y: -0.84, z: 0.41 };
  const hullPlanes = [];

  for (let i = 0; i < profile.length; i++) {
    const a = profile[i];
    const b = profile[(i + 1) % profile.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy);
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const ang = Math.atan2(dy, dx) * DEG;

    // Outward normal for clockwise polygon with Y down
    const nx = dy / len;
    const ny = -dx / len;
    const ndotl = clamp(0.62 + 0.38 * (nx * keyLight.x + ny * keyLight.y), 0.38, 1);

    const isWindshield = i === 3;
    const isRoof = i === 2;
    const bg = isWindshield
      ? "linear-gradient(125deg, #252630 0%, #15151b 55%, #1d1e26 100%)"
      : tone("var(--vx-dp-shuttle)", isRoof ? 1 : ndotl);

    const plane = makeEl(
      "vx-dp-plane",
      `width:${(len + 0.6).toFixed(2)}px;height:${B}px;margin:${(-B / 2).toFixed(
        2
      )}px 0 0 ${(-(len + 0.6) / 2).toFixed(
        2
      )}px;transform:translate3d(${mx.toFixed(2)}px,${my.toFixed(
        2
      )}px,0) rotateZ(${ang.toFixed(2)}deg) rotateX(90deg);background:${bg}`
    );

    if (isWindshield) {
      const glint = makeEl(
        "vx-dp-plane",
        `left:4px;top:3px;width:5px;height:${B - 6}px;background:rgba(250,244,236,0.16);border-radius:1px`
      );
      plane.append(glint);
    }

    if (isRoof) {
      // Vermilion center studio racing stripe on the roof (looks awesome from top-down!)
      const roofStripe = makeEl(
        "vx-dp-plane",
        `left:3px;right:4px;top:${(B / 2 - 2.4).toFixed(2)}px;height:4.8px;background:var(--vx-dp-stripe);border-radius:1px`
      );
      plane.append(roofStripe);
    }

    body.append(plane);
    hullPlanes.push(plane);
  }

  // Build crisp SVG side walls (flat leaves so Firefox/Safari/Chrome render identically)
  const polyPath =
    profile.map(([x, y], idx) => `${idx ? "L" : "M"}${x} ${y}`).join(" ") + " Z";
  const d = SHUTTLE.door;
  const doorHole = `M${d.x} ${d.y} L${d.x} ${d.y + d.h} L${d.x + d.w} ${
    d.y + d.h
  } L${d.x + d.w} ${d.y} Z`;

  const makeSideSvg = (isFront) => {
    const fillTone = isFront
      ? tone("var(--vx-dp-shuttle)", 0.91)
      : tone("var(--vx-dp-shuttle)", 0.65);

    const children = [
      // Hull silhouette (with real doorway cutout on front side)
      makeSvg("path", {
        d: isFront ? `${polyPath} ${doorHole}` : polyPath,
        "fill-rule": "evenodd",
        fill: fillTone,
        stroke: "rgba(12,12,14,0.35)",
        "stroke-width": "0.8",
      }),
      // Vermilion lower studio stripe (split around doorway on front side)
      ...(isFront
        ? [
            makeSvg("rect", {
              x: -33.5,
              y: -12.2,
              width: 29.2,
              height: 3.3,
              fill: "var(--vx-dp-stripe)",
            }),
            makeSvg("rect", {
              x: 13.3,
              y: -12.2,
              width: 20.2,
              height: 3.3,
              fill: "var(--vx-dp-stripe)",
            }),
          ]
        : [
            makeSvg("rect", {
              x: -33.5,
              y: -12.2,
              width: 67,
              height: 3.3,
              fill: "var(--vx-dp-stripe)",
            }),
          ]),
      // Rear cabin panoramic window
      makeSvg("rect", {
        x: -28.5,
        y: -27.5,
        width: 19.5,
        height: 8.5,
        rx: 1.5,
        fill: "#17171d",
      }),
      // Front cockpit angled window
      makeSvg("polygon", {
        points: "16,-29.2 18.8,-29.2 26.2,-18.8 16,-18.8",
        fill: "#17171d",
      }),
      // Diagonal glass glint on cockpit window
      makeSvg("polygon", {
        points: "17.4,-29.2 19.3,-29.2 16,-24.6 16,-26.8",
        fill: "rgba(250,244,236,0.22)",
      }),
    ];

    const svg = makeSvg(
      "svg",
      {
        class: "vx-dp-side-svg",
        viewBox: "-35 -36 72 34",
        width: "72",
        height: "34",
      },
      children
    );
    svg.style.cssText = `width:72px;height:34px;left:-35px;top:-36px;transform:translateZ(${
      isFront ? halfB : -halfB
    }px)`;
    return svg;
  };

  const frontWall = makeSideSvg(true);
  const backWall = makeSideSvg(false);

  // Dark lit cabin interior visible behind the open sliding door
  const cabinBack = makeEl(
    "vx-dp-cabin-glow",
    `width:${d.w + 4}px;height:${d.h + 2}px;left:${d.x - 2}px;top:${
      d.y - 1
    }px;transform:translateZ(2px)`
  );

  // Sliding portal door in front of the doorway opening
  const doorEl = makeEl(
    "vx-dp-door",
    `width:${d.w}px;height:${d.h}px;left:${d.x}px;top:${d.y}px;transform:translateZ(${(
      halfB + 0.7
    ).toFixed(2)}px)`
  );
  doorEl.append(
    makeEl("vx-dp-door-window"),
    makeEl("vx-dp-door-stripe"),
    makeEl("vx-dp-door-handle")
  );

  // Roof live-studio beacon bar (pulses yellow while boarding, turns green when live)
  const beaconEl = makeEl(
    "vx-dp-beacon",
    `width:11px;height:4.5px;margin:-2.25px 0 0 -5.5px;transform:translate3d(-3px,-35.2px,0) rotateX(90deg)`
  );

  // Front yellow headlight & rear vermilion tail bar
  const headlight = makeEl(
    "vx-dp-headlight",
    `width:16px;height:3.6px;margin:-1.8px 0 0 -8px;transform:translate3d(34.3px,-10.5px,0) rotateY(90deg)`
  );
  const taillight = makeEl(
    "vx-dp-taillight",
    `width:16px;height:3.4px;margin:-1.7px 0 0 -8px;transform:translate3d(-34.3px,-11px,0) rotateY(-90deg)`
  );

  body.append(cabinBack, backWall, frontWall, doorEl, beaconEl, headlight, taillight);

  // Four wheels (two visible on front side, two on far side)
  const wheelEls = [];
  for (const wx of SHUTTLE.wheels) {
    for (const side of [1, -1]) {
      const wrap = makeEl(
        "vx-dp-wheel-wrap",
        `transform:translate3d(${wx}px,-6.2px,${(side * (halfB - 1.2)).toFixed(2)}px)`
      );
      const wheel = makeEl(
        "vx-dp-wheel",
        `width:12.4px;height:12.4px;margin:-6.2px 0 0 -6.2px`
      );
      wrap.append(wheel);
      body.append(wrap);
      wheelEls.push(wheel);
    }
  }

  root.append(shadow, body);

  return {
    el: root,
    set({ x = 0, z = 0, heading = 0, pitch = 0, lift = 0, way = 0, door = 0, live = false, flat = false }) {
      root.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(
        2
      )}px) rotateY(${(-heading).toFixed(2)}deg)`;
      body.style.transform = `translateY(${lift.toFixed(2)}px) rotateZ(${pitch.toFixed(
        2
      )}deg)`;
      doorEl.style.transform = `translate3d(${(-door * 16.5).toFixed(2)}px,0,${(
        halfB + (door > 0.02 ? 1.4 : 0.6)
      ).toFixed(2)}px)`;
      beaconEl.setAttribute("data-live", live ? "true" : "false");

      // Hide side walls when strictly overhead so they don't alias as 1px hairlines
      const sideVis = flat ? "hidden" : "visible";
      frontWall.style.visibility = sideVis;
      backWall.style.visibility = sideVis;
      doorEl.style.visibility = sideVis;

      const spin = (way * 10.5).toFixed(1);
      for (const w of wheelEls) {
        w.style.transform = `rotateZ(${spin}deg)`;
      }
    },
  };
}

function createDispatchScene(parts, hooks) {
  const { control, body, pane, plate, label, check, text } = parts;

  const world = makeEl("vx-dp-world");
  const grid = makeEl(
    "vx-dp-grid",
    `width:2600px;height:1600px;margin:-800px 0 0 -1300px;transform:translate3d(0,0.4px,0) rotateX(90deg)`
  );
  const rail = makeEl(
    "vx-dp-rail",
    `width:3600px;height:3px;margin:-1.5px 0 0 -1800px;transform:translate3d(0,0,${STAGE.RAIL_Z}px) rotateX(90deg)`
  );

  const trailPath = makeSvg("path");
  const trailSvg = makeSvg("svg", { class: "vx-dp-trail" }, [trailPath]);

  const shuttle = buildStudioShuttle();
  const pass = buildMemberPass();

  world.append(grid, rail, shuttle.el, pass.el);
  pane.append(trailSvg, world);

  // Tactile pointer springs (real time)
  const press = new Spring(0, 420, 30);
  const gx = new Spring(0, 120, 20);
  const gy = new Spring(0, 120, 20);
  const ga = new Spring(0, 90, 18);
  const baseSprings = [press, gx, gy, ga];

  // Scene springs
  const F = {
    gate: new Spring(0, 155, 21, 0.05),
    pass: new Spring(0, 175, 20, 0.001),
    sx: new Spring(STAGE.XS - 240, 95, 17.5, 0.05),
    door: new Spring(0, 260, 28, 0.001),
    lift: new Spring(0, 300, 15, 0.01),
    cam: new Spring(0, 42, 11.4, 0.0004),
    pull: new Spring(0, 82, 16.5, 0.0004),
    text: new Spring(0, 130, 21, 0.001),
    pitch: new Spring(0, 260, 15, 0.01),
    heading: new Spring(0, 110, 15, 0.02),
  };
  const sceneSprings = Object.values(F);

  const pointer = { inside: false, down: false, x: 0, y: 0 };
  const tip = { free: false, x: 0, z: 0, vx: 0, vz: 0, d0: 1 };

  let geo = null;
  let phase = "idle"; // idle | approach | hop | loaded | drive | done
  let open = false;
  let cleared = false; // true once API signup succeeds
  let finished = false;
  let stageOpen = false;
  let waitTime = 0;
  let hopTime = 0;
  let hoverClock = 0;
  let u = 0;
  let uv = 0;
  let vGoal = 0;
  let vLast = 0;
  let acc = 0;
  let way = 0;
  let held = 0;
  let settledSent = false;

  const P0 = [STAGE.XS, 0];
  const P1 = [STAGE.XS + 18, 0];

  const rewind = () => {
    phase = "idle";
    open = false;
    cleared = false;
    finished = false;
    settledSent = false;
    waitTime = 0;
    hopTime = 0;
    hoverClock = 0;
    u = 0;
    uv = 0;
    vGoal = 0;
    vLast = 0;
    acc = 0;
    held = 0;
    Object.assign(tip, { free: false, x: 0, z: 0, vx: 0, vz: 0, d0: 1 });
    for (const s of sceneSprings) {
      s.set(s === F.sx ? (geo ? geo.xOut : STAGE.XS - 240) : 0);
    }
    control.removeAttribute("data-vx-scene");
    control.removeAttribute("data-vx-stage-open");
    stageOpen = false;
    hooks.onRewind?.();
  };

  function measure() {
    const W = body.offsetWidth;
    const H = body.offsetHeight;
    if (!W || !H) return;

    const gateAlreadyOut = !!geo && open && Math.abs(F.gate.x - (geo.W + 20)) < 1;
    const K = Math.max(0.25, Math.min(H / STAGE.H, W / STAGE.W));
    const hx = W / 2 / K / STAGE.S;
    const hz = H / 2 / K / STAGE.S;

    // Departure ray exits cleanly through the upper-right edge
    const dx = 210;
    const dz = -118;
    const run = Math.min((-(hz + STAGE.OUT) - P1[1]) / dz, (hx + STAGE.OUT + 6 - P1[0]) / dx);
    const p2 = [P1[0] + dx * run, P1[1] + dz * run];
    const route = buildRoundedRoute(P0, P1, p2, 42);

    let uTip = route.total;
    for (let s = 0; s < route.total; s += 0.5) {
      const q = sampleRoute(route, s);
      if (Math.abs(q.z) > hz - STAGE.AIR || Math.abs(q.x) > hx - STAGE.AIR) {
        uTip = s;
        break;
      }
    }

    // Measure exact checkmark position inside the button
    const cx = check.offsetLeft - W / 2;
    const cy = check.offsetTop - H / 2;
    const checkWorld = CHECK_PTS.map(([px, py]) => [
      (cx + px) / K / STAGE.S,
      (cy + py) / K / STAGE.S,
    ]);

    // Project the 3D Member Pass nameplate target so the label shrinks directly into it
    const lbl = PASS.label;
    const stickerProj = projectPoint(
      0,
      STAGE.PX - PASS.w / 2 + lbl.left + lbl.w / 2,
      -(PASS.h - lbl.top - lbl.h / 2),
      STAGE.PZ + PASS.d / 2
    );

    const xOut = STAGE.XS - Math.max(220, W / 2 / K / STAGE.S + 90);
    geo = {
      W,
      H,
      K,
      route,
      lOut: Math.max(10, route.total - 6),
      uTip,
      xOut,
      check: checkWorld,
      stroke: 2.7 / K,
      textW: text.offsetWidth || 160,
      sticker: { x: stickerProj.x * K, y: stickerProj.y * K },
      labelScale: (lbl.w * stickerProj.scale * K) / Math.max(1, label.offsetWidth),
    };

    pane.style.perspective = `${(STAGE.P * K).toFixed(2)}px`;
    trailSvg.setAttribute(
      "viewBox",
      `${(-W / 2 / K).toFixed(3)} ${(-H / 2 / K).toFixed(3)} ${(W / K).toFixed(3)} ${(
        H / K
      ).toFixed(3)}`
    );
    trailSvg.setAttribute("width", String(W));
    trailSvg.setAttribute("height", String(H));

    if (phase === "idle" && !open) {
      F.sx.set(geo.xOut);
    }
    if (gateAlreadyOut) {
      F.gate.set(geo.W + 20);
    }
    if (tip.free && Math.hypot(tip.vx, tip.vz) === 0) {
      tip.x = geo.check[2][0];
      tip.z = geo.check[2][1];
    }
    draw();
  }

  function step(dt) {
    for (const s of baseSprings) s.step(dt);
    const baseAwake = baseSprings.some((s) => !s.resting());
    if (!geo) return baseAwake;

    let awake = false;
    const ph = phase;

    F.gate.target = open ? geo.W + 20 : 0;

    if (open && (ph === "idle" || ph === "approach")) {
      waitTime += dt;
      if (waitTime > 0.04) F.pass.target = 1;
      if (ph === "idle" && waitTime > 0.12) phase = "approach";
      if (ph === "approach") {
        F.sx.target = STAGE.XS;
        if (F.sx.x > STAGE.XS - 50) F.door.target = 1;

        const arrived =
          F.sx.x > STAGE.XS - 4 &&
          Math.abs(F.sx.v) < 55 &&
          F.pass.x > 0.92 &&
          F.door.x > 0.9;

        if (arrived) {
          if (cleared) {
            phase = "hop";
            hopTime = 0;
          } else {
            // Gently hover while awaiting slow signup API response
            hoverClock += dt;
            awake = true;
          }
        }
      }
    } else if (
      !open &&
      ph !== "done" &&
      ph !== "hop" &&
      ph !== "loaded" &&
      ph !== "drive"
    ) {
      // Smoothly rewind on signup error
      F.pass.target = 0;
      F.sx.target = geo.xOut;
      F.door.target = 0;
    }

    if (ph === "hop") {
      hopTime += dt;
      if (hopTime > 0.18) F.cam.target = 1;
      if (hopTime >= HOP.T) {
        phase = "loaded";
        // Suspension dip as the pass lands inside the cabin
        F.lift.v += 58;
        F.door.target = 0;
      }
    } else if (ph === "loaded" && F.cam.x > 0.42 && F.door.x < 0.05) {
      phase = "drive";
      vGoal = 460;
    } else if (ph === "drive") {
      if (!tip.free && u > geo.uTip) {
        const h = sampleRoute(geo.route, u);
        const rad = h.heading / DEG;
        Object.assign(tip, {
          free: true,
          x: h.x,
          z: h.z,
          vx: Math.cos(rad) * uv,
          vz: Math.sin(rad) * uv,
          d0: Math.hypot(h.x - geo.check[2][0], h.z - geo.check[2][1]) || 1,
        });
        F.pull.target = 1;
      }
      if (u > geo.lOut) {
        phase = "done";
        vGoal = 0;
        uv = 0;
        if (!finished) {
          finished = true;
          hooks.onDone?.();
        }
      }
    }

    // Free trail tip springs onto the upper-right point of the checkmark
    if (tip.free) {
      const [zx, zz] = geo.check[2];
      tip.vx += (-TIP_SPRING.k * (tip.x - zx) - TIP_SPRING.c * tip.vx) * dt;
      tip.vz += (-TIP_SPRING.k * (tip.z - zz) - TIP_SPRING.c * tip.vz) * dt;
      tip.x += tip.vx * dt;
      tip.z += tip.vz * dt;
      const dist = Math.hypot(tip.x - zx, tip.z - zz);
      if (dist < 0.03 && Math.hypot(tip.vx, tip.vz) < 0.6) {
        Object.assign(tip, { x: zx, z: zz, vx: 0, vz: 0 });
      } else {
        awake = true;
      }
      if (
        dist < tip.d0 * 0.24 &&
        (tip.x - zx) * tip.vx + (tip.z - zz) * tip.vz < 0
      ) {
        F.text.target = 1;
      }
    }

    // Completed rewind once gate covers the stage
    if (!open && ph !== "idle" && F.gate.x < 2 && F.pass.x < 0.02) {
      rewind();
    }

    uv += (vGoal - uv) * 4.4 * dt;
    u = Math.max(0, u + uv * dt);
    const speed = F.sx.v + uv;
    acc += ((speed - vLast) / dt - acc) * Math.min(1, 30 * dt);
    vLast = speed;
    way += speed * dt;
    F.pitch.target = clamp(-acc * 0.0028, -2.6, 2.6);
    F.heading.target = u > 0 ? sampleRoute(geo.route, u + SHUTTLE.axle).heading : 0;

    if (phase !== "idle" && phase !== "done") awake = true;
    for (const s of sceneSprings) {
      s.step(dt);
      if (!s.resting()) awake = true;
    }
    if (Math.abs(uv) > 0.5) awake = true;

    if (phase === "done" && !awake && !settledSent) {
      held += dt;
      awake = true;
      if (held >= STAGE.HOLD) {
        settledSent = true;
        hooks.onSettled?.();
      }
    }

    return awake || baseAwake;
  }

  function getTrailWorldPoints() {
    if (!tip.free && u <= 0.5) return [];
    if (!tip.free && F.pull.target === 0) {
      return sliceRoute(geo.route, Math.min(u, geo.route.total));
    }
    const here = sampleRoute(geo.route, u);
    const head = tip.free ? [tip.x, tip.z] : [here.x, here.z];
    const z = F.pull.x;
    const towards = (a, b) => [mix(a[0], b[0], z), mix(a[1], b[1], z)];
    return buildRoundedRoute(
      towards(P0, geo.check[0]),
      towards(P1, geo.check[1]),
      head,
      Math.max(0.6, mix(42, 0.6, z))
    ).pts;
  }

  function draw() {
    const cs = control.style;
    cs.setProperty("--vx-dp-press", press.x.toFixed(4));
    cs.setProperty("--vx-dp-gx", gx.x.toFixed(4));
    cs.setProperty("--vx-dp-gy", gy.x.toFixed(4));
    cs.setProperty("--vx-dp-ga", ga.x.toFixed(4));

    if (!geo) return;

    const m = F.cam.x;
    const back = sampleRoute(geo.route, u);
    const heading = F.heading.x;
    const rad = heading / DEG;
    const cx = back.x + (F.sx.x - STAGE.XS);
    const cz = back.z;

    world.style.transform = cameraTransform(m, geo.K);
    rail.style.transform = `translate3d(0,0,${mix(STAGE.RAIL_Z, 0, clamp(m)).toFixed(
      2
    )}px) rotateX(90deg)`;
    rail.style.opacity = clamp(1 - m * 0.65).toFixed(3);
    grid.style.opacity = clamp(0.65 - m * 0.35).toFixed(3);

    shuttle.el.style.visibility = phase !== "done" ? "visible" : "hidden";
    if (phase !== "done") {
      shuttle.set({
        x: cx,
        z: cz,
        heading,
        pitch: F.pitch.x,
        lift: F.lift.x,
        way,
        door: clamp(F.door.x),
        live: phase === "loaded" || phase === "drive",
        flat: m > 0.985,
      });
    }

    // Member Pass placement: waiting/hovering -> parabolic hop -> inside cabin
    const p = F.pass.x;
    let passVisible = false;
    if (phase === "hop") {
      const h = computeHop(hopTime, SHUTTLE.loadUp);
      passVisible = true;
      pass.set({
        x: STAGE.PX,
        z: STAGE.PZ * (1 - h.across),
        up: h.up,
        tilt: h.tilt,
        scale: 1,
      });
    } else if (phase === "loaded" || phase === "drive") {
      passVisible = F.door.x > 0.03;
      if (passVisible) {
        pass.set({
          x: cx + Math.cos(rad) * SHUTTLE.loadX,
          z: cz + Math.sin(rad) * SHUTTLE.loadX,
          up: SHUTTLE.loadUp - F.lift.x,
          heading,
          tilt: F.pitch.x,
          scale: 1,
          shade: 0,
        });
      }
    } else {
      passVisible = phase !== "done" && p > 0.01;
      if (passVisible) {
        const idleBob = hoverClock > 0 ? Math.sin(hoverClock * 6.5) * 1.4 + 1.4 : 0;
        pass.set({
          x: STAGE.PX,
          z: STAGE.PZ,
          up: idleBob,
          scale: Math.max(0, p),
        });
      }
    }
    pass.el.style.visibility = passVisible ? "visible" : "hidden";

    // Project continuous vector trail into screen space
    const trailPts = getTrailWorldPoints().map(([x, z]) => projectPoint(m, x, 0, z));
    let dStr = "";
    for (let i = 0; i < trailPts.length; i++) {
      dStr += `${i ? "L" : "M"}${trailPts[i].x.toFixed(3)} ${trailPts[i].y.toFixed(3)}`;
    }
    trailPath.setAttribute("d", trailPts.length > 1 ? dStr : "");
    const endScale = trailPts.length ? trailPts[trailPts.length - 1].scale : STAGE.S;
    const slant = 0.55 + 0.45 * Math.sin((Math.PI / 2) * m);
    trailPath.setAttribute(
      "stroke-width",
      ((mix(2.4, geo.stroke, clamp(F.pull.x)) / STAGE.S) * endScale * slant).toFixed(3)
    );

    // Slide the vermilion gate
    plate.style.transform = `translateX(${F.gate.x.toFixed(2)}px)`;
    const shouldStageOpen = open || F.gate.x > 0.01;
    if (shouldStageOpen !== stageOpen) {
      stageOpen = shouldStageOpen;
      control.toggleAttribute("data-vx-stage-open", stageOpen);
    }

    // Shrink the button label cleanly onto the 3D Member Pass nameplate
    const q = clamp(p);
    const lx = mix(Math.min(F.gate.x, 5) * (1 - q), geo.sticker.x, q);
    const ly = geo.sticker.y * q;
    label.style.transform = `translate(${lx.toFixed(2)}px,${ly.toFixed(2)}px) scale(${mix(
      1,
      geo.labelScale,
      q
    ).toFixed(4)})`;
    label.style.opacity = clamp((0.96 - p) / 0.28).toFixed(3);

    // Wipe the confirmation text in from the checkmark tip
    const t = clamp(F.text.x);
    const edge = t * (geo.textW + STAGE.WIPE);
    const mask =
      t >= 1
        ? "none"
        : `linear-gradient(90deg, #000 ${(edge - STAGE.WIPE).toFixed(
            2
          )}px, transparent ${edge.toFixed(2)}px)`;
    text.style.opacity = clamp(t * 4).toFixed(3);
    text.style.maskImage = mask;
    text.style.setProperty("-webkit-mask-image", mask);
    text.style.transform =
      t >= 1 ? "none" : `translateX(${(-(1 - t) * 4).toFixed(2)}px)`;
  }

  // Fixed-timestep 240Hz physics loop; sleeps automatically when all springs rest
  const DT = 1 / 240;
  let raf = 0;
  let last = 0;
  let accTime = 0;
  let destroyed = false;

  const frame = (now) => {
    raf = 0;
    if (destroyed) return;
    accTime += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    let awake = true;
    while (accTime >= DT) {
      awake = step(DT);
      accTime -= DT;
    }
    if (accTime > 1e-5) {
      awake = step(accTime);
      accTime = 0;
    }
    draw();
    if (awake && !raf && !destroyed) {
      raf = requestAnimationFrame(frame);
    }
  };

  const wake = () => {
    if (raf || destroyed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const feel = () => {
    press.target = pointer.down && !open && !finished ? 1 : 0;
    ga.target = pointer.inside && !open && !finished ? 1 : 0;
    gx.target = pointer.x;
    gy.target = pointer.y;
    wake();
  };

  let rect = null;
  const updatePointer = (e, fresh) => {
    if (fresh || !rect) rect = control.getBoundingClientRect();
    pointer.x = clamp(((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1, -1, 1);
    pointer.y = clamp(((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1, -1, 1);
  };

  const onHover = (e) => {
    if (e.pointerType !== "mouse") return;
    updatePointer(e, !pointer.inside);
    pointer.inside = true;
    feel();
  };
  const onLeave = () => {
    pointer.inside = false;
    pointer.x = 0;
    pointer.y = 0;
    pointer.down = false;
    feel();
  };
  const onDown = (e) => {
    pointer.down = true;
    updatePointer(e, true);
    feel();
  };
  const onRelease = () => {
    pointer.down = false;
    feel();
  };

  const listeners = [
    ["pointerenter", onHover],
    ["pointermove", onHover],
    ["pointerleave", onLeave],
    ["pointerdown", onDown],
    ["pointerup", onRelease],
    ["pointercancel", onRelease],
    ["blur", onRelease],
  ];
  for (const [evt, fn] of listeners) {
    control.addEventListener(evt, fn, { passive: true });
  }

  measure();
  draw();

  return {
    start() {
      if (!geo) measure();
      if (!geo) return false;
      if (phase === "hop" || phase === "loaded" || phase === "drive" || phase === "done") {
        return true;
      }
      open = true;
      control.setAttribute("data-vx-scene", "");
      control.setAttribute("data-vx-stage-open", "");
      stageOpen = true;
      feel();
      wake();
      return true;
    },
    succeed() {
      if (!open && phase === "idle") {
        if (!this.start()) return false;
      }
      cleared = true;
      wake();
      return true;
    },
    cancel() {
      if (phase === "hop" || phase === "loaded" || phase === "drive" || phase === "done") {
        return;
      }
      open = false;
      cleared = false;
      hoverClock = 0;
      if (phase === "idle") {
        waitTime = 0;
        control.removeAttribute("data-vx-scene");
      }
      wake();
    },
    reset() {
      rewind();
      feel();
      draw();
    },
    measure,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      raf = 0;
      for (const el of [plate, label, text]) {
        el.removeAttribute("style");
      }
      pane.style.removeProperty("perspective");
      for (const [evt, fn] of listeners) {
        control.removeEventListener(evt, fn);
      }
      for (const v of ["--vx-dp-press", "--vx-dp-gx", "--vx-dp-gy", "--vx-dp-ga"]) {
        control.style.removeProperty(v);
      }
      control.removeAttribute("data-vx-scene");
      control.removeAttribute("data-vx-stage-open");
      pane.replaceChildren();
    },
  };
}

/**
 * SignupDispatchButton
 * Inspired by Framer Dispatch, rebuilt specifically for Voxa onboarding:
 * Slides open the vermilion gate, shrinks the label onto a 3D Voxa Member Pass,
 * pulls in a 3D Studio Shuttle, hops the pass inside on signup confirmation,
 * cranes overhead as the shuttle launches away, and morphs its live trail into a checkmark.
 */
export default function SignupDispatchButton({
  status = "idle", // "idle" | "pending" | "success" | "error"
  label = "Create workspace account",
  pendingLabel = "Opening your workspace…",
  endText = "Workspace ready",
  srHint = "Create studio account",
  ariaLabel = "Create workspace account or Create studio account",
  disabled = false,
  type = "submit",
  onComplete,
  onRewind,
}) {
  const controlRef = useRef(null);
  const bodyRef = useRef(null);
  const paneRef = useRef(null);
  const plateRef = useRef(null);
  const labelRef = useRef(null);
  const checkRef = useRef(null);
  const textRef = useRef(null);
  const sceneRef = useRef(null);
  const calmTimerRef = useRef(0);

  const hooksRef = useRef({ onComplete, onRewind });
  useEffect(() => {
    hooksRef.current = { onComplete, onRewind };
  }, [onComplete, onRewind]);

  const [calm] = useState(() => prefersReducedMotion() || isSoftwareRendering());
  const [sceneDone, setSceneDone] = useState(false);
  const statusId = useId();

  // Lazily initialize 3D scene in browser environments with real hardware WebGL & layout
  useEffect(() => {
    const control = controlRef.current;
    const body = bodyRef.current;
    const pane = paneRef.current;
    const plate = plateRef.current;
    const labelEl = labelRef.current;
    const checkEl = checkRef.current;
    const textEl = textRef.current;

    if (
      calm ||
      !control ||
      !body ||
      !pane ||
      !plate ||
      !labelEl ||
      !checkEl ||
      !textEl ||
      body.offsetWidth === 0 ||
      body.offsetHeight === 0
    ) {
      control?.setAttribute("data-vx-calm", "");
      return undefined;
    }

    control.removeAttribute("data-vx-calm");
    const scene = createDispatchScene(
      {
        control,
        body,
        pane,
        plate,
        label: labelEl,
        check: checkEl,
        text: textEl,
      },
      {
        onDone: () => setSceneDone(true),
        onSettled: () => hooksRef.current.onComplete?.(),
        onRewind: () => {
          setSceneDone(false);
          hooksRef.current.onRewind?.();
        },
      }
    );
    sceneRef.current = scene;

    const ro =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => scene.measure());
    ro?.observe(body);
    ro?.observe(labelEl);
    ro?.observe(textEl);

    return () => {
      ro?.disconnect();
      scene.destroy();
      sceneRef.current = null;
    };
  }, [calm]);

  // Drive the 3D scene or calm fallback from the async form status
  useEffect(() => {
    window.clearTimeout(calmTimerRef.current);

    if (calm || !sceneRef.current) {
      if (status === "success") {
        const delay = bodyRef.current?.offsetWidth ? 420 : 0;
        calmTimerRef.current = window.setTimeout(() => {
          setSceneDone(true);
          hooksRef.current.onComplete?.();
        }, delay);
      }
      return () => window.clearTimeout(calmTimerRef.current);
    }

    const scene = sceneRef.current;
    if (status === "pending") {
      scene.start();
    } else if (status === "success") {
      const ok = scene.succeed();
      if (!ok) {
        calmTimerRef.current = window.setTimeout(() => {
          setSceneDone(true);
          hooksRef.current.onComplete?.();
        }, 0);
      }
    } else if (status === "error") {
      scene.cancel();
    } else if (status === "idle") {
      scene.reset();
    }

    return () => window.clearTimeout(calmTimerRef.current);
  }, [status, calm]);

  const done = calm ? status === "success" : sceneDone && status === "success";
  const visualState = done ? "done" : status === "pending" ? "pending" : "idle";
  const isBusy = status === "pending" || status === "success";
  const displayedLabel = calm && status === "pending" ? pendingLabel : label;

  return (
    <div className="vx-dp-root">
      <button
        ref={controlRef}
        type={type}
        disabled={disabled || isBusy}
        aria-label={ariaLabel}
        aria-describedby={statusId}
        aria-busy={isBusy || undefined}
        data-vx-state={visualState}
        data-vx-calm={calm ? "" : undefined}
        className="vx-dp-control"
      >
        <span ref={bodyRef} className="vx-dp-body" aria-hidden="true">
          <span className="vx-dp-shadow" />
          <span ref={paneRef} className="vx-dp-pane" />

          <span className="vx-dp-row">
            <span ref={checkRef} className="vx-dp-check">
              <svg viewBox="0 0 20 16" aria-hidden="true">
                <path d="M2.2 8.6 L7.4 13.8 L18.2 2.2" />
              </svg>
            </span>
            <span ref={textRef} className="vx-dp-endtext">
              {endText}
            </span>
          </span>

          <span className="vx-dp-gate">
            <span ref={plateRef} className="vx-dp-plate">
              <span className="vx-dp-gloss" />
            </span>
          </span>

          <span className="vx-dp-sign">
            <span ref={labelRef} className="vx-dp-label">
              {displayedLabel}
            </span>
          </span>

          <span className="vx-dp-edge" />
        </span>

        {srHint && <span className="vx-dp-sr">{srHint}</span>}
      </button>

      <span id={statusId} className="vx-dp-sr" role="status" aria-live="polite">
        {done ? endText : status === "pending" ? pendingLabel : ""}
      </span>
    </div>
  );
}
