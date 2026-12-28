import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/*
 * GradientReveal (ported from Framer GradientCurtain)
 *
 * A WebGL-shader-backed glowing soft-edge curtain that sweeps across a section
 * to uncover or cover it, with an inline SVG first-paint fallback and a 2D
 * canvas fallback when WebGL is unavailable.
 */

const DEFAULTS = {
  colors: {
    curtain: "#121212",
    stops: "1",
    glow: "#2F4A22",
    glow2: "#6F8F4E",
    glow3: "#C9D8A8",
  },
  play: {
    trigger: "inView", // "inView" | "load" | "scroll" | "hover" | "click" | "loop" | "fixed"
    action: "reveal", // "reveal" | "cover" | "both"
    range: "enter", // "enter" | "through" | "leave" | "pinned"
    smooth: 35,
    open: 1.4,
    close: 1.1,
    delay: 0.1,
    hold: 1,
    replay: false,
    label: "Show or hide",
  },
  edge: {
    side: "bottom", // "top" | "bottom" | "left" | "right"
    shape: "bell", // "arc" | "bell" | "valley" | "wave" | "slant" | "line"
    rest: 37,
    width: 100,
    curve: 100,
    softness: 100,
  },
  exit: {
    on: false,
    shape: "arc",
    rest: 6,
    width: 100,
    curve: 100,
  },
  life: {
    breathe: 50,
    speed: 1,
    follow: 0,
  },
  under: {
    on: false,
    text: "Uncovered\nline by line",
    place: "tl",
    color: "#141414",
    color2: "#9C9C97",
    padding: 40,
    tag: "h2",
  },
  over: {
    on: false,
    text: "Written on\nthe curtain",
    place: "cc",
    color: "#FFFFFF",
    color2: "#9C9C97",
    padding: 40,
    tag: "h2",
  },
};

