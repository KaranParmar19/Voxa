import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Code2, Shuffle } from "lucide-react";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import "./tetris-scroll-effect.css";

/* ══════════════════════════════════════════════════════════════════════════════
 * TetrisScrollEffect — Adapted from Igor Reif's Framer TetrisScrollEffect
 * Crafted for Voxa Studio:
 *   • Authentic 4x4 interlocking tetromino packing (16 STACK_TEMPLATES)
 *   • Gravity- and support-aware falling schedule with row-merge seam closure
 *   • Three lowkey Swiss editorial spreads (Before -> Together -> Ready)
 *     rendered once to HiDPI offscreen canvases (zero per-frame text redraws)
 *   • Framerate-independent damped 60fps RAF loop that sleeps at 0% idle CPU
 *   • Top-anchored quiet chapter index clear of bottom-roaming UI elements
 * ══════════════════════════════════════════════════════════════════════════════ */

const MAX_CANVAS_EDGE = 4096;
const MAX_PIXEL_RATIO = 2;
const LAYOUT_CACHE_LIMIT = 12;
const MIN_COLUMNS = 8;
const MAX_COLUMNS = 24;
const MIN_CELL_INTERIOR = 2;
const GAP_CLOSE_FRACTION = 0.12;
const GAP_SHRINK_PORTION = 0.7;
const MIN_SAFE_GAP_DEVICE_PX = 1;

const PALETTE = {
  paper: "#FAF4EC",
  paperRule: "rgba(12, 12, 14, 0.16)",
  ink: "#0C0C0E",
  inkRule: "rgba(250, 244, 236, 0.16)",
  vermilion: "#F23B13",
  vermilionInk: "#C62D0C",
  lemon: "#FFE600",
  slate: "#4C4741",
  mist: "#B8B0A6",
};

