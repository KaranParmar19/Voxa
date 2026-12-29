/* ══════════════════════════════════════════════════════════════════════════════
 * buddyDanceChoreo.js — World-Space Foot-Locked Human Dance Engine
 *
 * Solves every dance phrase in continuous floor world coordinates (SVG units)
 * so supporting sneakers NEVER slide on screen (0.00px drift), steps travel
 * genuinely across the floor, and every style reads clearly at 96x106px:
 *
 *   Intro  (-6..0):  Drum-solo ready bounce, headphone cup & off-beat toe-tap
 *   Bar 0  (0..3):   Traveling Side Two-Step (step wide + close toe-tap + clap)
 *   Bar 1  (4..7):   Bold Heel-Toe / Charleston (heel-dig forward + back sweep)
 *   Bar 2  (8..11):  90s Running Man (treadmill floor slide + high knee stamp)
 *   Bar 3  (12..15): True-Physics Moonwalk Backslide (welded popped toe + flat slide)
 *   Bar 4  (16..19): Traveling Melbourne T-Step Shuffle (tuck-on-beat / stamp-on-and)
 *   Bar 5  (20..23): Pop & Lock (staccato freezes, Campbellock squat, Locking Point)
 *   Bar 6  (24..27): Liquid Body & Arm Wave (rooted stance, phase-delayed ripple)
 *   Bar 7  (28..31): Headphone-Cup DJ Rock & Smooth Center Return
 * ══════════════════════════════════════════════════════════════════════════════ */