const LOOKS = {
  moss: DEFAULTS.colors,
  ember: {
    curtain: "#150A07",
    stops: "3",
    glow: "#7A1D10",
    glow2: "#DD5426",
    glow3: "#F7B267",
  },
  voxa: {
    curtain: "#0C0C0E",
    stops: "3",
    glow: "#7A1D10",
    glow2: "#F23B13",
    glow3: "#FAF4EC",
  },
  lagoon: {
    curtain: "#04141B",
    stops: "3",
    glow: "#07465A",
    glow2: "#1C8C93",
    glow3: "#9ADBC8",
  },
  peony: {
    curtain: "#1A0711",
    stops: "3",
    glow: "#751441",
    glow2: "#D9487D",
    glow3: "#F9B9B7",
  },
  daybreak: {
    curtain: "#FBF6EC",
    stops: "3",
    glow: "#FFD9A8",
    glow2: "#FF9E80",
    glow3: "#8FA8E8",
  },
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const useLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;
const upright = (s) => s === "top" || s === "bottom";

/** Softness thresholds where the curtain is solid vs completely gone. */
const SOLID = 0.62;
const GONE = 1.86;
/** Minimum soft zone as a share of the layer. */
const FLOOR = 0.11;

function curveAt(p, u) {
  const d = (u - p.crest) / p.width;
  let y = 1;
  if (p.shape === "arc") {
    y = Math.exp(-0.418 * Math.pow(Math.abs(2 * d), 2.325));
  } else if (p.shape === "bell") {
    y = Math.exp((-d * d) / (0.204 * Math.max(p.reach, 0.2) + 0.018));
  } else if (p.shape === "valley") {
    y = 1.658 - Math.exp(-0.418 * Math.pow(Math.abs(2 * d), 2.325));
  } else if (p.shape === "wave") {
    y = 0.74 + 0.26 * Math.cos(9.425 * d + p.phase);
  } else if (p.shape === "slant") {
    y = 0.8 + 0.4 * clamp(d, -0.5, 0.5);
  }
  return Math.max(0.02, 1 + p.curve * (y - 1));
}

const edgeAt = (p, u) => (p.reach > 0 ? p.reach * curveAt(p, u) : p.reach);
const softAt = (p, edge) => p.soft * Math.hypot(Math.max(edge, 0), FLOOR);

function levelAt(p, u, v) {
  const e = edgeAt(p, u);
  return clamp((1 + (v - e) / softAt(p, e) - SOLID) / (GONE - SOLID));
}

const alphaAt = (t) => 1 - smooth(0.19, 0.97, t);

const toEdge = (side, x, y) =>
  side === "bottom"
    ? [x, 1 - y]
    : side === "top"
      ? [x, y]
      : side === "left"
        ? [1 - y, x]
        : [1 - y, 1 - x];

const widen = (aspect) => clamp(Math.sqrt(1.6 / aspect), 1, 1.8);

function fullReach(p) {
  let a = 0.8;
  let b = 12;
  const test = { ...p, crest: 0.5 };
  for (let i = 0; i < 18; i++) {
    test.reach = (a + b) / 2;
    let low = 9;
    for (let k = 0; k <= 16; k++) {
      const e = edgeAt(test, k / 16);
      low = Math.min(low, e + softAt(test, e) * (SOLID - 1));
    }
    if (low >= 1.005) b = test.reach;
    else a = test.reach;
  }
  return b;
}

const restReach = (rest, soft) =>
  rest > 0 ? rest / 100 : -FLOOR * soft * (GONE - 1) - 0.004;

const paced = (p) => Math.pow(clamp(p), 1.7);

const STOPS = {
  1: [0.05, 0.55],
  2: [0.05, 0.3, 0.62],
  3: [0.05, 0.22, 0.42, 0.68],
};
const ROUND = 0.12;

function colorAt(t, list, at) {
  if (at.length < 3) {
    const x = clamp((t - at[0]) / (at[1] - at[0]));
    return list[0]
      .slice(0, 3)
      .map((v, n) => mix(v, list[1][n], 1 - Math.pow(1 - x, 1.3)));
  }
  const bend = (i) => {
    const h = Math.min(at[i], ROUND);
    const x = clamp(t - at[i], -h, h) + h;
    return (x * x) / (4 * h) + Math.max(0, t - at[i] - h);
  };
  return list[0]
    .slice(0, 3)
    .map((v, n) =>
      at.reduce(
        (sum, a, i) =>
          i
            ? sum +
              ((list[i][n] - list[i - 1][n]) / (a - at[i - 1])) *
                (bend(i - 1) - bend(i))
            : sum,
        v
      )
    );
}

function parseColor(input, fallback) {
  let s = (input || "").trim();
  const token = s.match(/^var\([^,]+,\s*(.+)\)$/);
  if (token) s = token[1].trim();
  const hex = s.match(/^#([0-9a-f]{3,8})$/i);
  if (hex) {
    const h =
      hex[1].length < 6 ? hex[1].replace(/./g, "$&$&") : hex[1];
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return [n(0), n(2), n(4), h.length > 6 ? n(6) / 255 : 1];
  }
  const call = s.match(/^(rgba?|color)\((.+)\)$/i);
  const v = call
    ? (call[2].match(/-?[\d.]+(e-?\d+)?%?/gi) || []).map((x) =>
        x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x)
      )
    : [];
  if (!call || v.length < 3 || v.some(Number.isNaN)) return fallback;
  const k = call[1].toLowerCase() === "color" ? 255 : 1;
  return [v[0] * k, v[1] * k, v[2] * k, v[3] ?? 1];
}

const VERT = `attribute vec2 p;varying vec2 q;void main(){q=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;varying vec2 q;
uniform vec4 uA;uniform vec4 uB;uniform vec4 uC;uniform vec4 uK[4];uniform float uT[4];uniform float uN;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float bend(float x,float a){float h=min(a,${ROUND.toFixed(2)}),y=clamp(x-a,-h,h)+h;return y*y/(4.*h)+max(0.,x-a-h);}
float hill(float d){return exp(-.418*pow(abs(2.*d)+1e-5,2.325));}
void main(){
float s=uA.x,k=uA.y,reach=uB.x,u,v;
if(s<.5){u=q.x;v=q.y;}else if(s<1.5){u=q.x;v=1.-q.y;}else if(s<2.5){u=q.y;v=q.x;}else{u=q.y;v=1.-q.x;}
float d=(u-uB.y)/uA.z,y=1.;
if(k<.5)y=hill(d);else if(k<1.5)y=exp(-d*d/(.204*max(reach,.2)+.018));else if(k<2.5)y=1.658-hill(d);
else if(k<3.5)y=.74+.26*cos(9.425*d+uB.z);else if(k<4.5)y=.8+.4*clamp(d,-.5,.5);
y=max(.02,1.+uA.w*(y-1.));
float e=reach>0.?reach*y:reach,w=uB.w*length(vec2(max(e,0.),${FLOOR}));
vec2 cell=floor(gl_FragCoord.xy/uC.y);
float n=hash(cell)-.5,m=hash(cell+71.7)-.5;
float t=clamp((1.+(v-e)/w-${SOLID})/${(GONE - SOLID).toFixed(2)}+n*uC.x*.42,0.,1.);
vec3 c=uK[0].rgb;
if(uN<1.5)c=mix(c,uK[1].rgb,1.-pow(1.-clamp((t-uT[0])/(uT[1]-uT[0]),0.,1.),1.3));
else for(int i=1;i<4;i++){if(float(i)>uN)break;c+=(uK[i].rgb-uK[i-1].rgb)/(uT[i]-uT[i-1])*(bend(t,uT[i-1])-bend(t,uT[i]));}
float a=(1.-smoothstep(.19,.97,t));
c=clamp(c+m*uC.x*.16,0.,1.);
vec4 o=vec4(c*a,a)*uK[0].a;
float r=hash(gl_FragCoord.xy+13.1)+hash(gl_FragCoord.xy+57.9)-1.;
gl_FragColor=o.a>.0?clamp(o+r/255.*step(.002,o.a)*step(o.a,.9985)+(o.a>=.9985?vec4(vec3(r/255.*step(.001,t)),0.):vec4(0.)),0.,1.):vec4(0.);}`;

const SIDES = ["bottom", "top", "left", "right"];
const SHAPES = ["arc", "bell", "valley", "wave", "slant", "line"];

/** Single shared WebGL context for all GradientReveal instances on the page. */
let card;
const curtains = new Set();

function buildProgram(gl) {
  const prog = gl.createProgram();
  if (!prog) return null;
  for (const [kind, code] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ]) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(prog, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  return Object.fromEntries(
    ["uA", "uB", "uC", "uK", "uT", "uN"].map((n) => [
      n,
      gl.getUniformLocation(prog, n),
    ])
  );
}

function getCard() {
  if (card !== undefined) {
    return card && !card.gl.isContextLost() ? card : null;
  }
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  const at = gl && buildProgram(gl);
  card = gl && at ? { canvas, gl, at } : null;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    curtains.forEach((f) => f());
  });
  canvas.addEventListener("webglcontextrestored", () => {
    const again = gl && buildProgram(gl);
    card = gl && again ? { canvas, gl, at: again } : null;
    curtains.forEach((f) => f());
  });
  return card;
}