const STACK_TEMPLATES = [
  {
    id: 1,
    weight: 1,
    family: "irregular",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 3], [1, 3], [2, 3], [3, 3]] },
      { order: 2, shape: "O", cells: [[1, 1], [1, 2], [2, 1], [2, 2]] },
      { order: 3, shape: "L", cells: [[2, 0], [3, 0], [3, 1], [3, 2]] },
      { order: 4, shape: "J", cells: [[0, 0], [0, 1], [0, 2], [1, 0]] },
    ],
  },
  {
    id: 2,
    weight: 0.75,
    family: "vertical",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
      { order: 2, shape: "I", cells: [[1, 0], [1, 1], [1, 2], [1, 3]] },
      { order: 3, shape: "O", cells: [[2, 2], [2, 3], [3, 2], [3, 3]] },
      { order: 4, shape: "O", cells: [[2, 0], [2, 1], [3, 0], [3, 1]] },
    ],
  },
  {
    id: 3,
    weight: 1,
    family: "irregular",
    pieces: [
      { order: 1, shape: "J", cells: [[0, 2], [0, 3], [1, 3], [2, 3]] },
      { order: 2, shape: "T", cells: [[2, 2], [3, 1], [3, 2], [3, 3]] },
      { order: 3, shape: "S", cells: [[0, 0], [0, 1], [1, 1], [1, 2]] },
      { order: 4, shape: "T", cells: [[1, 0], [2, 0], [2, 1], [3, 0]] },
    ],
  },
  {
    id: 4,
    weight: 0.75,
    family: "irregular",
    pieces: [
      { order: 1, shape: "L", cells: [[1, 3], [2, 3], [3, 2], [3, 3]] },
      { order: 2, shape: "L", cells: [[0, 2], [0, 3], [1, 2], [2, 2]] },
      { order: 3, shape: "L", cells: [[1, 1], [2, 1], [3, 0], [3, 1]] },
      { order: 4, shape: "L", cells: [[0, 0], [0, 1], [1, 0], [2, 0]] },
    ],
  },
  {
    id: 5,
    weight: 0.75,
    family: "horizontal",
    pieces: [
      { order: 1, shape: "J", cells: [[0, 2], [0, 3], [1, 3], [2, 3]] },
      { order: 2, shape: "J", cells: [[1, 2], [2, 2], [3, 2], [3, 3]] },
      { order: 3, shape: "I", cells: [[0, 1], [1, 1], [2, 1], [3, 1]] },
      { order: 4, shape: "I", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    ],
  },
  {
    id: 6,
    weight: 0.75,
    family: "square",
    pieces: [
      { order: 1, shape: "O", cells: [[0, 2], [0, 3], [1, 2], [1, 3]] },
      { order: 2, shape: "O", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { order: 3, shape: "J", cells: [[2, 3], [3, 1], [3, 2], [3, 3]] },
      { order: 4, shape: "J", cells: [[2, 0], [2, 1], [2, 2], [3, 0]] },
    ],
  },
  {
    id: 7,
    weight: 1,
    family: "vertical",
    pieces: [
      { order: 1, shape: "I", cells: [[3, 0], [3, 1], [3, 2], [3, 3]] },
      { order: 2, shape: "J", cells: [[1, 3], [2, 1], [2, 2], [2, 3]] },
      { order: 3, shape: "Z", cells: [[0, 2], [0, 3], [1, 1], [1, 2]] },
      { order: 4, shape: "L", cells: [[0, 0], [0, 1], [1, 0], [2, 0]] },
    ],
  },
  {
    id: 8,
    weight: 1,
    family: "irregular",
    pieces: [
      { order: 1, shape: "L", cells: [[0, 1], [0, 2], [0, 3], [1, 3]] },
      { order: 2, shape: "S", cells: [[1, 1], [1, 2], [2, 2], [2, 3]] },
      { order: 3, shape: "L", cells: [[2, 1], [3, 1], [3, 2], [3, 3]] },
      { order: 4, shape: "I", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    ],
  },
  {
    id: 9,
    weight: 0.75,
    family: "irregular",
    pieces: [
      { order: 1, shape: "T", cells: [[1, 3], [2, 2], [2, 3], [3, 3]] },
      { order: 2, shape: "T", cells: [[2, 1], [3, 0], [3, 1], [3, 2]] },
      { order: 3, shape: "T", cells: [[0, 1], [0, 2], [0, 3], [1, 2]] },
      { order: 4, shape: "T", cells: [[0, 0], [1, 0], [1, 1], [2, 0]] },
    ],
  },
  {
    id: 10,
    weight: 0.75,
    family: "vertical",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
      { order: 2, shape: "J", cells: [[1, 2], [1, 3], [2, 3], [3, 3]] },
      { order: 3, shape: "J", cells: [[2, 2], [3, 0], [3, 1], [3, 2]] },
      { order: 4, shape: "O", cells: [[1, 0], [1, 1], [2, 0], [2, 1]] },
    ],
  },
  {
    id: 11,
    weight: 1,
    family: "horizontal",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 3], [1, 3], [2, 3], [3, 3]] },
      { order: 2, shape: "T", cells: [[1, 2], [2, 1], [2, 2], [3, 2]] },
      { order: 3, shape: "T", cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
      { order: 4, shape: "J", cells: [[1, 0], [2, 0], [3, 0], [3, 1]] },
    ],
  },
  {
    id: 12,
    weight: 0.75,
    family: "irregular",
    pieces: [
      { order: 1, shape: "L", cells: [[0, 1], [0, 2], [0, 3], [1, 3]] },
      { order: 2, shape: "L", cells: [[0, 0], [1, 0], [1, 1], [1, 2]] },
      { order: 3, shape: "J", cells: [[2, 3], [3, 1], [3, 2], [3, 3]] },
      { order: 4, shape: "J", cells: [[2, 0], [2, 1], [2, 2], [3, 0]] },
    ],
  },
  {
    id: 13,
    weight: 0.75,
    family: "horizontal",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 3], [1, 3], [2, 3], [3, 3]] },
      { order: 2, shape: "O", cells: [[0, 1], [0, 2], [1, 1], [1, 2]] },
      { order: 3, shape: "O", cells: [[2, 1], [2, 2], [3, 1], [3, 2]] },
      { order: 4, shape: "I", cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
    ],
  },
  {
    id: 14,
    weight: 0.75,
    family: "irregular",
    pieces: [
      { order: 1, shape: "L", cells: [[0, 1], [0, 2], [0, 3], [1, 3]] },
      { order: 2, shape: "Z", cells: [[1, 2], [2, 2], [2, 3], [3, 3]] },
      { order: 3, shape: "Z", cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },
      { order: 4, shape: "L", cells: [[2, 0], [3, 0], [3, 1], [3, 2]] },
    ],
  },
  {
    id: 15,
    weight: 0.75,
    family: "vertical",
    pieces: [
      { order: 1, shape: "I", cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
      { order: 2, shape: "I", cells: [[3, 0], [3, 1], [3, 2], [3, 3]] },
      { order: 3, shape: "L", cells: [[1, 1], [1, 2], [1, 3], [2, 3]] },
      { order: 4, shape: "L", cells: [[1, 0], [2, 0], [2, 1], [2, 2]] },
    ],
  },
  {
    id: 16,
    weight: 0.4,
    family: "square",
    pieces: [
      { order: 1, shape: "O", cells: [[0, 2], [0, 3], [1, 2], [1, 3]] },
      { order: 2, shape: "O", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
      { order: 3, shape: "O", cells: [[2, 2], [2, 3], [3, 2], [3, 3]] },
      { order: 4, shape: "O", cells: [[2, 0], [2, 1], [3, 0], [3, 1]] },
    ],
  },
];

// ── Pure Math & PRNG Helpers ──────────────────────────────────────────────────

function clamp(value, min, max) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function deviceScale(cssWidth, cssHeight) {
  const raw = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  const safe = Number.isFinite(raw) && raw > 0 ? raw : 1;
  let dpr = safe >= 1.5 ? MAX_PIXEL_RATIO : 1;
  const longest = Math.max(cssWidth, cssHeight, 1);
  if (longest * dpr > MAX_CANVAS_EDGE) dpr = 1;
  return dpr;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 1831565813) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleInPlace(list, rng) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function mixSeed(seed, salt) {
  let h = Math.imul(seed | 0, 2654435761) >>> 0;
  h = (h ^ Math.imul(salt + 1, 2246822507)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function cellKey(col, row) {
  return (row + 1024) * 4096 + (col + 1024);
}

// ── Grid & Tetris Packing Engine ──────────────────────────────────────────────

function responsiveColumns(width, configured) {
  if (configured) return clamp(Math.round(configured), MIN_COLUMNS, MAX_COLUMNS);
  if (width >= 1024) return 16;
  if (width >= 640) return 12;
  return 8;
}

function computeGridMetrics(widthInput, heightInput, columnsInput) {
  const columns = clamp(Math.round(columnsInput), MIN_COLUMNS, MAX_COLUMNS);
  const width = Math.max(widthInput, 1);
  const height = Math.max(heightInput, 1);
  const cellSize = width / columns;
  const visibleRows = Math.max(1, Math.ceil(height / cellSize - 1e-9));
  const moduleCountY = Math.max(1, Math.ceil(visibleRows / 4));
  const virtualRows = moduleCountY * 4;
  return {
    columns,
    cellSize,
    visibleRows,
    virtualRows,
    extraRows: virtualRows - visibleRows,
    gridOffsetY: height - virtualRows * cellSize,
    moduleCountX: Math.floor(columns / 4),
    remainderCols: columns % 4,
    moduleCountY,
    galleryWidth: width,
    galleryHeight: height,
  };
}

function pieceBounds(cells) {
  let minC = Infinity;
  let maxC = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;
  for (const cell of cells) {
    if (cell.c < minC) minC = cell.c;
    if (cell.c > maxC) maxC = cell.c;
    if (cell.r < minR) minR = cell.r;
    if (cell.r > maxR) maxR = cell.r;
  }
  return { minC, maxC, minR, maxR };
}

function templateById(id) {
  return STACK_TEMPLATES.find((template) => template.id === id);
}

function templateProfile(template) {
  return template.pieces
    .map((piece) => {
      const cols = new Set(piece.cells.map((cell) => cell[0])).size;
      const rows = new Set(piece.cells.map((cell) => cell[1])).size;
      return `${piece.shape}${cols}x${rows}`;
    })
    .sort()
    .join(",");
}

function moduleIdAt(moduleIds, mx, my) {
  if (my < 0 || mx < 0 || my >= moduleIds.length) return 0;
  const row = moduleIds[my];
  if (!row || mx >= row.length) return 0;
  return row[mx] ?? 0;
}

function pickWeightedTemplate(rng, moduleIds, mx, my, usage, recent, placed) {
  const left = moduleIdAt(moduleIds, mx - 1, my);
  const right = moduleIdAt(moduleIds, mx + 1, my);
  const above = moduleIdAt(moduleIds, mx, my - 1);
  const below = moduleIdAt(moduleIds, mx, my + 1);
  const forbidden = new Set();
  if (left) forbidden.add(left);
  if (right) forbidden.add(right);
  if (above) forbidden.add(above);
  if (below) forbidden.add(below);

  const candidates = STACK_TEMPLATES.filter((t) => !forbidden.has(t.id));
  const pool = candidates.length > 0 ? candidates : STACK_TEMPLATES;
  const neighborProfiles = new Set();
  for (const id of [left, right, above, below]) {
    const neighbor = templateById(id);
    if (neighbor) neighborProfiles.add(templateProfile(neighbor));
  }

  const scored = pool.map((template) => {
    let weight = template.weight;
    const used = usage[template.id] ?? 0;
    weight /= 1 + used;
    if (recent.includes(template.id)) weight *= 0.18;
    if (recent.slice(-3).includes(template.id)) weight *= 0.35;
    const diagonals = [
      moduleIdAt(moduleIds, mx - 1, my - 1),
      moduleIdAt(moduleIds, mx + 1, my - 1),
      moduleIdAt(moduleIds, mx - 1, my + 1),
      moduleIdAt(moduleIds, mx + 1, my + 1),
    ];
    if (diagonals.includes(template.id)) weight *= 0.3;
    if (neighborProfiles.has(templateProfile(template))) weight *= 0.28;
    const leftFamily = templateById(left)?.family;
    const belowFamily = templateById(below)?.family;
    if (leftFamily === template.family || belowFamily === template.family) {
      weight *= 0.62;
    }
    const row = moduleIds[my] ?? [];
    if (mx >= 3 && row[mx - 3] === row[mx - 1] && row[mx - 2] === template.id) {
      weight *= 0.12;
    }
    if (
      my + 3 < moduleIds.length &&
      moduleIdAt(moduleIds, mx, my + 3) === moduleIdAt(moduleIds, mx, my + 1) &&
      moduleIdAt(moduleIds, mx, my + 2) === template.id
    ) {
      weight *= 0.12;
    }
    if (mx >= 2 && row[mx - 2] === template.id) weight *= 0.4;
    if (moduleIdAt(moduleIds, mx, my + 2) === template.id) weight *= 0.4;
    if (placed > 0 && mx === (moduleIds[my]?.length ?? 0) - 1) {
      const proposed = row.slice();
      proposed[mx] = template.id;
      for (let other = 0; other < moduleIds.length; other++) {
        if (other === my) continue;
        const otherRow = moduleIds[other];
        if (otherRow && otherRow.every((id, index) => id > 0 && id === proposed[index])) {
          weight *= 0.08;
        }
      }
    }
    return { template, weight: Math.max(weight, 0.001) };
  });

  let total = 0;
  for (const item of scored) total += item.weight;
  let ticket = rng() * total;
  for (const item of scored) {
    ticket -= item.weight;
    if (ticket <= 0) return item.template;
  }
  return scored[scored.length - 1]?.template ?? STACK_TEMPLATES[0];
}

function createPiece(id, shape, cells, moduleKey, moduleOrder) {
  const bounds = pieceBounds(cells);
  const height = bounds.maxR - bounds.minR + 1;
  const spawnMinR = -height;
  return {
    id,
    shape,
    cells,
    ...bounds,
    moduleKey,
    moduleOrder,
    spawnMinR,
    finalMinR: bounds.minR,
    fallDistance: bounds.minR - spawnMinR,
    spawnTick: -1,
    settleTick: -1,
  };
}

function buildLayout(grid, seed) {
  const rng = mulberry32(seed);
  const occupancy = new Int16Array(grid.columns * grid.virtualRows);
  occupancy.fill(-1);
  const pieces = [];
  const moduleIds = Array.from({ length: grid.moduleCountY }, () =>
    Array(grid.moduleCountX).fill(0)
  );
  const usage = Array(STACK_TEMPLATES.length + 1).fill(0);
  const recent = [];
  let placed = 0;
  const startOffset =
    grid.moduleCountX > 0 ? Math.floor(rng() * grid.moduleCountX) : 0;

  for (let step = 0; step < grid.moduleCountY; step++) {
    const my = grid.moduleCountY - 1 - step;
    const reverse = (step + startOffset) % 2 === 1;
    for (let colStep = 0; colStep < grid.moduleCountX; colStep++) {
      const mx = reverse
        ? (startOffset + grid.moduleCountX - 1 - colStep) % grid.moduleCountX
        : (startOffset + colStep) % grid.moduleCountX;
      const template = pickWeightedTemplate(
        rng,
        moduleIds,
        mx,
        my,
        usage,
        recent,
        placed
      );
      moduleIds[my][mx] = template.id;
      usage[template.id] = (usage[template.id] ?? 0) + 1;
      recent.push(template.id);
      if (recent.length > 8) recent.shift();
      placed += 1;
      const originC = mx * 4;
      const originR = my * 4;
      for (const piece of template.pieces) {
        const cells = piece.cells.map(([c, r]) => ({
          c: c + originC,
          r: r + originR,
        }));
        const created = createPiece(
          pieces.length,
          piece.shape,
          cells,
          my * 64 + mx,
          piece.order
        );
        pieces.push(created);
        for (const cell of cells) {
          occupancy[cell.r * grid.columns + cell.c] = created.id;
        }
      }
    }
  }

  const remainderStart = grid.moduleCountX * 4;
  for (let col = remainderStart; col < grid.columns; col++) {
    for (let my = grid.moduleCountY - 1; my >= 0; my--) {
      const originR = my * 4;
      const cells = [
        { c: col, r: originR },
        { c: col, r: originR + 1 },
        { c: col, r: originR + 2 },
        { c: col, r: originR + 3 },
      ];
      const created = createPiece(
        pieces.length,
        "I",
        cells,
        1000 + col,
        grid.moduleCountY - my
      );
      pieces.push(created);
      for (const cell of cells) {
        occupancy[cell.r * grid.columns + cell.c] = created.id;
      }
    }
  }

  return { pieces, occupancy };
}

function pieceHasSupport(piece, settled, grid) {
  for (const cell of piece.cells) {
    const below = cell.r + 1;
    const selfBelow = piece.cells.some(
      (other) => other.c === cell.c && other.r === below
    );
    if (selfBelow) continue;
    if (below >= grid.virtualRows) return true;
    if (settled.has(cellKey(cell.c, below))) return true;
  }
  return false;
}

function pathIsClear(piece, spawnMinR, settled, fallingOcc) {
  const startShift = spawnMinR - piece.minR;
  for (let shift = startShift; shift <= 0; shift++) {
    for (const cell of piece.cells) {
      const row = cell.r + shift;
      if (row < 0) continue;
      const key = cellKey(cell.c, row);
      if (settled.has(key) || fallingOcc.has(key)) return false;
    }
  }
  return true;
}

function dropPathKeys(piece, fromMinR) {
  const keys = new Set();
  const startShift = fromMinR - piece.minR;
  for (let shift = startShift; shift <= 0; shift++) {
    for (const cell of piece.cells) {
      const row = cell.r + shift;
      if (row < 0) continue;
      keys.add(cellKey(cell.c, row));
    }
  }
  return keys;
}

function blocksUnsettledPath(piece, pieces, pending, falling) {
  const finals = new Set(piece.cells.map((cell) => cellKey(cell.c, cell.r)));
  for (const other of pieces) {
    if (other.id === piece.id) continue;
    let fromMinR = null;
    if (pending.has(other.id)) fromMinR = other.spawnMinR;
    else {
      const active = falling.find((item) => item.piece.id === other.id);
      if (active) fromMinR = active.row;
    }
    if (fromMinR === null) continue;
    const path = dropPathKeys(other, fromMinR);
    for (const key of finals) {
      if (path.has(key)) return true;
    }
  }
  return false;
}

function lowestIncompleteFromBottom(settled, grid) {
  for (let r = grid.virtualRows - 1; r >= 0; r--) {
    let full = true;
    for (let c = 0; c < grid.columns; c++) {
      if (!settled.has(cellKey(c, r))) {
        full = false;
        break;
      }
    }
    if (!full) return grid.virtualRows - 1 - r;
  }
  return grid.virtualRows;
}

function pieceHeightInRows(piece) {
  return piece.maxR - piece.minR + 1;
}

function buildAnimationSchedule(layout, grid, stackRange, fallSpacing, seed) {
  const rng = mulberry32(mixSeed(seed, 91));
  const pieces = layout.pieces.map((piece) => ({ ...piece }));
  const pending = new Set(pieces.map((piece) => piece.id));
  const falling = [];
  const settled = new Set();
  const moduleSettledOrder = new Map();
  const range = clamp(Math.round(stackRange), 4, 16);
  const spacing = clamp(Math.round(fallSpacing), 1, 12);
  let tick = 0;
  let lastSpawnTick = -1;
  let previousShapeHeight = 0;
  const maxTicks = pieces.length * (grid.virtualRows + spacing + 16) + 80;

  const fallingOccupancy = () => {
    const occ = new Set();
    for (const item of falling) {
      const shift = item.row - item.piece.minR;
      for (const cell of item.piece.cells) {
        occ.add(cellKey(cell.c, cell.r + shift));
      }
    }
    return occ;
  };

  const moduleReady = (piece) => {
    const done = moduleSettledOrder.get(piece.moduleKey) ?? 0;
    return piece.moduleOrder === done + 1;
  };

  while ((pending.size > 0 || falling.length > 0) && tick < maxTicks) {
    for (let i = falling.length - 1; i >= 0; i--) {
      const item = falling[i];
      if (item.row >= item.piece.finalMinR) {
        item.piece.settleTick = tick;
        for (const cell of item.piece.cells) {
          settled.add(cellKey(cell.c, cell.r));
        }
        moduleSettledOrder.set(
          item.piece.moduleKey,
          (moduleSettledOrder.get(item.piece.moduleKey) ?? 0) + 1
        );
        falling.splice(i, 1);
      }
    }

    const occ = fallingOccupancy();
    const incomplete = lowestIncompleteFromBottom(settled, grid);
    const eligible = [];
    const deferred = [];

    for (const id of pending) {
      const piece = pieces[id];
      if (!moduleReady(piece)) continue;
      if (!pieceHasSupport(piece, settled, grid)) continue;
      if (!pathIsClear(piece, piece.spawnMinR, settled, occ)) continue;
      if (blocksUnsettledPath(piece, pieces, pending, falling)) continue;
      const pieceTop = grid.virtualRows - piece.minR;
      if (pieceTop <= incomplete + range) eligible.push(piece);
      else deferred.push(piece);
    }

    let pool = eligible;
    if (pool.length === 0 && falling.length === 0) pool = deferred;
    if (pool.length === 0 && falling.length === 0 && pending.size > 0) {
      pool = pieces.filter(
        (piece) =>
          pending.has(piece.id) &&
          pieceHasSupport(piece, settled, grid) &&
          pathIsClear(piece, piece.spawnMinR, settled, occ) &&
          !blocksUnsettledPath(piece, pieces, pending, falling)
      );
    }

    const ranked = shuffleInPlace(pool.slice(), rng);
    ranked.sort((a, b) => {
      const ha = grid.virtualRows - a.minR;
      const hb = grid.virtualRows - b.minR;
      if (range <= 6) return ha - hb || a.minC - b.minC;
      return hb - ha || a.minC - b.minC;
    });
    const biased = shuffleInPlace(
      ranked.slice(0, Math.min(ranked.length, 8)),
      rng
    ).concat(ranked.slice(8));

    const spawnInterval = lastSpawnTick < 0 ? 0 : previousShapeHeight + spacing;
    const canSpawn =
      lastSpawnTick < 0 || tick - lastSpawnTick >= spawnInterval;

    if (canSpawn) {
      const usedCols = new Set();
      for (const item of falling) {
        for (let c = item.piece.minC; c <= item.piece.maxC; c++) {
          usedCols.add(c);
        }
      }
      for (const piece of biased) {
        let overlap = false;
        for (let c = piece.minC; c <= piece.maxC; c++) {
          if (usedCols.has(c)) {
            overlap = true;
            break;
          }
        }
        if (overlap) continue;
        if (!pathIsClear(piece, piece.spawnMinR, settled, occ)) continue;
        if (blocksUnsettledPath(piece, pieces, pending, falling)) continue;
        piece.spawnTick = tick;
        pending.delete(piece.id);
        falling.push({ piece, row: piece.spawnMinR });
        lastSpawnTick = tick;
        previousShapeHeight = pieceHeightInRows(piece);
        break;
      }
    }

    for (const item of falling) item.row += 1;
    tick += 1;
  }

  return { pieces, totalFallTicks: Math.max(1, tick) };
}

function gapCloseTicksFor(schedule, gap, rowMerge) {
  if (gap <= 0 || rowMerge) return 0;
  return Math.max(4, Math.round(schedule.totalFallTicks * GAP_CLOSE_FRACTION));
}

function sampleAnimation(schedule, progress, gap, rowMerge) {
  const settledPoses = () =>
    schedule.pieces.map((piece) => ({
      id: piece.id,
      minRow: piece.finalMinR,
      settled: true,
    }));

  if (progress <= 0) {
    return { poses: [], complete: false, closing: false, closeProgress: 0 };
  }
  if (progress >= 1) {
    return {
      poses: settledPoses(),
      complete: true,
      closing: false,
      closeProgress: 1,
    };
  }

  const fallTicks = Math.max(1, schedule.totalFallTicks);
  const closeTicks = gapCloseTicksFor(schedule, gap, rowMerge);
  const total = fallTicks + closeTicks;
  const raw = progress * total;

  if (closeTicks > 0 && raw >= fallTicks) {
    return {
      poses: settledPoses(),
      complete: false,
      closing: true,
      closeProgress: clamp((raw - fallTicks) / closeTicks, 0, 1),
    };
  }

  const tick = Math.min(fallTicks, Math.floor(raw));
  const poses = [];
  for (const piece of schedule.pieces) {
    if (piece.spawnTick < 0 || tick < piece.spawnTick) continue;
    if (tick >= piece.settleTick) {
      poses.push({ id: piece.id, minRow: piece.finalMinR, settled: true });
    } else {
      poses.push({
        id: piece.id,
        minRow: piece.spawnMinR + (tick - piece.spawnTick),
        settled: false,
      });
    }
  }
  return { poses, complete: false, closing: false, closeProgress: 0 };
}

function animationPaintToken(schedule, progress, gap, rowMerge) {
  if (progress <= 0) return "hold";
  if (progress >= 1) return "done";
  const fallTicks = Math.max(1, schedule.totalFallTicks);
  const closeTicks = gapCloseTicksFor(schedule, gap, rowMerge);
  const total = fallTicks + closeTicks;
  const raw = progress * total;
  if (closeTicks > 0 && raw >= fallTicks) {
    return `c${Math.round(clamp((raw - fallTicks) / closeTicks, 0, 1) * 100)}`;
  }
  return `f${Math.min(fallTicks, Math.floor(raw))}`;
}

// ── Pixel-Snapped Canvas Compositing Helpers ──────────────────────────────────

function snapEdge(value, dpr) {
  return Math.round(value * dpr) / dpr;
}

function cellRect(grid, col, row) {
  return {
    x: col * grid.cellSize,
    y: grid.gridOffsetY + row * grid.cellSize,
    size: grid.cellSize,
  };
}

function collectPoseCells(schedule, poses) {
  const cells = [];
  for (const pose of poses) {
    const piece = schedule.pieces[pose.id];
    if (!piece) continue;
    const shift = pose.minRow - piece.minR;
    for (const cell of piece.cells) {
      cells.push({ c: cell.c, r: cell.r + shift });
    }
  }
  return cells;
}

function mergedRowsFromSettled(schedule, poses, grid) {
  const merged = new Uint8Array(grid.virtualRows);
  const settledCounts = new Uint16Array(grid.virtualRows);
  for (const pose of poses) {
    if (!pose.settled) continue;
    const piece = schedule.pieces[pose.id];
    if (!piece) continue;
    const shift = pose.minRow - piece.minR;
    for (const cell of piece.cells) {
      const row = cell.r + shift;
      if (row < 0 || row >= grid.virtualRows) continue;
      settledCounts[row] += 1;
    }
  }
  for (let row = 0; row < grid.virtualRows; row++) {
    if (settledCounts[row] >= grid.columns) merged[row] = 1;
  }
  return merged;
}

function allRowsMerged(mergedRows) {
  if (mergedRows.length === 0) return false;
  for (let row = 0; row < mergedRows.length; row++) {
    if (mergedRows[row] !== 1) return false;
  }
  return true;
}

function effectiveGapPx(gap, cellSize) {
  const requested = clamp(gap, 0, 20);
  if (requested <= 0) return 0;
  const maxGap = Math.max(0, cellSize - MIN_CELL_INTERIOR);
  return Math.min(requested, maxGap, cellSize * 0.45);
}

function safePixelRatio(dpr) {
  return Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
}

function minSafeGapPx(dpr) {
  return MIN_SAFE_GAP_DEVICE_PX / safePixelRatio(dpr);
}

function deviceGapPixels(gapPx, dpr, minimumPx) {
  const safeDpr = safePixelRatio(dpr);
  const minDev = Math.max(
    MIN_SAFE_GAP_DEVICE_PX,
    Math.round(Math.max(0, minimumPx) * safeDpr)
  );
  const gapDev = Math.round(Math.max(0, gapPx) * safeDpr);
  return Math.max(minDev, gapDev);
}

function gapCloseVisual(configuredGapPx, closeProgress, dpr) {
  const minSafe = minSafeGapPx(dpr);
  const progress = clamp(closeProgress, 0, 1);
  if (configuredGapPx <= minSafe + 1e-6) {
    return { gapPx: configuredGapPx, opacity: 1 - progress, fading: true };
  }
  if (progress <= GAP_SHRINK_PORTION) {
    const t = GAP_SHRINK_PORTION <= 0 ? 1 : progress / GAP_SHRINK_PORTION;
    return {
      gapPx: configuredGapPx + (minSafe - configuredGapPx) * t,
      opacity: 1,
      fading: false,
    };
  }
  const fadeSpan = Math.max(1e-6, 1 - GAP_SHRINK_PORTION);
  const t = (progress - GAP_SHRINK_PORTION) / fadeSpan;
  return { gapPx: minSafe, opacity: 1 - clamp(t, 0, 1), fading: true };
}

function cellDeviceRect(grid, col, row, width, dpr) {
  const safeDpr = safePixelRatio(dpr);
  const x0 = Math.round(col * grid.cellSize * safeDpr);
  const x1 =
    col >= grid.columns - 1
      ? Math.round(width * safeDpr)
      : Math.round((col + 1) * grid.cellSize * safeDpr);
  const y0 = Math.round((grid.gridOffsetY + row * grid.cellSize) * safeDpr);
  const y1 = Math.round(
    (grid.gridOffsetY + (row + 1) * grid.cellSize) * safeDpr
  );
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

function interiorDeviceRect(cell, gapDev) {
  const insetStart = Math.floor(gapDev / 2);
  const insetEnd = gapDev - insetStart;
  const x = cell.x + insetStart;
  const y = cell.y + insetStart;
  const w = cell.w - insetStart - insetEnd;
  const h = cell.h - insetStart - insetEnd;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

function minCellDeviceSize(grid, width, dpr) {
  let minSize = Infinity;
  for (let col = 0; col < grid.columns; col++) {
    const rect = cellDeviceRect(grid, col, 0, width, dpr);
    if (rect.w > 0 && rect.w < minSize) minSize = rect.w;
  }
  const rowRect = cellDeviceRect(grid, 0, 0, width, dpr);
  if (rowRect.h > 0 && rowRect.h < minSize) minSize = rowRect.h;
  return Number.isFinite(minSize) ? minSize : 1;
}

function paintUnifiedOccupiedCells(
  ctx,
  cells,
  grid,
  width,
  height,
  dpr,
  gapDev,
  insetInterior
) {
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  for (const cell of cells) {
    const rect = cellDeviceRect(grid, cell.c, cell.r, width, dpr);
    if (rect.y + rect.h <= 0 || rect.y >= bh) continue;
    if (rect.x + rect.w <= 0 || rect.x >= bw) continue;
    if (insetInterior) {
      const inner = interiorDeviceRect(rect, gapDev);
      if (inner) ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
    } else if (rect.w > 0 && rect.h > 0) {
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
  }
}

function ensureBuffer(canvas, width, height, dpr) {
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
    return true;
  }
  return false;
}

function paintMaskedTransition({
  ctx,
  width,
  height,
  dpr,
  baseSlide,
  incomingSlide,
  grid,
  schedule,
  animation,
  gap,
  gapColor,
  rowMerge,
  buffers,
}) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  if (animation.complete) {
    ctx.drawImage(incomingSlide, 0, 0, width, height);
    return;
  }

  ctx.drawImage(baseSlide, 0, 0, width, height);

  if (animation.poses.length === 0) return;

  const cells = collectPoseCells(schedule, animation.poses);
  if (cells.length === 0) return;

  const configuredGap = effectiveGapPx(gap, grid.cellSize);
  const bw = Math.max(1, Math.round(width * dpr));
  const bh = Math.max(1, Math.round(height * dpr));

  ensureBuffer(buffers.mask, width, height, dpr);
  ensureBuffer(buffers.layer, width, height, dpr);
  ensureBuffer(buffers.gapLayer, width, height, dpr);

  const mctx = buffers.mask.getContext("2d");
  const lctx = buffers.layer.getContext("2d");
  const gctx = buffers.gapLayer.getContext("2d");
  if (!mctx || !lctx || !gctx) return;

  if (animation.closing && configuredGap > 0) {
    const closeVisual = gapCloseVisual(configuredGap, animation.closeProgress, dpr);
    const maxSafeGapDev = Math.max(
      MIN_SAFE_GAP_DEVICE_PX,
      minCellDeviceSize(grid, width, dpr) - MIN_CELL_INTERIOR
    );
    const safeGapDev = Math.min(
      maxSafeGapDev,
      deviceGapPixels(closeVisual.gapPx, dpr, minSafeGapPx(dpr))
    );

    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.clearRect(0, 0, bw, bh);
    mctx.fillStyle = "#ffffff";
    paintUnifiedOccupiedCells(mctx, cells, grid, width, height, dpr, safeGapDev, true);

    if (closeVisual.fading) {
      ctx.drawImage(incomingSlide, 0, 0, width, height);
      gctx.setTransform(1, 0, 0, 1, 0, 0);
      gctx.clearRect(0, 0, bw, bh);
      gctx.fillStyle = gapColor;
      paintUnifiedOccupiedCells(gctx, cells, grid, width, height, dpr, safeGapDev, false);
      gctx.globalCompositeOperation = "destination-out";
      gctx.drawImage(buffers.mask, 0, 0);
      gctx.globalCompositeOperation = "source-over";
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = closeVisual.opacity;
      ctx.drawImage(buffers.gapLayer, 0, 0);
      ctx.restore();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = gapColor;
    paintUnifiedOccupiedCells(ctx, cells, grid, width, height, dpr, safeGapDev, false);
    ctx.restore();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.clearRect(0, 0, width, height);
    lctx.drawImage(incomingSlide, 0, 0, width, height);
    lctx.globalCompositeOperation = "destination-in";
    lctx.drawImage(buffers.mask, 0, 0, width, height);
    lctx.globalCompositeOperation = "source-over";
    ctx.drawImage(buffers.layer, 0, 0, width, height);
    return;
  }

  const seamless = configuredGap <= 0;
  const inset = configuredGap / 2;
  const mergedRows =
    !seamless && rowMerge ? mergedRowsFromSettled(schedule, animation.poses, grid) : null;

  mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mctx.clearRect(0, 0, width, height);
  mctx.fillStyle = "#ffffff";

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  if (!seamless) {
    ctx.fillStyle = gapColor;
  }

  for (const cell of cells) {
    if (mergedRows && cell.r >= 0 && cell.r < mergedRows.length && mergedRows[cell.r] === 1) {
      continue;
    }
    const rect = cellRect(grid, cell.c, cell.r);
    if (rect.y + rect.size <= 0 || rect.y >= height) continue;
    if (rect.x + rect.size <= 0 || rect.x >= width) continue;
    const x0 = snapEdge(rect.x, dpr);
    const y0 = snapEdge(rect.y, dpr);
    const x1 = snapEdge(rect.x + rect.size, dpr);
    const y1 = snapEdge(rect.y + rect.size, dpr);
    const cw = Math.max(0, x1 - x0);
    const ch = Math.max(0, y1 - y0);
    if (cw <= 0 || ch <= 0) continue;

    if (!seamless) {
      ctx.fillRect(x0, y0, cw, ch);
    }
    if (seamless) {
      mctx.fillRect(x0, y0, cw + 1 / dpr, ch + 1 / dpr);
    } else {
      const ix0 = snapEdge(rect.x + inset, dpr);
      const iy0 = snapEdge(rect.y + inset, dpr);
      const ix1 = snapEdge(rect.x + rect.size - inset, dpr);
      const iy1 = snapEdge(rect.y + rect.size - inset, dpr);
      mctx.fillRect(ix0, iy0, Math.max(0, ix1 - ix0), Math.max(0, iy1 - iy0));
    }
  }

  if (mergedRows) {
    const mergedComplete = allRowsMerged(mergedRows);
    for (let row = 0; row < mergedRows.length; row++) {
      if (mergedRows[row] !== 1) continue;
      const y = grid.gridOffsetY + row * grid.cellSize;
      const rowBottom = y + grid.cellSize;
      if (rowBottom <= 0 || y >= height) continue;
      if (!mergedComplete) {
        const gy0 = snapEdge(y, dpr);
        const gy1 = snapEdge(rowBottom, dpr);
        const gh = Math.max(0, gy1 - gy0);
        if (gh > 0) ctx.fillRect(0, gy0, width, gh);
      }
      let top = y;
      let bottom = rowBottom;
      const atBottom = rowBottom >= height - 1e-6;
      if (!mergedComplete) {
        const topExposed = row === 0 || mergedRows[row - 1] !== 1;
        const bottomExposed = row === mergedRows.length - 1 || mergedRows[row + 1] !== 1;
        if (topExposed && snapEdge(y, dpr) > 0) top = y + inset;
        if (bottomExposed && !atBottom) bottom = rowBottom - inset;
      }
      const y0 = snapEdge(top, dpr);
      const y1 = snapEdge(bottom, dpr);
      let rh = Math.max(0, y1 - y0);
      if (rh <= 0) continue;
      const joinsNext = mergedComplete || (row < mergedRows.length - 1 && mergedRows[row + 1] === 1);
      if (joinsNext || atBottom) rh += 1 / dpr;
      mctx.fillRect(0, y0, width, rh);
    }
  }

  ctx.restore();

  lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lctx.clearRect(0, 0, width, height);
  lctx.drawImage(incomingSlide, 0, 0, width, height);
  lctx.globalCompositeOperation = "destination-in";
  lctx.drawImage(buffers.mask, 0, 0, width, height);
  lctx.globalCompositeOperation = "source-over";
  ctx.drawImage(buffers.layer, 0, 0, width, height);
}

// ── Vector Drawing Helpers (Lowkey Editorial Craft) ───────────────────────────

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawTopHairline(ctx, width, edge, ruleColor, labelColor, label) {
  // Exact pixel match with .vx-tetris-hud top: clamp(14px, 3vw, 24px) + 44px chapter height
  const hudTop = clamp(width * 0.03, 14, 24);
  const labelMidY = hudTop + 22;
  const ruleY = hudTop + 47;
  ctx.save();
  ctx.font = `600 13px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = labelColor;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(label, edge, labelMidY);

  ctx.strokeStyle = ruleColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(edge, ruleY);
  ctx.lineTo(width - edge, ruleY);
  ctx.stroke();
  ctx.restore();
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// The screenshot reaches Lee, but the current drawing and the call are unplugged.
// All four objects are painted once into the same cached slide as the headline.
function drawScatteredTools(ctx, x, y, width, height) {
  const { ink, lemon, vermilion, paper } = PALETTE;
  const w = width * 0.385;
  const h = Math.min(height * 0.35, w * 0.61); // Guaranteed sleek landscape rectangle on every resolution
  const size = clamp(Math.min(w / 12.5, h / 4.2), 10.5, 19);
  const weight = clamp(width / 245, 1.5, 2.8);
  const gap = width - 2 * w;
  const row = Math.max(h * 0.62, height * 0.255);
  const lower = Math.min(height - h * 0.62, height - row);

  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  function label(text, cx, cy, font, color, maxWidth = w * 0.88) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.fillText(text, cx, cy, maxWidth);
  }

  function plate(fill) {
    ctx.lineWidth = weight;
    ctx.strokeStyle = ink;
    ctx.fillStyle = fill;
    ctx.shadowColor = ink;
    ctx.shadowOffsetX = weight * 1.4;
    ctx.shadowOffsetY = weight * 2;
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.stroke();
  }

  function cable(color) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = weight * 4;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = weight * 2;
    ctx.stroke();
  }

  function plug(cx, cy, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(weight, weight);
    ctx.fillStyle = ink;
    ctx.fillRect(-5, -3, 6, 6);
    ctx.fillRect(1, -1, 5, 2);
    ctx.fillStyle = lemon;
    ctx.fillRect(-3, -2, 1, 4);
    ctx.restore();
  }

  // Work in the middle gutter so the cable ends never cross a label.
  ctx.save();
  ctx.translate(w, 0);
  ctx.beginPath();
  ctx.moveTo(-8, lower);
  ctx.bezierCurveTo(gap * .55, lower, gap * .7, height * .46, gap * .5, height * .45);
  ctx.bezierCurveTo(gap * .28, height * .44, gap * .36, height * .64, gap * .63, height * .49);
  ctx.bezierCurveTo(gap * .84, height * .36, gap * .68, row, gap + 8, row);
  cable(vermilion);

  ctx.beginPath();
  ctx.moveTo(-8, row);
  ctx.bezierCurveTo(gap * .26, row, gap * .22, height * .12, gap * .45, height * .14);
  ctx.moveTo(gap + 8, lower);
  ctx.bezierCurveTo(gap * .75, lower, gap * .83, height * .88, gap * .55, height * .86);
  cable(paper);
  plug(gap * .45, height * .14, .12);
  plug(gap * .55, height * .86, Math.PI + .12);
  ctx.strokeStyle = ink;
  ctx.lineWidth = weight;
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(gap / 2, height / 2);
    ctx.scale(side, side);
    ctx.translate(gap * .16, -height * .36);
    ctx.beginPath();
    ctx.moveTo(0, -weight * 2);
    ctx.lineTo(weight * 3, -weight * 5);
    ctx.moveTo(weight, weight);
    ctx.lineTo(weight * 5, weight * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  const heading = `800 ${size}px "DM Sans", sans-serif`;
  const hand = `700 ${size * 1.55}px "Caveat", cursive`;

  // 1. Mina's wide landscape taped board card, with the new v3 step circled in red.
  ctx.save();
  ctx.translate(w * .5, row);
  ctx.rotate(-.048);
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
  plate(lemon);
  ctx.fillStyle = "#efc99a";
  ctx.fillRect(-w * .16, -h * .6, w * .32, h * .19);
  label("Mina · Board", 0, -h * .24, heading, ink);
  ctx.beginPath();
  ctx.moveTo(-w * .36, h * .14);
  ctx.lineTo(w * .08, h * .14);
  ctx.stroke();
  for (const pos of [-.34, -.14, .06]) {
    drawRoundedRect(ctx, w * (pos - .065), h * .01, w * .13, h * .25, 3);
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(w * .15, -h * .04);
  ctx.bezierCurveTo(-w * .03, -h * .14, -w * .1, h * .44, w * .08, h * .37);
  ctx.bezierCurveTo(w * .23, h * .31, w * .21, -h * .12, w * .02, -h * .03);
  ctx.strokeStyle = PALETTE.vermilionInk;
  ctx.stroke();
  label("v3", w * .33, h * .14, hand, ink, w * .22);
  ctx.restore();

  // 2. Wide landscape Chat attachment sheet carrying the stale v2 screenshot.
  ctx.save();
  ctx.translate(w * .5, lower);
  ctx.rotate(.032);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2);
  ctx.lineTo(w * .38, -h / 2);
  ctx.lineTo(w / 2, -h * .22);
  ctx.lineTo(w / 2, h / 2);
  ctx.lineTo(-w / 2, h / 2);
  ctx.closePath();
  plate("#fffefa");
  ctx.beginPath();
  ctx.moveTo(w * .38, -h / 2);
  ctx.lineTo(w * .38, -h * .22);
  ctx.lineTo(w / 2, -h * .22);
  ctx.stroke();
  label("Chat", -w * .04, -h * .21, heading, ink);
  drawRoundedRect(ctx, -w * .42, 0, w * .84, h * .36, 5);
  ctx.fillStyle = "#ffd0bd";
  ctx.fill();
  label("flow-v2.png", 0, h * .18, `700 ${size * 0.96}px "JetBrains Mono", monospace`, ink);
  ctx.restore();

  // 3. Wide landscape Obsidian Code window still pinned to sync(v2).
  ctx.save();
  ctx.translate(width - w / 2, row);
  ctx.rotate(.038);
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h, 8);
  plate(ink);
  // Subtle IDE top bar divider + status dots
  ctx.strokeStyle = "rgba(250, 244, 236, 0.16)";
  ctx.lineWidth = Math.max(1, weight * 0.55);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 10, -h * .09);
  ctx.lineTo(w / 2 - 10, -h * .09);
  ctx.stroke();
  [-.38, -.32, -.26].forEach((dx, idx) => {
    ctx.beginPath();
    ctx.arc(w * dx, -h * .28, Math.max(2.2, weight * 1.15), 0, Math.PI * 2);
    ctx.fillStyle = idx === 0 ? vermilion : idx === 1 ? lemon : "rgba(250, 244, 236, 0.35)";
    ctx.fill();
  });
  label("Lee · Code", w * .06, -h * .28, heading, paper);
  label("sync(v2)", 0, h * .2, `700 ${size * 1.2}px "JetBrains Mono", monospace`, lemon);
  ctx.restore();

  // 4. Wide landscape Coral Voice bubble with waveform + question.
  ctx.save();
  ctx.translate(width - w / 2, lower);
  ctx.rotate(-.036);
  ctx.beginPath();
  ctx.moveTo(-w * .24, h * .34);
  ctx.lineTo(-w * .36, h * .65);
  ctx.lineTo(-w * .08, h * .34);
  ctx.fillStyle = ink;
  ctx.fill();
  drawRoundedRect(ctx, -w / 2, -h / 2, w, h * .92, h * .26);
  plate("#ff7955");
  label("Sam", -w * .2, -h * .22, heading, ink);
  [ .11, .22, .14, .26, .09, .18 ].forEach((bar, i) => {
    ctx.fillRect(w * (.02 + i * .044), -h * (.22 + bar / 2), weight * 1.35, h * bar);
  });
  label("Which one?", 0, h * .15, hand, ink);
  ctx.restore();
  ctx.restore();
}

function renderPaperSlide(canvas, width, height, dpr) {
  ensureBuffer(canvas, width, height, dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PALETTE.paper;
  ctx.fillRect(0, 0, width, height);

  const compact = width < 820;
  const edge = clamp(width * .055, 22, 80);
  const available = width - 2 * edge;
  const leftW = compact ? available : available * .51;
  drawTopHairline(ctx, width, edge, PALETTE.paperRule, PALETTE.slate, "Before Voxa");

  ctx.save();
  const lines = ["FOUR TABS OPEN,", "NOBODY LOOKING", "AT THE SAME THING."];
  const display = '"Anton", "Bebas Neue", Impact, sans-serif';
  ctx.font = `400 100px ${display}`;
  const longest = Math.max(...lines.map(line => ctx.measureText(line).width));
  const titleSize = Math.min(leftW * 100 / longest, height * (compact ? .094 : .13), compact ? 72 : 108);
  const startY = compact ? 87 + titleSize : height * .34;
  const lineH = titleSize * 1.03;
  ctx.font = `400 ${titleSize}px ${display}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  lines.forEach((line, index) => {
    ctx.fillStyle = index === 2 ? PALETTE.vermilionInk : PALETTE.ink;
    ctx.fillText(line, edge, startY + index * lineH, leftW);
  });

  const bodySize = compact ? 15 : clamp(width * .0135, 16, 20);
  ctx.font = `500 ${bodySize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.slate;
  const copy = "Mina’s board is on v3. Lee is coding from the v2 screenshot in chat. Sam has to ask which one to follow.";
  const bodyLines = wrapTextLines(ctx, copy, compact ? leftW : Math.min(leftW, 490));
  let bodyY = startY + lineH * 2 + (compact ? 27 : 38);
  for (const line of bodyLines) {
    ctx.fillText(line, edge, bodyY);
    bodyY += bodySize * 1.4;
  }
  ctx.fillStyle = PALETTE.vermilionInk;
  ctx.font = `700 ${compact ? 22 : 26}px "Caveat", cursive`;
  ctx.fillText("Scroll to bring them together", edge, bodyY + 11, leftW);
  ctx.restore();

  const top = compact ? bodyY + 25 : 90;
  const space = height - top - (compact ? 76 : 62);
  const areaWidth = compact ? available : available * .46;
  const artW = Math.min(areaWidth - 8, space * 2.45, 760);
  const artH = Math.min(space, artW * (compact ? .58 : .74));
  const center = compact ? width / 2 : width - edge - areaWidth / 2;
  if (artW > 0 && artH > 0) {
    const inset = compact ? Math.min(32, (space - artH) / 2) : (space - artH) / 2;
    drawScatteredTools(ctx, center - artW / 2, top + inset, artW, artH);
  }
}

// Slide 1 reconnects the loose cables from the previous illustration.
// The drawing and diff share a junction with Sam's voice channel.
function drawConnectedTools(ctx, x, y, width, height) {
  const { ink, lemon, paper, vermilion, vermilionInk } = PALETTE;
  const cardWidth = width * 0.415;
  const cardHeight = Math.min(height * 0.46, cardWidth * 0.62); // Guaranteed sleek landscape rectangle on every resolution
  const size = clamp(Math.min(cardWidth * 0.088, cardHeight * 0.145), 10.5, 19.5);
  const stroke = clamp(width / 220, 1.5, 3.2);
  const center = width / 2;
  const axis = Math.max(cardHeight * 0.62, height * 0.35);
  const jack = Math.min(width * 0.044, height * 0.095);
  const title = `800 ${size}px "DM Sans", sans-serif`;
  const mono = `700 ${size * 1.15}px "JetBrains Mono", monospace`;
  const marker = `700 ${size * 1.65}px "Caveat", cursive`;

  ctx.save();
  ctx.translate(x, y);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // The yellow lead runs behind the two wide cards. A second lead feeds Sam's voice bar.
  ctx.beginPath();
  ctx.moveTo(cardWidth * .92, axis - jack * .8);
  ctx.bezierCurveTo(cardWidth * 1.12, axis - jack * .8, center - jack * 1.9, axis, center, axis);
  ctx.bezierCurveTo(center + jack * 1.9, axis, width - cardWidth * 1.12, axis + jack * .8, width - cardWidth * .92, axis + jack * .8);
  ctx.lineWidth = stroke * 2.4;
  ctx.strokeStyle = lemon;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(center, axis);
  ctx.bezierCurveTo(center, height * .56, center - jack * .8, height * .63, center, height * .78);
  ctx.strokeStyle = vermilion;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(center, axis, jack, 0, 2 * Math.PI);
  ctx.fillStyle = lemon;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = stroke;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(center - jack * .43, axis);
  ctx.lineTo(center - jack * .1, axis + jack * .32);
  ctx.lineTo(center + jack * .45, axis - jack * .32);
  ctx.stroke();
  ctx.strokeStyle = paper;
  ctx.beginPath();
  for (const side of [-1, 0, 1]) {
    ctx.moveTo(center + side * .65 * jack, axis - 1.42 * jack);
    ctx.lineTo(center + side * 1.05 * jack, axis - (side ? 1.93 : 2.28) * jack);
  }
  ctx.stroke();

  // Wide landscape Board card: horizontal flow "Client → Sync v3" with hand-drawn red loop.
  ctx.save();
  ctx.translate(cardWidth * .51, axis);
  ctx.rotate(-.048);
  const left = -cardWidth / 2;
  const top = -cardHeight / 2;
  drawRoundedRect(ctx, left + stroke, top + stroke * 2, cardWidth, cardHeight, 6);
  ctx.fillStyle = "#c6950e";
  ctx.fill();
  drawRoundedRect(ctx, left, top, cardWidth, cardHeight, 6);
  ctx.fillStyle = lemon;
  ctx.fill();
  ctx.fillStyle = "#fff4cd";
  ctx.fillRect(-cardWidth * .16, top - cardHeight * .08, cardWidth * .32, cardHeight * .16);
  ctx.fillStyle = ink;
  ctx.font = title;
  ctx.fillText("Mina · Board", 0, top * .54, cardWidth * .88);

  // Horizontal Client → Sync v3 diagram crafted for the landscape frame
  const flowY = cardHeight * .12;
  ctx.font = marker;
  ctx.fillText("Client", -cardWidth * .28, flowY, cardWidth * .34);
  ctx.beginPath();
  ctx.moveTo(-cardWidth * .09, flowY);
  ctx.lineTo(cardWidth * .03, flowY);
  ctx.moveTo(-cardWidth * .01, flowY - size * .32);
  ctx.lineTo(cardWidth * .04, flowY);
  ctx.lineTo(-cardWidth * .01, flowY + size * .32);
  ctx.strokeStyle = ink;
  ctx.lineWidth = stroke;
  ctx.stroke();
  ctx.fillText("Sync v3", cardWidth * .24, flowY, cardWidth * .38);

  // Hand-drawn Vermilion oval circling "Sync v3"
  ctx.beginPath();
  ctx.ellipse(cardWidth * .24, flowY, cardWidth * .21, cardHeight * .23, -.06, 0, Math.PI * 2);
  ctx.strokeStyle = vermilionInk;
  ctx.lineWidth = stroke * 1.05;
  ctx.stroke();
  ctx.restore();

  // Wide landscape Code diff card: IDE header bar + crisp −/+ revision rows.
  ctx.save();
  ctx.translate(width - cardWidth * .51, axis);
  ctx.rotate(.038);
  drawRoundedRect(ctx, left + stroke, top + stroke * 2, cardWidth, cardHeight, 8);
  ctx.fillStyle = vermilion;
  ctx.fill();
  drawRoundedRect(ctx, left, top, cardWidth, cardHeight, 8);
  ctx.fillStyle = "#1d1d21";
  ctx.fill();
  ctx.lineWidth = stroke;
  ctx.strokeStyle = paper;
  ctx.stroke();
  // Header strip divider
  ctx.strokeStyle = "rgba(250, 244, 236, 0.16)";
  ctx.lineWidth = Math.max(1, stroke * 0.55);
  ctx.beginPath();
  ctx.moveTo(left + 10, -cardHeight * .16);
  ctx.lineTo(-left - 10, -cardHeight * .16);
  ctx.stroke();
  [-.38, -.32, -.26].forEach((dx, idx) => {
    ctx.beginPath();
    ctx.arc(cardWidth * dx, top * .64, Math.max(2.2, stroke * 1.1), 0, Math.PI * 2);
    ctx.fillStyle = idx === 0 ? vermilion : idx === 1 ? lemon : "rgba(250, 244, 236, 0.35)";
    ctx.fill();
  });
  ctx.fillStyle = paper;
  ctx.font = title;
  ctx.fillText("Lee · Code", cardWidth * .06, top * .64, cardWidth * .72);

  ctx.font = mono;
  ctx.fillStyle = "#ffc0a9";
  ctx.fillText("− sync(v2)", 0, cardHeight * .01, cardWidth * .84);
  const strike = Math.min(ctx.measureText("− sync(v2)").width, cardWidth * .84);
  ctx.fillStyle = "#ff7650";
  ctx.fillRect(-strike / 2, cardHeight * .01, strike, Math.max(1.5, stroke * 0.85));

  drawRoundedRect(ctx, left * .88, cardHeight * .16, cardWidth * .88, cardHeight * .26, 4);
  ctx.fillStyle = lemon;
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText("+ sync(v3)", 0, cardHeight * .29, cardWidth * .82);
  ctx.restore();

  // Wide Sam voice response pill anchored cleanly inside the frame with zero clipping.
  const voiceWidth = Math.min(width * .94, size * 30);
  const voiceHeight = Math.min(height * .22, size * 3.5);
  const voiceY = Math.min(height - voiceHeight * .62, height * .82);
  const voiceLeft = center - voiceWidth / 2;
  drawRoundedRect(ctx, voiceLeft, voiceY - voiceHeight / 2, voiceWidth, voiceHeight, voiceHeight / 2);
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.font = title;
  ctx.fillStyle = ink;
  ctx.fillText("Sam", voiceLeft + voiceWidth * .12, voiceY);
  ctx.fillStyle = vermilionInk;
  [.15, .32, .21, .53, .31, .41, .17].forEach((level, i) => {
    const bar = level * voiceHeight;
    const barX = voiceLeft + voiceWidth * (.21 + i * .018);
    drawRoundedRect(ctx, barX, voiceY - bar / 2, stroke * 1.4, bar, stroke);
    ctx.fill();
  });
  ctx.fillStyle = ink;
  ctx.font = `700 ${size * 1.5}px "Caveat", cursive`;
  ctx.fillText("I see the new step!", voiceLeft + voiceWidth * .65, voiceY, voiceWidth * .56);
  ctx.restore();
}

function renderBlueprintSlide(canvas, width, height, dpr) {
  ensureBuffer(canvas, width, height, dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, 0, width, height);

  const compact = width < 860;
  const edge = clamp(width * 0.055, 22, 80);

  drawTopHairline(ctx, width, edge, PALETTE.inkRule, PALETTE.mist, "One shared room");

  // Asymmetric 2-column editorial spread on desktop, stacked on mobile
  const contentTop = compact ? 84 : Math.max(104, height * 0.16);
  const contentBottom = height - (compact ? 84 : 74);
  const availW = width - edge * 2;
  const availH = Math.max(260, contentBottom - contentTop);

  // Left editorial column
  const leftW = compact ? availW : Math.min(availW * 0.36, 440);
  const headSize = compact
    ? Math.min(clamp(width * 0.11, 36, 60), height * .085)
    : clamp(Math.min(leftW * 0.185, height * 0.115), 50, 86);
  const textY = compact ? contentTop + headSize * 0.9 : contentTop + availH * 0.25;

  ctx.save();
  ctx.font = `400 ${headSize}px "Anton", "Bebas Neue", Impact, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText("ONE TABLE,", edge, textY);
  ctx.fillText("THREE HANDS,", edge, textY + headSize * 1.02);

  // Expressive handwritten Voxa signature accent (matches Hero script energy)
  const scriptSize = compact ? headSize * 0.88 : headSize * 0.94;
  ctx.fillStyle = PALETTE.lemon;
  ctx.font = `700 ${scriptSize}px "Caveat", cursive`;
  ctx.fillText("same second.", edge, textY + headSize * 1.98);

  const bodySize = compact ? 14.5 : clamp(width * 0.0125, 15.5, 18.5);
  ctx.font = `500 ${bodySize}px "DM Sans", system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.mist;
  const copyLines = wrapTextLines(
    ctx,
    "Mina points to v3. Lee updates the handler. Sam sees the change as they talk.",
    leftW
  );
  let copyY = textY + headSize * 2.02 + (compact ? 26 : 36);
  for (const ln of copyLines) {
    ctx.fillText(ln, edge, copyY);
    copyY += bodySize * 1.5;
  }
  ctx.restore();

  const areaX = compact ? edge : edge + leftW + clamp(width * .04, 28, 64);
  const areaWidth = width - edge - areaX;
  const top = compact ? copyY + 8 : contentTop;
  const space = Math.max(120, contentBottom - top);
  const artWidth = Math.min(areaWidth, space * 2.5, 840);
  const artHeight = Math.min(space, artWidth * .64);
  const inset = compact ? Math.min(24, (space - artHeight) / 2) : (space - artHeight) / 2;
  drawConnectedTools(ctx, areaX + (areaWidth - artWidth) / 2, top + inset, artWidth, artHeight);
}

// ── Slide 2: Pure Vermilion — "Ready" (Quiet bridge into MAKE ROOM.) ──────────

function renderFinaleSlide(canvas, width, height, dpr) {
  ensureBuffer(canvas, width, height, dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PALETTE.vermilion;
  ctx.fillRect(0, 0, width, height);

  const compact = width < 680;
  const edge = clamp(width * 0.055, 22, 80);

  drawTopHairline(
    ctx,
    width,
    edge,
    "rgba(250, 244, 236, 0.28)",
    PALETTE.paper,
    "Everything in place"
  );

  const titleSize = compact
    ? clamp(width * 0.18, 52, 88)
    : clamp(Math.min(width * 0.118, height * 0.23), 84, 186);
  const baseY = compact ? height * 0.46 : height * 0.54;

  ctx.save();
  ctx.font = `400 ${titleSize}px "Anton", "Bebas Neue", Impact, sans-serif`;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = PALETTE.paper;
  ctx.fillText("SAME CANVAS.", edge, baseY);

  ctx.fillStyle = PALETTE.ink;
  ctx.fillText("YOUR TURN.", edge, baseY + titleSize * 0.94);

  const noteY = baseY + titleSize * 0.94 + (compact ? 40 : 50);
  ctx.fillStyle = PALETTE.lemon;
  ctx.font = `700 ${compact ? 24 : 32}px "Caveat", cursive`;
  ctx.fillText("Step into the room right below", edge, noteY);
  ctx.restore();
}

// ── Timeline Segments (2 Tetris Reveals + Crisp Hold) ─────────────────────────

function sampleTimeline(progress) {
  const p = clamp(progress, 0, 1);
  if (p <= 0.44) {
    return {
      pass: 0,
      from: 0,
      to: 1,
      localProgress: p / 0.44,
      gapColor: PALETTE.lemon,
      salt: 101,
      stageIndex: p < 0.22 ? 0 : 1,
    };
  }
  if (p <= 0.58) {
    return {
      pass: 0,
      from: 0,
      to: 1,
      localProgress: 1,
      gapColor: PALETTE.lemon,
      salt: 101,
      stageIndex: 1,
    };
  }
  if (p <= 0.96) {
    return {
      pass: 1,
      from: 1,
      to: 2,
      localProgress: (p - 0.58) / 0.38,
      gapColor: PALETTE.ink,
      salt: 211,
      stageIndex: p < 0.77 ? 1 : 2,
    };
  }
  return {
    pass: 1,
    from: 1,
    to: 2,
    localProgress: 1,
    gapColor: PALETTE.ink,
    salt: 211,
    stageIndex: 2,
  };
}

const CHAPTERS = [
  { id: "before", label: "Before", progress: 0.02 },
  { id: "together", label: "Together", progress: 0.51 },
  { id: "ready", label: "Ready", progress: 0.98 },
];

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return reduced;
}

export default function TetrisScrollEffect({
  columns = 0,
  stackRange = 9,
  fallSpacing = 1,
  gap = 2,
  rowMerge = true,
  seed = 7,
  id = "room-assembly",
  onTryCode,
  onOpenRoom,
}) {
  const reducedMotion = usePrefersReducedMotion();
  const { scrollTo } = useSmoothScroll();

  const sectionRef = useRef(null);
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const progressBarRef = useRef(null);

  const [activeStage, setActiveStage] = useState(0);
  const [layoutSeed, setLayoutSeed] = useState(seed);
  const [shuffling, setShuffling] = useState(false);
  const activeStageRef = useRef(0);
  const shuffleRafRef = useRef(0);

  const engineRef = useRef(null);
  const getEngine = useCallback(() => {
    if (!engineRef.current && typeof document !== "undefined") {
      engineRef.current = {
        slides: [
          document.createElement("canvas"),
          document.createElement("canvas"),
          document.createElement("canvas"),
        ],
        buffers: {
          mask: document.createElement("canvas"),
          layer: document.createElement("canvas"),
          gapLayer: document.createElement("canvas"),
        },
        layoutCache: new Map(),
        lastPaintKey: "",
        width: 0,
        height: 0,
        dpr: 1,
        slidesDirty: true,
      };
    }
    return engineRef.current;
  }, []);

  const scrollStateRef = useRef({
    target: 0,
    display: 0,
    rafId: 0,
    inView: true,
  });

  const getCachedSchedule = useCallback(
    (grid, salt) => {
      const eng = getEngine();
      if (!eng) return null;
      const mixedSeed = mixSeed(layoutSeed, salt);
      const key = `${grid.columns}|${grid.virtualRows}|${mixedSeed}|${stackRange}|${fallSpacing}`;
      const hit = eng.layoutCache.get(key);
      if (hit) {
        eng.layoutCache.delete(key);
        eng.layoutCache.set(key, hit);
        return hit;
      }
      const layout = buildLayout(grid, mixedSeed);
      const schedule = buildAnimationSchedule(
        layout,
        grid,
        stackRange,
        fallSpacing,
        mixedSeed
      );
      const entry = { key, grid, layout, schedule };
      eng.layoutCache.set(key, entry);
      while (eng.layoutCache.size > LAYOUT_CACHE_LIMIT) {
        const oldest = eng.layoutCache.keys().next().value;
        if (oldest === undefined) break;
        eng.layoutCache.delete(oldest);
      }
      return entry;
    },
    [layoutSeed, stackRange, fallSpacing, getEngine]
  );

  const paintAtProgress = useCallback(
    (progress, force = false) => {
      const canvas = canvasRef.current;
      const eng = getEngine();
      if (!canvas || !eng) return 0;

      const { width, height, dpr } = eng;
      if (width <= 0 || height <= 0) return 0;

      const ctx = canvas.getContext("2d");
      if (!ctx) return 0;

      if (eng.slidesDirty) {
        renderPaperSlide(eng.slides[0], width, height, dpr);
        renderBlueprintSlide(eng.slides[1], width, height, dpr);
        renderFinaleSlide(eng.slides[2], width, height, dpr);
        eng.slidesDirty = false;
      }

      const sample = sampleTimeline(progress);
      const cols = responsiveColumns(width, columns);
      const grid = computeGridMetrics(width, height, cols);
      const cached = getCachedSchedule(grid, sample.salt);
      if (!cached) return sample.stageIndex;

      const token = animationPaintToken(
        cached.schedule,
        sample.localProgress,
        gap,
        rowMerge
      );
      const paintKey = `${width}x${height}@${dpr}|${sample.pass}|${token}`;

      if (!force && eng.lastPaintKey === paintKey) return sample.stageIndex;
      eng.lastPaintKey = paintKey;

      const animation = sampleAnimation(
        cached.schedule,
        sample.localProgress,
        gap,
        rowMerge
      );

      paintMaskedTransition({
        ctx,
        width,
        height,
        dpr,
        baseSlide: eng.slides[sample.from],
        incomingSlide: eng.slides[sample.to],
        grid,
        schedule: cached.schedule,
        animation,
        gap,
        gapColor: sample.gapColor,
        rowMerge,
        buffers: eng.buffers,
      });

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${clamp(progress, 0, 1).toFixed(4)})`;
      }

      return sample.stageIndex;
    },
    [columns, gap, rowMerge, getCachedSchedule, getEngine]
  );

  const measureSectionProgress = useCallback(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return 0;
    const rect = section.getBoundingClientRect();
    const stageH = stage.clientHeight || window.innerHeight || 1;
    const travel = Math.max(1, section.offsetHeight - stageH);
    return clamp(-rect.top / travel, 0, 1);
  }, []);

  useEffect(() => {
    if (reducedMotion) return undefined;
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const eng = getEngine();
    if (!section || !stage || !canvas || !eng) return undefined;

    let cancelled = false;

    const syncCanvasSize = () => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = deviceScale(w, h);
      if (eng.width !== w || eng.height !== h || eng.dpr !== dpr) {
        eng.width = w;
        eng.height = h;
        eng.dpr = dpr;
        eng.slidesDirty = true;
        eng.lastPaintKey = "";
        ensureBuffer(canvas, w, h, dpr);
      }
    };

    const syncStage = (stageIndex) => {
      if (activeStageRef.current !== stageIndex) {
        activeStageRef.current = stageIndex;
        setActiveStage(stageIndex);
      }
    };

    // Scroll already supplies eased positions. Paint the newest one once per frame.
    const step = () => {
      const st = scrollStateRef.current;
      st.rafId = 0;
      if (cancelled || !st.inView) return;
      st.display = st.target;
      syncStage(paintAtProgress(st.display));
    };

    const scheduleFrame = () => {
      const st = scrollStateRef.current;
      if (!st.inView || st.rafId) return;
      st.rafId = window.requestAnimationFrame(step);
    };

    const onScroll = () => {
      const next = measureSectionProgress();
      const st = scrollStateRef.current;
      if (Math.abs(next - st.target) < 0.0002) return;
      st.target = next;
      scheduleFrame();
    };

    const onResize = () => {
      syncCanvasSize();
      const next = measureSectionProgress();
      scrollStateRef.current.target = next;
      scrollStateRef.current.display = next;
      syncStage(paintAtProgress(next, true));
    };

    syncCanvasSize();
    const initialProgress = measureSectionProgress();
    scrollStateRef.current.target = initialProgress;
    scrollStateRef.current.display = initialProgress;
    paintAtProgress(initialProgress, true);
    if (initialProgress > 0) {
      scheduleFrame();
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (cancelled || !engineRef.current) return;
        engineRef.current.slidesDirty = true;
        engineRef.current.lastPaintKey = "";
        paintAtProgress(scrollStateRef.current.display, true);
      });
    }

    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(stage);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              const visible = Boolean(entry?.isIntersecting);
              scrollStateRef.current.inView = visible;
              if (visible) {
                const next = measureSectionProgress();
                scrollStateRef.current.target = next;
                paintAtProgress(scrollStateRef.current.display, true);
                scheduleFrame();
              } else if (scrollStateRef.current.rafId) {
                window.cancelAnimationFrame(scrollStateRef.current.rafId);
                scrollStateRef.current.rafId = 0;
              }
            },
            { rootMargin: "200px 0px 200px 0px" }
          )
        : null;
    intersectionObserver?.observe(section);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    const scrollState = scrollStateRef.current;

    return () => {
      cancelled = true;
      if (scrollState.rafId) {
        window.cancelAnimationFrame(scrollState.rafId);
        scrollState.rafId = 0;
      }
      if (shuffleRafRef.current) {
        window.cancelAnimationFrame(shuffleRafRef.current);
        shuffleRafRef.current = 0;
      }
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [reducedMotion, measureSectionProgress, paintAtProgress, getEngine]);

  // Repaint with a crisp tetromino drop replay whenever the user shuffles the block pattern
  const handleShuffleBlocks = useCallback(() => {
    const eng = getEngine();
    if (!eng || reducedMotion) return;
    if (shuffleRafRef.current) {
      window.cancelAnimationFrame(shuffleRafRef.current);
      shuffleRafRef.current = 0;
    }
    eng.lastPaintKey = "";
    setShuffling(true);
    setLayoutSeed((prev) => prev + 13);
  }, [getEngine, reducedMotion]);

  useEffect(() => {
    if (!shuffling || reducedMotion) return undefined;
    const eng = getEngine();
    if (!eng) return undefined;

    const currentProgress = measureSectionProgress();
    // Pick the active pass range to replay a crisp 620ms tetromino cascade in place
    const endProgress =
      currentProgress < 0.08 ? 0.5 : currentProgress <= 0.6 ? Math.max(currentProgress, 0.44) : Math.max(currentProgress, 0.96);
    const startProgress = endProgress <= 0.58 ? 0.01 : 0.58;
    const duration = 620;
    const startedAt = performance.now();

    const tick = (now) => {
      const t = clamp((now - startedAt) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const sampleP = startProgress + (endProgress - startProgress) * eased;
      paintAtProgress(sampleP, true);
      if (t < 1) {
        shuffleRafRef.current = window.requestAnimationFrame(tick);
      } else {
        shuffleRafRef.current = 0;
        // Settle cleanly back to actual scroll progress
        paintAtProgress(measureSectionProgress(), true);
        setShuffling(false);
      }
    };

    shuffleRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (shuffleRafRef.current) {
        window.cancelAnimationFrame(shuffleRafRef.current);
        shuffleRafRef.current = 0;
      }
    };
  }, [layoutSeed, shuffling, reducedMotion, getEngine, measureSectionProgress, paintAtProgress]);

  const jumpToChapter = useCallback(
    (targetProgress) => {
      const section = sectionRef.current;
      const stage = stageRef.current;
      if (!section || !stage) return;
      const sectionTop = section.getBoundingClientRect().top + window.scrollY;
      const stageH = stage.clientHeight || window.innerHeight || 1;
      const travel = Math.max(0, section.offsetHeight - stageH);
      const targetY = Math.round(sectionTop + travel * targetProgress);
      if (typeof scrollTo === "function") {
        scrollTo(targetY);
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    },
    [scrollTo]
  );

  const handleChapterKeyDown = useCallback((event, index) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = {
      ArrowLeft: (index + CHAPTERS.length - 1) % CHAPTERS.length,
      ArrowRight: (index + 1) % CHAPTERS.length,
      Home: 0,
      End: CHAPTERS.length - 1,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const buttons = event.currentTarget.parentElement?.querySelectorAll(".vx-tetris-chapter");
    buttons?.[target]?.focus({ preventScroll: true });
    jumpToChapter(CHAPTERS[target].progress);
  }, [jumpToChapter]);

  const hudTone = useMemo(() => {
    if (activeStage === 0) return "paper";
    if (activeStage === 1) return "ink";
    return "vermilion";
  }, [activeStage]);

  // Accessible static fallback when user prefers reduced motion
  if (reducedMotion) {
    return (
      <section
        id={id}
        className="vx-tetris-static"
        aria-label="One shared room summary"
      >
        <div className="vx-wrap vx-tetris-static-inner">
          <div className="vx-tetris-static-head">
            <span className="vx-tetris-static-kicker">One shared room</span>
            <h2>
              One table, three hands, <em>same second.</em>
            </h2>
            <p>
              Lee was coding from an old screenshot in chat. Now Mina can point
              to the new sync step while Lee edits and Sam follows the board.
            </p>
          </div>
          <div className="vx-tetris-static-sheet">
            <div className="vx-tetris-static-bar">
              <span>voxa / room-04</span>
              <span>Mina · Lee · Sam</span>
            </div>
            <div className="vx-tetris-static-split">
              <div className="vx-tetris-static-pane">
                <strong>Canvas</strong>
                <p>Mina points to the new sync step in v3.</p>
              </div>
              <div className="vx-tetris-static-pane">
                <strong>Code</strong>
                <code>sync(v3);</code>
              </div>
            </div>
            <div className="vx-tetris-static-voice">
              Sam (voice): “I see the new step!”
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id={id}
      ref={sectionRef}
      className="vx-tetris-track"
      aria-label="Scroll reveal bringing scattered workspace tabs into one Voxa room"
    >
      <div className="vx-tetris-sr-only">
        <h2>One table, three hands, same second</h2>
        <p>
          Mina’s board is on v3, but Lee is coding from a v2 screenshot in chat.
          In Voxa, Mina points to the new step, Lee updates the code, and Sam
          confirms the change on the call.
        </p>
      </div>

      <div ref={stageRef} className="vx-tetris-sticky" data-tone={hudTone}>
        <canvas
          ref={canvasRef}
          className="vx-tetris-canvas"
          aria-hidden="true"
        />

        {/* Top-right quiet chapter bar + interactive block shuffle */}
        <div className="vx-tetris-hud" data-tone={hudTone}>
          <div className="vx-tetris-hud-row">
            <div
              className="vx-tetris-chapters"
              role="group"
              aria-label="Scroll reveal stages"
            >
              {CHAPTERS.map((chapter, index) => {
                const isActive = activeStage === index;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    className={`vx-tetris-chapter${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => jumpToChapter(chapter.progress)}
                    onKeyDown={(event) => handleChapterKeyDown(event, index)}
                  >
                    {chapter.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className={`vx-tetris-shuffle${shuffling ? " is-spinning" : ""}`}
              onClick={handleShuffleBlocks}
              aria-label="Shuffle falling block pattern"
              title="Shuffle 4x4 block pattern"
            >
              <Shuffle size={14} aria-hidden="true" />
              <span>Shuffle</span>
            </button>
          </div>
          <div className="vx-tetris-progress-rail" aria-hidden="true">
            <span ref={progressBarRef} className="vx-tetris-progress-fill" />
          </div>
        </div>

        {(onTryCode || onOpenRoom) && (
          <div
            className={`vx-tetris-finale-actions${activeStage === 2 ? " is-visible" : ""}`}
            aria-hidden={activeStage !== 2}
          >
            {onTryCode && (
              <button
                type="button"
                className="vx-tetris-action vx-tetris-action-code"
                tabIndex={activeStage === 2 ? 0 : -1}
                onClick={onTryCode}
              >
                <Code2 size={16} aria-hidden="true" />
                <span>Try live code</span>
              </button>
            )}
            {onOpenRoom && (
              <button
                type="button"
                className="vx-tetris-action vx-tetris-action-room"
                tabIndex={activeStage === 2 ? 0 : -1}
                onClick={onOpenRoom}
              >
                <span>Open a live room</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