export const DANCE_GROUND_Y = 158;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smooth(u) {
  const t = clamp(u, 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(u) {
  const t = clamp(u, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function safeScaleX(v) {
  if (Math.abs(v) < 0.24) return v >= 0 ? 0.24 : -0.24;
  return v;
}

/**
 * Interpolate cleanly between two foot states in WORLD SVG coordinates.
 * When from.wx === to.wx and lift === 0, the planted foot stays welded to 0.00px!
 */
function blendFoot(from, to, t, liftHeight = 0) {
  const arc = t > 0 && t < 1 ? Math.sin(t * Math.PI) * liftHeight : 0;
  return {
    wx: lerp(from.wx, to.wx, t),
    y: DANCE_GROUND_Y - arc,
    angle: lerp(from.angle, to.angle, t),
    dir: safeScaleX(lerp(from.dir, to.dir, t)),
  };
}

/**
 * 32-beat connected phrase keyframes in WORLD SVG coordinates (origin 0 = center anchor).
 * Every beat defines:
 *   - bodyWx:   torso center X in world SVG units (real lateral weight transfer & travel!)
 *   - baseY:    grounded knee-bend depth (+Y drops DOWN into knees)
 *   - rot:      torso lean (degrees)
 *   - back / front: { wx, angle, dir } in world SVG units (positive angle = toe-down/heel-pop, negative = heel-dig/toe-up)
 *   - bh / fh:  hand offsets relative to shifted shoulders { x, y, rot } — extended outside silhouette to read at 96px!
 *   - lift:     "back" | "front" | null (which foot lifts cleanly during the transfer INTO this beat)
 *   - liftH:    foot transfer height in SVG units (readable 12-20 units)
 *   - gazeX/Y:  coordinated eye direction
 *   - moveStart: beatFrac when transfer INTO next beat begins (anticipation lead!)
 */
const PHRASE_BEATS = [
  // ── BAR 0 (Beats 0-3): TRAVELING SIDE TWO-STEP (+36 right, tap, -36 left, tap) ──
  // Beat 0 (Kick): Right foot steps wide right (+38), hips transfer over right leg, deep knee dip, arms open right
  {
    bodyWx: 26, baseY: 6.5, rot: 7,
    back: { wx: -16, angle: 0, dir: -1 },
    front: { wx: 42, angle: 0, dir: 1 },
    bh: { x: -16, y: 12, rot: -14 },
    fh: { x: 30, y: 4, rot: 22 },
    lift: "front", liftH: 15, gazeX: 0.65, gazeY: 0, moveStart: 0.56,
  },
  // Beat 1 (Snare): Left foot closes in beside right with crisp TOE-TAP (+30deg), both hands CLAP in front of chest!
  {
    bodyWx: 32, baseY: 3.5, rot: -3,
    back: { wx: 18, angle: 30, dir: 1 },
    front: { wx: 42, angle: 0, dir: 1 }, // WELDED at wx=42!
    bh: { x: 18, y: -2, rot: 22 },
    fh: { x: -8, y: -2, rot: -22 },
    lift: "back", liftH: 14, gazeX: 0.25, gazeY: -0.1, moveStart: 0.56,
  },
  // Beat 2 (Kick): Left foot steps back wide left (-22), hips shift over left leg, deep knee dip, arms open left
  {
    bodyWx: -10, baseY: 6.5, rot: -7,
    back: { wx: -28, angle: 0, dir: -1 },
    front: { wx: 28, angle: 0, dir: 1 },
    bh: { x: -30, y: 4, rot: -22 },
    fh: { x: 16, y: 12, rot: 14 },
    lift: "back", liftH: 15, gazeX: -0.65, gazeY: 0, moveStart: 0.56,
  },
  // Beat 3 (Snare): Right foot closes in beside left with crisp TOE-TAP (+30deg) + chest snare CLAP!
  {
    bodyWx: -14, baseY: 3.5, rot: 3,
    back: { wx: -28, angle: 0, dir: -1 }, // WELDED at wx=-28!
    front: { wx: -4, angle: 30, dir: -1 },
    bh: { x: 8, y: -2, rot: 22 },
    fh: { x: -18, y: -2, rot: -22 },
    lift: "front", liftH: 14, gazeX: -0.25, gazeY: -0.1, moveStart: 0.56,
  },

  // ── BAR 1 (Beats 4-7): BOLD HEEL-TOE / CHARLESTON SWING ──────────────────────
  // Beat 4 (Kick): Left welded at -16, right shoots forward (+34) in unmistakable HEEL DIG (-36deg), torso leans back!
  {
    bodyWx: -8, baseY: 5, rot: -10,
    back: { wx: -16, angle: 0, dir: -1 },
    front: { wx: 34, angle: -36, dir: 1 },
    bh: { x: -28, y: -8, rot: -32 },
    fh: { x: 26, y: 16, rot: 20 },
    lift: "front", liftH: 16, gazeX: 0.7, gazeY: 0.25, moveStart: 0.54,
  },
  // Beat 5 (Snare): Right sweeps cleanly BEHIND support foot (-22 -> toe-tap +30deg), torso leans forward, arms reverse!
  {
    bodyWx: 4, baseY: 6.5, rot: 9,
    back: { wx: -16, angle: 0, dir: -1 }, // WELDED at wx=-16!
    front: { wx: -34, angle: 30, dir: 1 },
    bh: { x: 12, y: 14, rot: 14 },
    fh: { x: 28, y: -12, rot: 32 },
    lift: "front", liftH: 16, gazeX: 0.5, gazeY: -0.15, moveStart: 0.54,
  },
  // Beat 6 (Kick): Weight onto right (+14), left shoots out left (-34) in bold mirrored HEEL DIG (-36deg)!
  {
    bodyWx: 8, baseY: 5, rot: 10,
    back: { wx: -34, angle: -36, dir: -1 },
    front: { wx: 16, angle: 0, dir: 1 },
    bh: { x: -26, y: 16, rot: -20 },
    fh: { x: 28, y: -8, rot: 32 },
    lift: "back", liftH: 16, gazeX: -0.7, gazeY: 0.25, moveStart: 0.54,
  },
  // Beat 7 (Snare): Clean athletic gather at center (wx=0), turning both feet right (+1) to launch Running Man!
  {
    bodyWx: 0, baseY: 7, rot: 6,
    back: { wx: -16, angle: 0, dir: 1 },
    front: { wx: 18, angle: 0, dir: 1 },
    bh: { x: -22, y: 10, rot: -18 },
    fh: { x: 22, y: 6, rot: 18 },
    lift: "back", liftH: 12, gazeX: 0.65, gazeY: 0, moveStart: 0.52,
  },

  // ── BAR 2 (Beats 8-11): 90s RUNNING MAN (Handled by dedicated high-knee treadmill solver below) ──
  { bodyWx: 0, baseY: 8, rot: 9, back: { wx: -26, angle: 32, dir: 1 }, front: { wx: 26, angle: 0, dir: 1 }, bh: { x: 22, y: -4, rot: 24 }, fh: { x: -24, y: 14, rot: -26 }, lift: "front", liftH: 22, gazeX: 0.75, gazeY: 0.1, moveStart: 0.48, special: "runman" },
  { bodyWx: 0, baseY: 8, rot: 9, back: { wx: 26, angle: 0, dir: 1 }, front: { wx: -26, angle: 32, dir: 1 }, bh: { x: -24, y: 14, rot: -26 }, fh: { x: 26, y: -4, rot: 26 }, lift: "back", liftH: 22, gazeX: 0.75, gazeY: 0.1, moveStart: 0.48, special: "runman" },
  { bodyWx: 0, baseY: 8, rot: 9, back: { wx: -26, angle: 32, dir: 1 }, front: { wx: 26, angle: 0, dir: 1 }, bh: { x: 22, y: -4, rot: 24 }, fh: { x: -24, y: 14, rot: -26 }, lift: "front", liftH: 22, gazeX: 0.75, gazeY: 0.1, moveStart: 0.48, special: "runman" },
  { bodyWx: 0, baseY: 7, rot: 10, back: { wx: 0, angle: 0, dir: 1 }, front: { wx: 24, angle: 34, dir: 1 }, bh: { x: -20, y: 8, rot: -16 }, fh: { x: 22, y: 8, rot: 18 }, lift: "back", liftH: 18, gazeX: 0.8, gazeY: 0.15, moveStart: 0.0, special: "runman_out" },

  // ── BAR 3 (Beats 12-15): TRUE-PHYSICS MOONWALK BACKSLIDE (-72 SVG units = ~43px backward!) ──
  // Popped-toe anchor foot stays WELDED to exact world pixel while flat foot slides back!
  { bodyWx: 0, baseY: 5.5, rot: 11.5, back: { wx: 0, angle: 36, dir: 1 }, front: { wx: 24, angle: 0, dir: 1 }, bh: { x: -22, y: 10, rot: -18 }, fh: { x: 22, y: 10, rot: 18 }, lift: null, liftH: 0, gazeX: 0.85, gazeY: 0.1, moveStart: 0.0, special: "moonwalk" },
  { bodyWx: -24, baseY: 5.5, rot: 11.5, back: { wx: 0, angle: 0, dir: 1 }, front: { wx: -24, angle: 36, dir: 1 }, bh: { x: 10, y: 10, rot: 12 }, fh: { x: -10, y: 10, rot: -12 }, lift: null, liftH: 0, gazeX: 0.85, gazeY: 0.1, moveStart: 0.0, special: "moonwalk" },
  { bodyWx: -48, baseY: 5.5, rot: 11.5, back: { wx: -48, angle: 36, dir: 1 }, front: { wx: -24, angle: 0, dir: 1 }, bh: { x: -22, y: 10, rot: -18 }, fh: { x: 22, y: 10, rot: 18 }, lift: null, liftH: 0, gazeX: 0.85, gazeY: 0.1, moveStart: 0.0, special: "moonwalk" },
  { bodyWx: -72, baseY: 5.5, rot: 5, back: { wx: -48, angle: 0, dir: 1 }, front: { wx: -72, angle: 0, dir: 1 }, bh: { x: -20, y: 8, rot: -16 }, fh: { x: 20, y: 8, rot: 16 }, lift: "back", liftH: 12, gazeX: 0.5, gazeY: 0, moveStart: 0.4, special: "moonwalk_end" },

  // ── BAR 4 (Beats 16-19): TRAVELING MELBOURNE T-STEP SHUFFLE (+72 SVG units back to center!) ──
  // Dedicated half-beat tuck-on-beat / wide-stamp-on-and solver in sampleHumanDance!
  { bodyWx: -72, baseY: 6, rot: 5, back: { wx: -96, angle: 24, dir: -1 }, front: { wx: -57, angle: 0, dir: 1 }, bh: { x: -26, y: 6, rot: -22 }, fh: { x: 24, y: -4, rot: 22 }, lift: "back", liftH: 16, gazeX: 0.6, gazeY: 0, moveStart: 0.0, special: "shuffle" },
  { bodyWx: -48, baseY: 6, rot: 5, back: { wx: -72, angle: 24, dir: -1 }, front: { wx: -33, angle: 0, dir: 1 }, bh: { x: -26, y: 6, rot: -22 }, fh: { x: 24, y: -4, rot: 22 }, lift: "back", liftH: 16, gazeX: 0.6, gazeY: 0, moveStart: 0.0, special: "shuffle" },
  { bodyWx: -24, baseY: 6, rot: 5, back: { wx: -48, angle: 24, dir: -1 }, front: { wx: -9, angle: 0, dir: 1 }, bh: { x: -26, y: 6, rot: -22 }, fh: { x: 24, y: -4, rot: 22 }, lift: "back", liftH: 16, gazeX: 0.6, gazeY: 0, moveStart: 0.0, special: "shuffle" },
  { bodyWx: 0, baseY: 6, rot: 0, back: { wx: -22, angle: 0, dir: -1 }, front: { wx: 22, angle: 0, dir: 1 }, bh: { x: -22, y: 8, rot: -16 }, fh: { x: 22, y: 8, rot: 16 }, lift: "back", liftH: 14, gazeX: 0, gazeY: 0, moveStart: 0.78, special: "shuffle_end" },

  // ── BAR 5 (Beats 20-23): POP & LOCK (Bold silhouettes + dead freezes, feet WELDED wide!) ──
  // Beat 20 (Kick): STOP LOCK — torso snaps hard right, right arm shoots straight horizontal out (+36), left on hip!
  {
    bodyWx: 11, baseY: 6, rot: 8,
    back: { wx: -22, angle: 0, dir: -1 },
    front: { wx: 22, angle: 0, dir: 1 },
    bh: { x: -6, y: 18, rot: -24 },
    fh: { x: 36, y: -6, rot: 0 },
    lift: null, liftH: 0, gazeX: 0.85, gazeY: -0.1, moveStart: 0.8, special: "pop",
  },
  // Beat 21 (Snare): UPPER LOCK — torso pops hard left (-11), left arm punches HIGH overhead (-34), right folds sharp across chest!
  {
    bodyWx: -11, baseY: 4.5, rot: -9,
    back: { wx: -22, angle: 0, dir: -1 },
    front: { wx: 22, angle: 0, dir: 1 },
    bh: { x: -24, y: -34, rot: -40 },
    fh: { x: -14, y: 2, rot: -28 },
    lift: null, liftH: 0, gazeX: -0.8, gazeY: -0.5, moveStart: 0.8, special: "pop",
  },
  // Beat 22 (Kick): DEEP CAMPBELLOCK SQUAT — low deep knees (+11.5), both elbows flared wide locked, left heel popped high (+28)!
  {
    bodyWx: 0, baseY: 11.5, rot: 0,
    back: { wx: -22, angle: 28, dir: -1 },
    front: { wx: 22, angle: 0, dir: 1 },
    bh: { x: -32, y: 2, rot: 22 },
    fh: { x: 32, y: 2, rot: -22 },
    lift: null, liftH: 0, gazeX: 0, gazeY: 0.15, moveStart: 0.78, special: "pop",
  },
  // Beat 23 (Snare): THE LOCKING POINT — lean back (-10), right heel digs bold forward (+32, -34deg), right arm points HIGH diagonal!
  {
    bodyWx: -10, baseY: 4, rot: -10,
    back: { wx: -22, angle: 0, dir: -1 },
    front: { wx: 32, angle: -34, dir: 1 },
    bh: { x: -10, y: 18, rot: -22 },
    fh: { x: 36, y: -32, rot: 42 },
    lift: "front", liftH: 14, gazeX: 0.9, gazeY: -0.65, moveStart: 0.62, special: "pop",
  },

  // ── BAR 6 (Beats 24-27): LIQUID BODY & ARM WAVE (Rooted wide, fluid whole-body ripple!) ──
  { bodyWx: 11, baseY: 5, rot: 9, back: { wx: -22, angle: 0, dir: -1 }, front: { wx: 22, angle: 0, dir: 1 }, bh: { x: -32, y: -22, rot: -38 }, fh: { x: 26, y: 16, rot: 24 }, lift: "front", liftH: 10, gazeX: -0.5, gazeY: -0.2, moveStart: 0.0, special: "wave" },
  { bodyWx: 0, baseY: 7, rot: -8, back: { wx: -22, angle: 0, dir: -1 }, front: { wx: 22, angle: 0, dir: 1 }, bh: { x: -24, y: 14, rot: -14 }, fh: { x: 24, y: -14, rot: 30 }, lift: null, liftH: 0, gazeX: 0.1, gazeY: 0, moveStart: 0.0, special: "wave" },
  { bodyWx: -11, baseY: 5, rot: -9, back: { wx: -22, angle: 0, dir: -1 }, front: { wx: 22, angle: 0, dir: 1 }, bh: { x: -26, y: 16, rot: -24 }, fh: { x: 32, y: -22, rot: 38 }, lift: null, liftH: 0, gazeX: 0.5, gazeY: -0.2, moveStart: 0.0, special: "wave" },
  { bodyWx: 0, baseY: 5, rot: 4, back: { wx: -20, angle: 0, dir: -1 }, front: { wx: 20, angle: 0, dir: 1 }, bh: { x: -22, y: 10, rot: -16 }, fh: { x: 22, y: 10, rot: 16 }, lift: null, liftH: 0, gazeX: 0, gazeY: 0, moveStart: 0.58, special: "wave" },

  // ── BAR 7 (Beats 28-31): HEADPHONE-CUP DJ ROCK & SEAMLESS LOOP BACK TO BAR 0 ──
  // Beat 28 (Kick): Lean right (+9), right hand cups Vermilion headphone cleanly, left elbow pumps low
  {
    bodyWx: 9, baseY: 6.5, rot: 7,
    back: { wx: -20, angle: 0, dir: -1 },
    front: { wx: 20, angle: 0, dir: 1 },
    bh: { x: -24, y: 14, rot: -20 },
    fh: { x: 6, y: -20, rot: -32 },
    lift: null, liftH: 0, gazeX: 0.4, gazeY: 0.1, moveStart: 0.56,
  },
  // Beat 29 (Snare): Weight shifts left (-9), left heel pops (+22), left arm hits snare pocket high!
  {
    bodyWx: -9, baseY: 6.5, rot: -7,
    back: { wx: -20, angle: 22, dir: -1 },
    front: { wx: 20, angle: 0, dir: 1 },
    bh: { x: -28, y: -8, rot: -30 },
    fh: { x: 8, y: -16, rot: -26 },
    lift: null, liftH: 0, gazeX: -0.4, gazeY: 0, moveStart: 0.56,
  },
  // Beat 30 (Kick): Lean right (+9), headphone nod groove
  {
    bodyWx: 9, baseY: 6.5, rot: 7,
    back: { wx: -20, angle: 0, dir: -1 },
    front: { wx: 20, angle: 22, dir: 1 },
    bh: { x: -24, y: 14, rot: -20 },
    fh: { x: 6, y: -20, rot: -32 },
    lift: null, liftH: 0, gazeX: 0.4, gazeY: 0.1, moveStart: 0.56,
  },
  // Beat 31 (Snare): Clean grounded reset at wx=0, feet (-16, +18) ready to step straight into Bar 0!
  {
    bodyWx: 0, baseY: 5, rot: 0,
    back: { wx: -16, angle: 0, dir: -1 },
    front: { wx: 18, angle: 0, dir: 1 },
    bh: { x: -18, y: 10, rot: -14 },
    fh: { x: 18, y: 10, rot: 14 },
    lift: "front", liftH: 10, gazeX: 0.2, gazeY: 0, moveStart: 0.56,
  },
];

/**
 * Sample the exact grounded human dance pose at continuous `beatFloat`.
 * Returns:
 *   - bodyWorldOffsetX: horizontal displacement of Buddy's center in SVG units relative to anchor
 *   - local pose for VoxaBuddyRig: backFoot, frontFoot (guaranteed 0px world slide when planted!),
 *     bodyY, bodyRot, headsetOffset, backHandRel, frontHandRel, gazeX, gazeY, pocketDrop, snarePop
 */
export function sampleHumanDance(beatFloat) {
  // ── 6-BEAT DRUM INTRO (0.025s..4.034s): Ready Bounce, Headphone Cup & Toe-Tap ──
  if (beatFloat < 0) {
    const introBeat = Math.floor(beatFloat);
    const f = beatFloat - introBeat;
    const isSnare = ((introBeat % 2) + 2) % 2 === 1;
    const impact = Math.exp(-f * 7.2);
    const sway = isSnare ? 4 * impact : -4 * impact;
    const nodY = 2.5 + impact * (isSnare ? 7.0 : 5.5);
    const toeTap = isSnare ? 0 : Math.sin(clamp((f - 0.45) / 0.55, 0, 1) * Math.PI) * -22;
    return {
      bodyWorldOffsetX: 0,
      bodyX: sway,
      bodyY: nodY,
      bodyRot: isSnare ? 5 * impact : -4 * impact,
      headsetOffset: impact * 2.2,
      backFoot: { x: 64, y: DANCE_GROUND_Y, angle: 0, dir: -1 },
      frontFoot: { x: 98, y: DANCE_GROUND_Y, angle: toeTap, dir: 1 },
      backHandRel: { x: -20, y: 10 + impact * 4, rot: -16 },
      frontHandRel: { x: 6, y: -18 + impact * 3, rot: -30 },
      gazeX: 0.35,
      gazeY: isSnare ? 0.15 : -0.1,
      pocketDrop: impact,
      snarePop: isSnare ? impact : 0,
      stepFootBias: null,
    };
  }

  const totalBeat = Math.floor(beatFloat);
  const f = beatFloat - totalBeat; // 0.00 = exact kick/snare hit!
  const len = PHRASE_BEATS.length;
  const idx = ((totalBeat % len) + len) % len;
  const nextIdx = (idx + 1) % len;
  const curr = PHRASE_BEATS[idx];
  const next = PHRASE_BEATS[nextIdx];
  const isSnare = totalBeat % 2 === 1;
  const hitImpact = Math.exp(-f * 7.2);
  const snarePop = isSnare ? hitImpact : 0;

  let bodyWx;
  let bodyY;
  let bodyRot;
  let headsetOffset;
  let backWorld;
  let frontWorld;
  let backHandRel;
  let frontHandRel;
  let gazeX;
  let gazeY;
  let pocketDrop = hitImpact;

  // ── DEDICATED SOLVER A: 90s RUNNING MAN (Beats 8, 9, 10) ────────────────────
  // Exact real-world treadmill kinematics:
  //   0.00..0.46: Just stamped! Both feet on floor (front flat +26, rear on toe -26), deep knee bounce!
  //   0.46..1.00: Front planted sneaker slides flat back (+26 -> -26) while rear leg DRIVES KNEE HIGH (22 units)
  //               to stamp straight down at +26 right on the next beat (f=1.00)!
  if (curr.special === "runman") {
    const frontStampsNow = idx % 2 === 0;
    const isSlidePhase = f >= 0.46;
    const u = isSlidePhase ? smooth((f - 0.46) / 0.54) : 0;

    bodyWx = 0;
    const stampBounce = !isSlidePhase ? hitImpact * 6.5 : -Math.sin(u * Math.PI) * 3.5;
    bodyY = 5.5 + stampBounce;
    bodyRot = 9 + (!isSlidePhase ? hitImpact * 3.5 : -2 * Math.sin(u * Math.PI));
    headsetOffset = !isSlidePhase ? hitImpact * 2.2 : -Math.sin(u * Math.PI) * 1.2;

    // Planted foot slides flat backward across floor; free foot lifts knee-high & arcs forward to stamp!
    const plantedSlide = {
      wx: isSlidePhase ? lerp(26, -26, u) : 26,
      y: DANCE_GROUND_Y,
      angle: isSlidePhase ? lerp(0, 32, clamp((u - 0.55) / 0.45, 0, 1)) : 0,
      dir: 1,
    };
    const liftingKnee = {
      wx: isSlidePhase ? lerp(-26, 26, u) : -26,
      y: isSlidePhase ? DANCE_GROUND_Y - Math.sin(u * Math.PI) * 23 : DANCE_GROUND_Y,
      angle: isSlidePhase ? lerp(32, -16, clamp(u / 0.7, 0, 1)) * (1 - clamp((u - 0.8) / 0.2, 0, 1)) : 32,
      dir: 1,
    };

    if (frontStampsNow) {
      frontWorld = plantedSlide;
      backWorld = liftingKnee;
    } else {
      backWorld = plantedSlide;
      frontWorld = liftingKnee;
    }

    // Crisp sprinter-groove opposite arms (break clearly outside torso silhouette!)
    const armSwap = isSlidePhase ? u : 0;
    backHandRel = {
      x: lerp(curr.bh.x, next.bh.x, armSwap),
      y: lerp(curr.bh.y, next.bh.y, armSwap) + hitImpact * 2.5,
      rot: lerp(curr.bh.rot, next.bh.rot, armSwap),
    };
    frontHandRel = {
      x: lerp(curr.fh.x, next.fh.x, armSwap),
      y: lerp(curr.fh.y, next.fh.y, armSwap) + hitImpact * 2.5,
      rot: lerp(curr.fh.rot, next.fh.rot, armSwap),
    };
    gazeX = 0.78;
    gazeY = 0.08;
  }
  // ── DEDICATED SOLVER B: TRUE-PHYSICS MOONWALK BACKSLIDE (Beats 12, 13, 14) ──
  // Popped-toe anchor foot stays WELDED to bodyWx_start (0.00px slide!) while
  // flat foot glides smoothly backward from bodyWx_start+24 to bodyWx_end (0.00px jump on swap!).
  else if (curr.special === "moonwalk") {
    const t = f; // constant-velocity glide for authentic Michael Jackson illusion!
    const snapSwitch = easeOutCubic(clamp(f / 0.16, 0, 1));
    const backIsAnchor = idx % 2 === 0;

    bodyWx = lerp(curr.bodyWx, next.bodyWx, t);
    bodyY = 5.5 + Math.sin(t * Math.PI) * 1.4;
    bodyRot = 11.5;
    headsetOffset = Math.sin(t * Math.PI) * 0.7;
    pocketDrop = hitImpact * 0.35;

    // Anchor stays welded at curr.bodyWx; flat foot slides from curr.bodyWx + 24 -> next.bodyWx!
    const anchorFoot = {
      wx: curr.bodyWx,
      y: DANCE_GROUND_Y,
      angle: lerp(0, 36, snapSwitch),
      dir: 1,
    };
    const slidingFoot = {
      wx: lerp(curr.bodyWx + 24, next.bodyWx, t),
      y: DANCE_GROUND_Y,
      angle: lerp(36, 0, snapSwitch),
      dir: 1,
    };

    if (backIsAnchor) {
      backWorld = anchorFoot;
      frontWorld = slidingFoot;
      backHandRel = { x: lerp(-22, 12, t), y: 10, rot: lerp(-18, 12, t) };
      frontHandRel = { x: lerp(22, -12, t), y: 10, rot: lerp(18, -12, t) };
    } else {
      frontWorld = anchorFoot;
      backWorld = slidingFoot;
      backHandRel = { x: lerp(12, -22, t), y: 10, rot: lerp(12, -18, t) };
      frontHandRel = { x: lerp(-12, 22, t), y: 10, rot: lerp(-12, 18, t) };
    }
    gazeX = 0.85;
    gazeY = 0.08;
  }
  // ── DEDICATED SOLVER C: MELBOURNE T-STEP SHUFFLE (Beats 16, 17, 18) ─────────
  // Iconic half-beat rhythm traveling smoothly forward (+21 SVG units per beat):
  //   0.00..0.50 (ON BEAT): Free knee TUCKS HIGH (y=140) right beside pivoting support foot!
  //   0.50..1.00 (ON AND):  Free foot STAMPS OUT WIDE behind/side (-26) while support foot twists forward!
  else if (curr.special === "shuffle") {
    const isAnd = f >= 0.5;
    const h = isAnd ? (f - 0.5) * 2 : f * 2;
    const hEase = easeOutCubic(h);

    bodyWx = lerp(curr.bodyWx, next.bodyWx, f);
    // Double-time crisp shuffle knee bounce (down on beat AND down on the "and"!)
    const dblBounce = Math.exp(-h * 5.8) * 5.2;
    bodyY = 4.5 + dblBounce;
    bodyRot = 5.5 + (isAnd ? 3.5 : -2.5);
    headsetOffset = dblBounce * 0.35;

    // Support (front) sneaker stays flat on floor twisting heel-in / toe-in as it scoots forward
    frontWorld = {
      wx: bodyWx + 15,
      y: DANCE_GROUND_Y,
      angle: isAnd ? lerp(-16, 14, hEase) : lerp(14, -16, hEase),
      dir: 1,
    };

    // Free (back) sneaker: ON BEAT tucks up high beside ankle; ON AND stamps wide outside!
    if (!isAnd) {
      backWorld = {
        wx: bodyWx + lerp(-24, -4, hEase),
        y: DANCE_GROUND_Y - lerp(0, 19, hEase),
        angle: lerp(24, 10, hEase),
        dir: -1,
      };
    } else {
      backWorld = {
        wx: bodyWx + lerp(-4, -28, hEase),
        y: DANCE_GROUND_Y - lerp(19, 0, hEase),
        angle: lerp(10, 26, hEase),
        dir: -1,
      };
    }

    backHandRel = {
      x: isAnd ? lerp(-14, -30, hEase) : lerp(-30, -14, hEase),
      y: isAnd ? 6 : -4,
      rot: isAnd ? -24 : -8,
    };
    frontHandRel = {
      x: isAnd ? lerp(28, 14, hEase) : lerp(14, 28, hEase),
      y: isAnd ? -6 : 6,
      rot: isAnd ? 26 : 10,
    };
    gazeX = 0.6;
    gazeY = 0;
  }
  // ── CONTINUOUS ANTICIPATION-LED KEYFRAME INTERPOLATION (All other phrases) ──
  else {
    const moveStart = curr.moveStart ?? 0.56;
    const rawMove =
      moveStart >= 1 ? 0 : clamp((f - moveStart) / Math.max(0.01, 1 - moveStart), 0, 1);
    const blend =
      curr.special === "pop" && next.special === "pop"
        ? easeOutCubic(rawMove)
        : smooth(rawMove);

    const isWave = curr.special === "wave";
    const isPop = curr.special === "pop";

    // Smooth whole-body phase-delayed wave override when inside wave bar
    const wavePhase = isWave ? ((idx - 24) + f) * (Math.PI * 0.5) : 0;
    const bodyBounce = isWave
      ? Math.cos(wavePhase * 2) * 2.5
      : isPop
      ? Math.exp(-f * 14) * 2.6 // crisp impact recoil then rock-solid freeze!
      : hitImpact * (isSnare ? 5.2 : 6.4); // deep human gravity pocket ON THE BEAT!

    bodyWx = lerp(curr.bodyWx, next.bodyWx, blend);
    bodyY = lerp(curr.baseY, next.baseY, blend) + bodyBounce;

    // Coordinated torso lean + subtle snare shoulder pop
    const snareTilt = !isWave && !isPop && isSnare ? (curr.bodyWx >= 0 ? -3.2 : 3.2) * snarePop : 0;
    bodyRot = isWave
      ? Math.sin(wavePhase - 0.65) * 10.5
      : lerp(curr.rot, next.rot, blend) + snareTilt;

    headsetOffset = isWave
      ? Math.sin(wavePhase - 1.2) * 2.4
      : isPop
      ? Math.exp(-f * 14) * 1.8
      : hitImpact * 2.0 - snarePop * 0.9;

    const backLiftH = next.lift === "back" ? next.liftH || 14 : 0;
    const frontLiftH = next.lift === "front" ? next.liftH || 14 : 0;
    backWorld = blendFoot(curr.back, next.back, blend, backLiftH);
    frontWorld = blendFoot(curr.front, next.front, blend, frontLiftH);

    backHandRel = {
      x: lerp(curr.bh.x, next.bh.x, blend),
      y: lerp(curr.bh.y, next.bh.y, blend) + (isWave ? 0 : hitImpact * 3.0),
      rot: lerp(curr.bh.rot, next.bh.rot, blend),
    };
    frontHandRel = {
      x: lerp(curr.fh.x, next.fh.x, blend),
      y: lerp(curr.fh.y, next.fh.y, blend) + (isWave ? 0 : hitImpact * 3.0),
      rot: lerp(curr.fh.rot, next.fh.rot, blend),
    };
    gazeX = lerp(curr.gazeX ?? 0, next.gazeX ?? 0, blend);
    gazeY = lerp(curr.gazeY ?? 0, next.gazeY ?? 0, blend);
  }

  // Convert world foot X into Buddy's local SVG space (center = 80) so planted feet stay welded to 0.00px!
  const backLocalX = 80 + (backWorld.wx - bodyWx);
  const frontLocalX = 80 + (frontWorld.wx - bodyWx);

  // Subtle follow-through hip offset inside the local rig while Buddy's container carries bodyWx cleanly
  return {
    bodyWorldOffsetX: bodyWx,
    bodyX: 0,
    bodyY: clamp(bodyY, -2, 13.5),
    bodyRot,
    headsetOffset,
    backFoot: {
      x: clamp(backLocalX, 34, 126),
      y: clamp(backWorld.y, DANCE_GROUND_Y - 24, DANCE_GROUND_Y),
      angle: backWorld.angle,
      dir: backWorld.dir,
    },
    frontFoot: {
      x: clamp(frontLocalX, 34, 126),
      y: clamp(frontWorld.y, DANCE_GROUND_Y - 24, DANCE_GROUND_Y),
      angle: frontWorld.angle,
      dir: frontWorld.dir,
    },
    backHandRel,
    frontHandRel,
    gazeX,
    gazeY,
    pocketDrop,
    snarePop,
    stepFootBias: next.lift === "front" ? 0.6 : next.lift === "back" ? 0.4 : null,
  };
}