function drawCurtain(view, w, h, ratio, p, paint) {
  const c = getCard();
  const W = c ? Math.max(1, Math.round(w * ratio)) : 200;
  const H = c ? Math.max(1, Math.round(h * ratio)) : 140;
  if (view.width !== W || view.height !== H) {
    view.width = W;
    view.height = H;
  }
  const to = view.getContext("2d");
  if (!to) return;
  if (c) {
    const { gl, canvas, at } = c;
    if (canvas.width < W || canvas.height < H) {
      canvas.width = Math.max(canvas.width, W);
      canvas.height = Math.max(canvas.height, H);
    }
    gl.viewport(0, canvas.height - H, W, H);
    gl.uniform4f(
      at.uA,
      SIDES.indexOf(p.side),
      SHAPES.indexOf(p.shape),
      p.width,
      p.curve
    );
    gl.uniform4f(at.uB, p.reach, p.crest, p.phase, p.soft);
    gl.uniform4f(at.uC, paint.grain, Math.max(1, ratio * 0.75), 0, 0);
    gl.uniform4fv(
      at.uK,
      [0, 1, 2, 3].flatMap((i) => {
        const k = paint.list[i] || paint.list[0];
        return [k[0] / 255, k[1] / 255, k[2] / 255, k[3]];
      })
    );
    gl.uniform1fv(
      at.uT,
      [0, 1, 2, 3].map((i) => paint.at[i] ?? 9 + i)
    );
    gl.uniform1f(at.uN, paint.at.length - 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    to.globalCompositeOperation = "copy";
    to.drawImage(canvas, 0, 0, W, H, 0, 0, W, H);
    return;
  }

  if (typeof to.createImageData !== "function") return;
  const img = to.createImageData(W, H);
  const table = Array.from({ length: 257 }, (_, i) => [
    ...colorAt(i / 256, paint.list, paint.at),
    alphaAt(i / 256) * paint.list[0][3] * 255,
  ]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [u, v] = toEdge(p.side, (x + 0.5) / W, (y + 0.5) / H);
      const k = table[Math.round(levelAt(p, u, v) * 256)];
      const idx = (y * W + x) * 4;
      const n = Math.random() - 0.5;
      for (let j = 0; j < 4; j++) img.data[idx + j] = k[j] + n;
    }
  }
  to.putImageData(img, 0, 0);
}

const FILL = {
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  display: "block",
};

const BLEED = {
  position: "absolute",
  inset: -1,
  width: "calc(100% + 2px)",
  height: "calc(100% + 2px)",
  display: "block",
};

const SIZED = {
  position: "absolute",
  containerType: "size",
};

function StillSvg({ pose, paint, id }) {
  const N = 30;
  const alpha = paint.list[0][3];
  const shapes = [];
  let below = [0, 0, 0, 0];

  for (let i = N; i >= 1; i--) {
    const t = (i - 0.5) / N;
    const a = alphaAt(t);
    const c = colorAt(t, paint.list, paint.at);
    const b = below[3] >= 1 ? 1 : 1 - (1 - a) / (1 - below[3]);
    if (b < 0.002) continue;

    const fill = c.map((v, n) =>
      Math.round(clamp((v * a - (1 - b) * below[n]) / b, 0, 255))
    );
    const level = SOLID + (i / N) * (GONE - SOLID) - 1;
    const line = Array.from({ length: 33 }, (_, k) => {
      const u = -0.1 + (k / 32) * 1.2;
      const e = edgeAt(pose, u);
      const v = Math.min(2.2, e + softAt(pose, e) * level);
      return [u, v];
    });
    const all = [[-0.1, -0.4], ...line, [1.1, -0.4]].map(([u, v]) => {
      const x =
        pose.side === "left" ? v : pose.side === "right" ? 1 - v : u;
      const y =
        pose.side === "bottom" ? 1 - v : pose.side === "top" ? v : 1 - u;
      return `${(x * 100).toFixed(1)} ${(y * 100).toFixed(1)}`;
    });

    shapes.push(
      <path
        key={i}
        d={`M${all.join("L")}Z`}
        fill={`rgb(${fill.join(",")})`}
        fillOpacity={+b.toFixed(4)}
      />
    );
    below = [...c.map((v) => v * a), a];
  }

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ ...BLEED, opacity: alpha }}
    >
      <filter
        id={id}
        x="-20"
        y="-50"
        width="140"
        height="200"
        filterUnits="userSpaceOnUse"
      >
        <feGaussianBlur
          stdDeviation={upright(pose.side) ? "0.2 0.9" : "0.9 0.2"}
        />
      </filter>
      <g filter={`url(#${id})`}>{shapes}</g>
    </svg>
  );
}

const ALLOWED_TAGS = new Set(["h1", "h2", "h3", "p"]);
const spot = (at) =>
  "tl".includes(at) ? "flex-start" : at === "c" ? "center" : "flex-end";

function CurtainLines({ words, font, shown, calm, over, hold }) {
  const Tag = ALLOWED_TAGS.has(words.tag) ? words.tag : "h2";
  const size = font?.fontSize ?? "56px";
  const x = words.place[1] || "l";
  const wait = over && !calm ? "0.2s" : "0s";

  return (
    <div
      style={{
        ...FILL,
        display: "flex",
        flexDirection: "column",
        justifyContent: spot(words.place[0] === "b" ? "r" : words.place[0]),
        alignItems: spot(x),
        padding: `min(${words.padding}px, 6cqmax)`,
        boxSizing: "border-box",
        ...SIZED,
        pointerEvents: "none",
      }}
    >
      <Tag
        ref={hold}
        style={{
          ...font,
          margin: 0,
          maxWidth: "100%",
          textAlign: x === "l" ? "left" : x === "r" ? "right" : "center",
          fontSize: `min(${typeof size === "number" ? `${size}px` : size}, 13cqw)`,
          opacity: shown || !over ? 1 : 0,
          transition: calm || shown ? "none" : "opacity 0.18s linear",
        }}
      >
        {String(words.text || "")
          .split("\n")
          .map((line, i) => (
            <span
              key={i}
              style={{
                display: "block",
                overflow: "hidden",
                overflowWrap: "break-word",
                padding: "0.06em 0.06em 0.16em",
                margin: "-0.06em -0.06em -0.16em",
                color: i ? words.color2 : words.color,
              }}
            >
              <span
                style={{
                  display: "block",
                  transform: shown ? "translateY(0%)" : "translateY(125%)",
                  transition: calm
                    ? "none"
                    : shown
                      ? `transform 0.95s cubic-bezier(0.2, 0.75, 0.15, 1) ${i * 0.1}s`
                      : `transform 0s ${wait}`,
                }}
              >
                {line || "\xa0"}
              </span>
            </span>
          ))}
      </Tag>
    </div>
  );
}

const poseOf = (s, turn, aspect) => {
  const { side, softness } = s.edge;
  const own = turn ? s.exit : s.edge;
  const far = { top: "bottom", bottom: "top", left: "right", right: "left" };
  return {
    side: turn ? far[side] : side,
    shape: own.shape,
    width: (own.width / 100) * widen(aspect),
    curve: own.curve / 100,
    soft: clamp(softness / 100, 0.1, 1.6),
    reach: 0,
    crest: 0.5,
    phase: 0,
  };
};

const startsCovered = (p) => p.action === "reveal";

function createCurtainEngine(parts, get, say, hasChildren) {
  const { root, view, hit } = parts;
  const calmQuery =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false, addEventListener: null, removeEventListener: null };
  const darkQuery =
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : { matches: false, addEventListener: null, removeEventListener: null };

  let w = 0;
  let h = 0;
  let ratio = 1;
  let z = 0;
  let speed = 0;
  let turn = 0;
  let goal = 0;
  let wait = -1;
  let away = false;
  let drawn = false;
  let move = null;
  let along = -1;
  let crest = 0.5;
  let crestSpeed = 0;
  let aim = 0.5;
  let time = 0;
  let raf = 0;
  let last = 0;
  let seen = false;
  let played = false;
  let timer = 0;
  let key = "";
  let mode = "";
  let pose = poseOf(get().set, 0, 1.6);
  let rest = 0;
  let full = 3;
  let paint = { list: [[0, 0, 0, 1]], at: [0], grain: 0 };
  const said = { under: false, over: false };

  const measure = () => {
    const { set, look, grain } = get();
    w = root.clientWidth;
    h = root.clientHeight;
    ratio = Math.min(
      2,
      window.devicePixelRatio || 1,
      Math.sqrt(32e5 / Math.max(1, w * h))
    );
    const side = set.edge.side;
    const aspect = w && h ? (upright(side) ? w / h : h / w) : 1.6;
    const next = JSON.stringify([
      set.edge,
      set.exit,
      turn,
      Math.round(aspect * 100),
    ]);
    if (next !== key) {
      key = next;
      pose = poseOf(set, turn, aspect);
      rest = restReach(turn ? set.exit.rest : set.edge.rest, pose.soft);
      full = Math.max(fullReach(pose), rest + 0.1);
    }

    const old = root.style.color;
    const read = (v) => {
      root.style.color = "";
      root.style.color = v;
      return parseColor(getComputedStyle(root).color, [18, 18, 18, 1]);
    };
    paint = {
      list: [look.curtain, look.glow, look.glow2, look.glow3]
        .slice(0, +look.stops + 1)
        .map(read),
      at: STOPS[look.stops] || STOPS[1],
      grain: grain / 100,
    };
    root.style.color = old;
  };

  const over = (el) => {
    if (!el || !w || !h) return { solid: false, clear: false };
    const a = root.getBoundingClientRect();
    const b = el.getBoundingClientRect();
    const sx = a.width || 1;
    const sy = a.height || 1;
    const at = (x, y) =>
      alphaAt(
        levelAt(
          pose,
          ...toEdge(
            pose.side,
            clamp((b.left + b.width * x - a.left) / sx),
            clamp((b.top + b.height * y - a.top) / sy)
          )
        )
      );
    const mid = at(0.5, 0.5);
    return {
      clear: mid < 0.5,
      solid: Math.min(mid, at(0, 0), at(1, 0), at(0, 1), at(1, 1)) > 0.985,
    };
  };

  const render = () => {
    const { set, still } = get();
    if (!w || !h) return;
    const free = clamp(1 - z);
    const sway =
      still || calmQuery.matches || rest <= 0
        ? 0
        : (set.life.breathe / 100) * free * free;
    pose.reach = mix(rest, full, z) * (1 + 0.09 * sway * Math.sin(time * 0.95));
    pose.crest =
      0.5 + (crest - 0.5) * free + 0.022 * sway * Math.sin(time * 0.57 + 1);
    pose.phase = still ? 0 : time * 0.5 * free;
    drawCurtain(view, w + 2, h + 2, ratio, pose, paint);
    if (view.style.visibility !== "visible") {
      view.style.visibility = "visible";
    }
    const covered = z >= 0.999;
    hit.style.pointerEvents = covered && !still ? "auto" : "none";
    root.dataset.curtain = covered
      ? "covered"
      : z <= 0.001
        ? "open"
        : "moving";
    const u = set.under.on ? over(parts.under()) : null;
    const o = set.over.on ? over(parts.over()) : null;
    const nextUnder = still || !u ? true : said.under ? !u.solid : u.clear;
    const nextOver = o ? o.solid && !away && (!move || z > 0.82) : false;
    if (nextUnder !== said.under || nextOver !== said.over || !drawn) {
      say((said.under = nextUnder), (said.over = nextOver));
    }
    drawn = true;
  };

  const arrive = () => {
    const { set, onCovered, onOpened } = get();
    const p = set.play;
    speed = 0;
    move = null;
    away = false;
    if (goal) {
      if (set.exit.on) {
        turn = 1 - turn;
        measure();
      }
      onCovered?.();
    } else {
      onOpened?.();
    }
    const again =
      p.trigger === "loop" ||
      (p.action === "both" &&
        goal === 1 &&
        (p.trigger === "load" || p.trigger === "inView"));
    if (again) {
      timer = window.setTimeout(() => go(1 - goal), p.hold * 1e3);
    }
  };

  const go = (to) => {
    const p = get().set.play;
    window.clearTimeout(timer);
    goal = to;
    away = false;
    if (calmQuery.matches) {
      z = to;
      render();
      arrive();
      render();
      return;
    }
    const far = Math.abs(to - z);
    if (far < 0.001) {
      z = to;
      if (move) arrive();
      return;
    }
    const span = Math.max(0.3, (to ? p.close : p.open) * Math.cbrt(far));
    const top = (3 * far) / span;
    const v0 = !to && z > 0.999 ? -top : speed;
    move = { from: z, to, v0, v1: to ? top : 0, time: span, t: 0 };
    wait = -1;
    away = !to;
    if (away && said.over) wait = 0.2;
    wake();
  };

  const scrolled = () => {
    const tall = window.innerHeight || 1;
    const r = root.getBoundingClientRect();
    const range = get().set.play.range;
    if (range === "pinned") {
      for (
        let el = root;
        el && el !== document.body;
        el = el.parentElement
      ) {
        if (
          getComputedStyle(el).position === "sticky" &&
          el.parentElement
        ) {
          const b = el.parentElement.getBoundingClientRect();
          return clamp(-b.top / Math.max(1, b.height - tall));
        }
      }
    }
    if (range === "enter") return clamp((tall - r.top) / tall);
    if (range === "leave") return clamp((tall - r.bottom) / tall);
    return clamp((tall - r.top) / (tall + r.height));
  };

  const tick = (now) => {
    raf = 0;
    const live = get();
    const { play, life } = live.set;
    const dt = last ? Math.min(0.05, (now - last) / 1e3) : 1 / 60;
    const calm = calmQuery.matches;
    last = now;
    let busy = false;

    if (play.trigger === "scroll" || play.trigger === "fixed") {
      const want = play.trigger === "scroll" ? scrolled() : live.amount / 100;
      const tau = play.trigger === "scroll" ? (play.smooth / 100) * 0.3 : 0.18;
      along =
        along < 0 || calm || !tau
          ? want
          : along + (want - along) * (1 - Math.exp(-dt / tau));
      if (Math.abs(want - along) < 4e-4) along = want;
      else busy = true;

      const was = z;
      if (play.trigger === "fixed") {
        z = paced(along);
      } else if (play.action === "both") {
        const half = live.set.exit.on && along > 0.5 ? 1 : 0;
        if (half !== turn) {
          turn = half;
          measure();
        }
        z = paced(Math.min(along, 1 - along) * 2.3);
      } else {
        z = paced(play.action === "reveal" ? 1 - along : along);
      }
      if (was < 0.999 && z >= 0.999) live.onCovered?.();
      if (was > 0.001 && z <= 0.001) live.onOpened?.();
    } else if (wait > 0) {
      wait -= dt;
      busy = true;
    } else if (move) {
      move.t = Math.min(move.time, move.t + dt);
      const m = move;
      const s = m.t / m.time;
      const s2 = s * s;
      const s3 = s2 * s;
      const T = m.time;
      z =
        m.from * (2 * s3 - 3 * s2 + 1) +
        m.v0 * T * (s3 - 2 * s2 + s) +
        m.to * (3 * s2 - 2 * s3) +
        m.v1 * T * (s3 - s2);
      speed =
        (m.from * (6 * s2 - 6 * s) + m.to * (6 * s - 6 * s2)) / T +
        m.v0 * (3 * s2 - 4 * s + 1) +
        m.v1 * (3 * s2 - 2 * s);
      busy = true;
      if (s >= 1) {
        z = m.to;
        render();
        arrive();
      } else if (z > 1) {
        z = 1;
        if (!goal) go(0);
      } else {
        z = Math.max(z, 0);
      }
    }

    const pull = calm ? 0.5 : aim;
    crestSpeed += ((pull - crest) * 40 - crestSpeed * 12.6) * dt;
    crest += crestSpeed * dt;
    if (Math.abs(pull - crest) + Math.abs(crestSpeed) > 4e-4) {
      busy = true;
    } else {
      crest = pull;
      crestSpeed = 0;
    }

    const shape = pose.shape === "wave" && pose.reach > 0;
    const alive =
      !calm &&
      z < 0.98 &&
      (rest > 0 || shape) &&
      life.speed > 0 &&
      (life.breathe > 0 || shape);
    if (alive) time += dt * life.speed;

    render();
    if (busy || alive) wake();
    else last = 0;
  };

  const wake = () => {
    if (!raf && seen && !document.hidden && !get().still) {
      raf = requestAnimationFrame(tick);
    }
  };

  const sleep = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  };

  const reset = () => {
    const { set, still, amount } = get();
    const p = set.play;
    window.clearTimeout(timer);
    move = null;
    speed = 0;
    turn = 0;
    along = -1;
    wait = -1;
    away = false;
    played = false;
    goal = startsCovered(p) ? 1 : 0;
    z = still || p.trigger === "fixed" ? paced(amount / 100) : goal;
    measure();
    if (!still && p.trigger === "scroll") {
      along = scrolled();
      if (p.action === "both") {
        turn = set.exit.on && along > 0.5 ? 1 : 0;
        measure();
        z = paced(Math.min(along, 1 - along) * 2.3);
      } else {
        z = paced(p.action === "reveal" ? 1 - along : along);
      }
    }
  };

  const start = () => {
    const p = get().set.play;
    if (
      played ||
      get().still ||
      !["load", "inView", "loop"].includes(p.trigger)
    ) {
      return;
    }
    played = true;
    timer = window.setTimeout(
      () => go(startsCovered(p) ? 0 : 1),
      p.delay * 1e3
    );
  };

  // Use root directly when wrapping children, or its direct parent when overlaid as a sibling layer.
  const scope = hasChildren ? root : root.parentElement || root;

  const inside = (e) => {
    const r = root.getBoundingClientRect();
    return (
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom
    );
  };

  const home = () => (startsCovered(get().set.play) ? 1 : 0);
  let hovering = false;

  const hover = (on) => {
    if (on === hovering) return;
    hovering = on;
    if (get().set.play.trigger === "hover") {
      go(on ? 1 - home() : home());
    }
  };

  const onMove = (e) => {
    if (e.pointerType === "touch") return;
    const { play, life } = get().set;
    if (get().still || (play.trigger !== "hover" && !life.follow)) return;
    const on = inside(e);
    hover(on);
    const r = root.getBoundingClientRect();
    const [u] = toEdge(
      pose.side,
      (e.clientX - r.left) / Math.max(1, r.width),
      (e.clientY - r.top) / Math.max(1, r.height)
    );
    aim = on ? 0.5 + (u - 0.5) * 0.6 * (life.follow / 100) : 0.5;
    wake();
  };

  const onLeave = () => {
    hover(false);
    aim = 0.5;
    wake();
  };

  const onClick = (e) => {
    const t = get().set.play.trigger;
    const touch = e.pointerType === "touch";
    if (
      get().still ||
      !inside(e) ||
      (e.target instanceof Element &&
        e.target.closest(
          "a,button,input,select,textarea,label,[role=button]"
        ))
    ) {
      return;
    }
    if (t === "click") go(1 - goal);
    else if (t === "hover" && touch) {
      hovering = !hovering;
      go(hovering ? 1 - home() : home());
    }
  };

  const onFocus = (e) => {
    if (
      get().set.play.trigger === "hover" &&
      !get().still &&
      e.target instanceof Element &&
      e.target.matches(":focus-visible")
    ) {
      hover(true);
    }
  };

  const onBlur = (e) => {
    if (!(e.relatedTarget instanceof Node && scope.contains(e.relatedTarget))) {
      hover(false);
    }
  };

  const onScroll = () => {
    if (get().set.play.trigger === "scroll") wake();
  };

  const onHide = () => (document.hidden ? sleep() : wake());
  const again = () => {
    measure();
    render();
    wake();
  };

  const sizes =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          if (root.clientWidth !== w || root.clientHeight !== h) again();
        })
      : null;

  const eyes =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (list) => {
            const e = list[list.length - 1];
            const p = get().set.play;
            seen = e.isIntersecting;
            if (seen) wake();
            else sleep();
            const tall = e.rootBounds?.height || window.innerHeight;
            const enough =
              e.intersectionRatio >= 0.3 ||
              e.intersectionRect.height >= tall * 0.4;
            if (p.trigger === "loop" || p.trigger === "load" ? seen : enough) {
              start();
            }
            if (!seen && played && p.trigger === "inView" && p.replay) {
              reset();
              render();
            }
          },
          { threshold: [0, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1] }
        )
      : null;

  reset();
  mode = JSON.stringify([get().set.play.trigger, get().set.play.action]);
  render();
  curtains.add(again);

  if (!get().still) {
    eyes?.observe(root);
    scope.addEventListener("pointermove", onMove, { passive: true });
    scope.addEventListener("pointerleave", onLeave);
    scope.addEventListener("click", onClick);
    scope.addEventListener("focusin", onFocus);
    scope.addEventListener("focusout", onBlur);
    document.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    document.addEventListener("visibilitychange", onHide);
    calmQuery.addEventListener?.("change", again);
    darkQuery.addEventListener?.("change", again);
  }
  sizes?.observe(root);

  return {
    update() {
      const live = get();
      const next = JSON.stringify([
        live.set.play.trigger,
        live.set.play.action,
      ]);
      if (next !== mode || live.still) {
        mode = next;
        reset();
        render();
        if (seen) start();
      } else {
        again();
      }
    },
    toggle: () => go(1 - goal),
    stop() {
      sleep();
      window.clearTimeout(timer);
      curtains.delete(again);
      eyes?.disconnect();
      sizes?.disconnect();
      scope.removeEventListener("pointermove", onMove);
      scope.removeEventListener("pointerleave", onLeave);
      scope.removeEventListener("click", onClick);
      scope.removeEventListener("focusin", onFocus);
      scope.removeEventListener("focusout", onBlur);
      document.removeEventListener("scroll", onScroll, { capture: true });
      document.removeEventListener("visibilitychange", onHide);
      calmQuery.removeEventListener?.("change", again);
      darkQuery.removeEventListener?.("change", again);
    },
  };
}

/**
 * GradientReveal: a WebGL glowing soft-edge curtain that sweeps across a
 * section to uncover or cover it.
 *
 * Works either as:
 * 1. An overlay inside a `position: relative` container (pass `style={{ position: "absolute", inset: 0 }}`).
 * 2. A wrapper around section content (`<GradientReveal ...>{children}</GradientReveal>`).
 */
export default function GradientReveal(props) {
  const {
    look = "moss",
    behind,
    grain = 0,
    amount = 0,
    underFont,
    overFont,
    onCovered,
    onOpened,
    still = false,
    className,
    style,
    children,
  } = props;

  const hasChildren = React.Children.count(children) > 0;
  const id = `gr${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const asked = JSON.stringify([
    props.colors,
    props.play,
    props.edge,
    props.exit,
    props.life,
    props.under,
    props.over,
  ]);

  const set = useMemo(() => {
    const [colors, play, edge, exit, life, under, over] = JSON.parse(asked);
    return {
      colors: { ...DEFAULTS.colors, ...colors },
      play: { ...DEFAULTS.play, ...play },
      edge: { ...DEFAULTS.edge, ...edge },
      exit: { ...DEFAULTS.exit, ...exit },
      life: { ...DEFAULTS.life, ...life },
      under: { ...DEFAULTS.under, ...under },
      over: { ...DEFAULTS.over, ...over },
    };
  }, [asked]);

  const colors = look === "custom" ? set.colors : LOOKS[look] || LOOKS.moss;

  const first =
    still || set.play.trigger === "fixed"
      ? paced(amount / 100)
      : startsCovered(set.play)
        ? 1
        : 0;

  const [live, setLive] = useState(false);
  const [shown, setShown] = useState({
    under: first < 0.05,
    over: first > 0.999,
  });
  const [calm, setCalm] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );
  const [focus, setFocus] = useState(false);

  const rootRef = useRef(null);
  const viewRef = useRef(null);
  const hitRef = useRef(null);
  const underRef = useRef(null);
  const overRef = useRef(null);
  const runRef = useRef(null);

  const boxRef = useRef({
    set,
    look: colors,
    grain,
    amount,
    still,
    onCovered,
    onOpened,
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setCalm(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const mountedRef = useRef(false);

  useLayout(() => {
    boxRef.current = {
      set,
      look: colors,
      grain,
      amount,
      still,
      onCovered,
      onOpened,
    };
  }, [set, colors, grain, amount, still, onCovered, onOpened]);

  useLayout(() => {
    if (!rootRef.current || !viewRef.current || !hitRef.current) return;
    const parts = {
      root: rootRef.current,
      view: viewRef.current,
      hit: hitRef.current,
      under: () => underRef.current,
      over: () => overRef.current,
    };
    const instance = createCurtainEngine(
      parts,
      () => boxRef.current,
      (u, o) => setShown({ under: u, over: o }),
      hasChildren
    );
    runRef.current = instance;
    const frameId = requestAnimationFrame(() => setLive(true));
    return () => {
      cancelAnimationFrame(frameId);
      instance.stop();
      runRef.current = null;
    };
  }, [still, hasChildren]);

  useLayout(() => {
    if (mountedRef.current) {
      runRef.current?.update();
    }
    mountedRef.current = true;
  }, [asked, look, grain, amount]);

  const picture = useMemo(() => {
    if (live) return null;
    const paint = {
      list: [colors.curtain, colors.glow, colors.glow2, colors.glow3]
        .slice(0, +colors.stops + 1)
        .map((c) => parseColor(c, [18, 18, 18, 1])),
      at: STOPS[colors.stops] || STOPS[1],
      grain: 0,
    };
    if (first >= 0.999) {
      return <div style={{ ...BLEED, background: colors.curtain }} />;
    }
    const pose = poseOf(set, 0, upright(set.edge.side) ? 1.6 : 0.625);
    const rest = restReach(set.edge.rest, pose.soft);
    pose.reach = mix(rest, fullReach(pose), first);
    return pose.reach > 0 ? (
      <StillSvg pose={pose} paint={paint} id={id} />
    ) : null;
  }, [live, set, colors, first, id]);

  return (
    <div
      ref={rootRef}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: hasChildren ? undefined : "100%",
        overflow: "clip",
        overflowClipMargin: "1px",
        pointerEvents: hasChildren ? "auto" : "none",
        background: behind || undefined,
        ...style,
      }}
    >
      {hasChildren && (
        <div style={{ position: "relative", zIndex: 0 }}>{children}</div>
      )}

      {set.under.on && (
        <div style={{ ...FILL, zIndex: 1, pointerEvents: "none" }}>
          <CurtainLines
            words={set.under}
            font={underFont}
            shown={shown.under}
            calm={calm || still}
            over={false}
            hold={(el) => {
              underRef.current = el;
            }}
          />
        </div>
      )}

      <div aria-hidden="true" style={{ ...FILL, zIndex: 2, pointerEvents: "none" }}>
        {picture}
        <canvas
          ref={viewRef}
          style={{ ...BLEED, visibility: live ? "visible" : "hidden" }}
        />
        <div
          ref={hitRef}
          style={{
            ...FILL,
            cursor: set.play.trigger === "click" ? "pointer" : undefined,
          }}
        />
      </div>

      {set.over.on && (
        <div style={{ ...FILL, zIndex: 3, pointerEvents: "none" }}>
          <CurtainLines
            words={set.over}
            font={overFont}
            shown={shown.over}
            calm={calm || still}
            over={true}
            hold={(el) => {
              overRef.current = el;
            }}
          />
        </div>
      )}

      {set.play.trigger === "click" && !still && (
        <button
          type="button"
          onClick={() => runRef.current?.toggle()}
          onFocus={(e) => setFocus(e.currentTarget.matches(":focus-visible"))}
          onBlur={() => setFocus(false)}
          style={{
            position: "absolute",
            left: 16,
            bottom: 16,
            zIndex: 4,
            padding: "10px 16px",
            border: "none",
            borderRadius: 99,
            background: "#fff",
            color: "#111",
            font: "500 14px/1 sans-serif",
            outline: "2px solid #111",
            outlineOffset: 2,
            opacity: focus ? 1 : 0,
            pointerEvents: focus ? "auto" : "none",
          }}
        >
          {set.play.label}
        </button>
      )}
    </div>
  );
}

GradientReveal.displayName = "GradientReveal";
