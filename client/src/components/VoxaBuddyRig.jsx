import { forwardRef, useImperativeHandle, useRef } from "react";
import { sampleHumanDance } from "../utils/buddyDanceChoreo";

// Ground plane inside SVG viewBox (0 0 160 176)
export const RIG_GROUND_Y = 158;
export const RIG_VIEWBOX_W = 160;
export const RIG_VIEWBOX_H = 176;
export const RIG_STRIDE_HALF = 18.5; // Half-stride in SVG units -> full step = 37 SVG units

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 2-bone analytical IK for a rubber-hose leg or arm.
 * bendDir = +1 bends knee/elbow toward +X (forward when facing right), -1 bends backward.
 */
function solveBendPoint(x0, y0, x1, y1, l1, l2, bendDir = 1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.01, l1 + l2 - 0.5);
  const dist = clamp(rawDist, Math.abs(l1 - l2) + 0.5, maxReach);
  const ux = dx / (rawDist || 1);
  const uy = dy / (rawDist || 1);
  const cosAngle = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));
  // Perpendicular vector pointing forward (+X when leg hangs down)
  const px = -uy * bendDir;
  const py = ux * bendDir;
  return {
    x: x0 + (ux * cosAngle + px * sinAngle) * l1,
    y: y0 + (uy * cosAngle + py * sinAngle) * l1,
  };
}

/**
 * Compute foot position & ankle angle for one leg at phase s in [0, 2π).
 * During stance [0, π): foot stays LOCKED flat on RIG_GROUND_Y and sweeps linearly backward,
 * so when gaitPhase advances proportionally to dx, the planted sneaker NEVER slides!
 * During swing [π, 2π): knee bends and sneaker lifts in a clean arc forward.
 */
function computeWalkFoot(hipX, phase, walkBlend, liftScale = 1) {
  const s = ((phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  let footX = hipX;
  let footY = RIG_GROUND_Y;
  let footAngle = 0;

  if (s < Math.PI) {
    // Stance phase: linear sweep from +stride to -stride on the floor
    const t = s / Math.PI; // 0 = heel strike, 0.5 = mid-stance, 1 = toe-off
    footX = hipX + RIG_STRIDE_HALF * (1 - 2 * t);
    footY = RIG_GROUND_Y;

    // Heel-to-toe roll
    if (t < 0.18) {
      footAngle = lerp(-15, 0, t / 0.18);
    } else if (t > 0.78) {
      footAngle = lerp(0, 24, (t - 0.78) / 0.22);
    } else {
      footAngle = 0;
    }
  } else {
    // Swing phase: lifted smooth cosine arc forward
    const u = (s - Math.PI) / Math.PI; // 0 -> 1
    const swingProgress = 0.5 - 0.5 * Math.cos(u * Math.PI);
    footX = hipX + RIG_STRIDE_HALF * (-1 + 2 * swingProgress);
    const lift = Math.sin(u * Math.PI) * 16.5 * liftScale;
    footY = RIG_GROUND_Y - lift;

    if (u < 0.35) {
      footAngle = lerp(24, 10, u / 0.35);
    } else if (u < 0.75) {
      footAngle = lerp(10, -8, (u - 0.35) / 0.4);
    } else {
      footAngle = lerp(-8, -15, (u - 0.75) / 0.25);
    }
  }

  return {
    x: lerp(hipX, footX, walkBlend),
    y: lerp(RIG_GROUND_Y, footY, walkBlend),
    angle: footAngle * walkBlend,
  };
}

/**
 * Articulated 4-ink risograph Voxa Buddy SVG character.
 * Exposes `setPose(pose)` via ref so the 60fps animation loop updates limbs directly
 * without triggering React re-renders.
 */
const VoxaBuddyRig = forwardRef(function VoxaBuddyRig(_, ref) {
  const rootG = useRef(null);
  const propPencilBoard = useRef(null);
  const propPaperPlane = useRef(null);

  const backLegPath = useRef(null);
  const backShoeG = useRef(null);
  const frontLegPath = useRef(null);
  const frontShoeG = useRef(null);

  const backArmPath = useRef(null);
  const backHandG = useRef(null);
  const pencilPropG = useRef(null);

  const bodyG = useRef(null);
  const headsetG = useRef(null);
  const eyesOpenG = useRef(null);
  const eyesHappyG = useRef(null);
  const eyesClosedG = useRef(null);
  const pupilLeftG = useRef(null);
  const pupilRightG = useRef(null);
  const mouthPath = useRef(null);
  const eqBar1 = useRef(null);
  const eqBar2 = useRef(null);
  const eqBar3 = useRef(null);
  const eqBar4 = useRef(null);

  const frontArmPath = useRef(null);
  const frontHandG = useRef(null);
  const cursorPropG = useRef(null);
  const coffeePropG = useRef(null);

  useImperativeHandle(ref, () => ({
    setPose(p) {
      const {
        t = 0, // seconds
        mode = "looking",
        gaitPhase = 0,
        walkBlend = 0, // 0 = standing/idle, 1 = full walk stride
        danceBeat = 0, // continuous beat float for grounded footwork
        danceBlend = 0, // 0..1 smooth blend into/out of dance (zero stop/start snaps!)
        dancePose: externalDancePose = null, // pre-sampled world-space pose from RoamingVoxaBuddy
        musicEnergy = 0, // live 0..1 audio bass energy when Sunflower plays
        turnScaleX = 1, // smooth +1 <-> -1 pivot
        velLean = 0, // degrees forward lean from speed
        squashX = 1,
        squashY = 1,
        lookX = 0, // -1..1 eye gaze X
        lookY = 0, // -1..1 eye gaze Y
        blink = false,
        dragTilt = 0, // dangle tilt when carried
        rideBlend = 0, // 0..1 pencil surfboard mount blend
        planeBlend = 0, // 0..1 paper plane blend
      } = p;

      const isSurfing = mode === "surfing" || rideBlend > 0.05;
      const isFlying = mode === "flying" || mode === "gliding" || planeBlend > 0.05;
      const isDragged = mode === "dragged";
      const isNapping = mode === "napping";
      const isVibing = mode === "vibing";
      const isSketching = mode === "sketching";
      const isCoding = mode === "coding";
      const isCoffee = mode === "coffee";
      const isStretching = mode === "stretching";
      const isWaving = mode === "waving";
      const isExcited = mode === "excited";

      // 1. Root pivot (around ground center 80, RIG_GROUND_Y)
      if (rootG.current) {
        const sX = turnScaleX * squashX;
        const sY = squashY;
        const extraRot = isDragged ? dragTilt : 0;
        rootG.current.setAttribute(
          "transform",
          `translate(80 ${RIG_GROUND_Y}) rotate(${extraRot.toFixed(2)}) scale(${sX.toFixed(3)} ${sY.toFixed(3)}) translate(-80 ${-RIG_GROUND_Y})`
        );
      }

      // 2. Special vehicle props visibility & tilt
      if (propPencilBoard.current) {
        if (rideBlend > 0.02) {
          const carve = Math.sin(t * 7.5) * 3.5;
          const boardY = lerp(14, -4, rideBlend);
          propPencilBoard.current.setAttribute("opacity", rideBlend.toFixed(2));
          propPencilBoard.current.setAttribute(
            "transform",
            `translate(0 ${boardY.toFixed(1)}) rotate(${carve.toFixed(2)} 80 148)`
          );
        } else {
          propPencilBoard.current.setAttribute("opacity", "0");
        }
      }

      if (propPaperPlane.current) {
        if (planeBlend > 0.02) {
          const bank = Math.sin(t * 5.2) * 4.5 + velLean * 0.45;
          propPaperPlane.current.setAttribute("opacity", planeBlend.toFixed(2));
          propPaperPlane.current.setAttribute(
            "transform",
            `translate(0 ${lerp(18, -6, planeBlend).toFixed(1)}) rotate(${bank.toFixed(2)} 80 132)`
          );
        } else {
          propPaperPlane.current.setAttribute("opacity", "0");
        }
      }

      // 3. Torso / Body bounce, lateral weight transfer, lean, and hip position
      // Double-frequency walk bounce: rises over straight stance leg at π/2 & 3π/2, dips at 0 & π
      const walkBounceY = -Math.sin(gaitPhase * 2) * 3.8 * walkBlend;
      const walkBodyRock = Math.cos(gaitPhase) * 2.5 * walkBlend;

      const danceActive = isVibing || danceBlend > 0.02;
      const dancePose = danceActive ? (externalDancePose || sampleHumanDance(danceBeat)) : null;
      const dMix = isVibing ? Math.max(0.01, danceBlend || 1) : danceBlend;

      let idleBodyX = 0;
      let idleBodyY = Math.sin(t * 2.6) * 1.6 * (1 - walkBlend);
      let idleBodyRot = 0;

      if (dancePose) {
        idleBodyX = dancePose.bodyX * dMix;
        idleBodyY = lerp(idleBodyY, dancePose.bodyY, dMix);
        idleBodyRot = dancePose.bodyRot * dMix;
      } else if (isSketching) {
        idleBodyY = Math.sin(t * 7.5) * 1.4 + 2;
        idleBodyRot = 5.5 + Math.sin(t * 9) * 2.2;
      } else if (isCoding) {
        idleBodyY = Math.sin(t * 9) * 1.3 + 2.5;
        idleBodyRot = 4 + Math.sin(t * 4.5) * 1.5;
      } else if (isCoffee) {
        idleBodyY = Math.sin(t * 2.2) * 1.5;
        idleBodyRot = Math.sin(t * 2.2) * 2.2;
      } else if (isStretching) {
        const stretchAmt = Math.sin(clamp(t * 1.6, 0, Math.PI));
        idleBodyY = -5 * Math.abs(Math.sin(t * 2.4));
        idleBodyRot = -4 * Math.sin(t * 2.4) + stretchAmt * 0;
      } else if (isWaving) {
        idleBodyY = -Math.abs(Math.sin(t * 5.2)) * 2.5;
        idleBodyRot = -3 + Math.sin(t * 5.2) * 3;
      } else if (isNapping) {
        idleBodyY = 14 + Math.sin(t * 1.8) * 1.8;
        idleBodyRot = -7 + Math.sin(t * 1.8) * 1.2;
      } else if (isExcited) {
        idleBodyY = -Math.abs(Math.sin(t * 11)) * 10;
        idleBodyRot = Math.sin(t * 11) * 6;
      } else if (isSurfing) {
        idleBodyY = -8 + Math.sin(t * 7.5) * 2.5;
        idleBodyRot = 4 + Math.sin(t * 7.5) * 3.5;
      } else if (isFlying) {
        idleBodyY = -12 + Math.sin(t * 5.2) * 3;
        idleBodyRot = 8 + Math.sin(t * 5.2) * 3;
      } else if (isDragged) {
        idleBodyY = -2;
        idleBodyRot = clamp(dragTilt * 0.35, -10, 10);
      }

      const bodyX = idleBodyX * (1 - walkBlend);
      const bodyY = walkBounceY + idleBodyY;
      const bodyRot = velLean + walkBodyRock + idleBodyRot;
      const hipBaseY = 117 + bodyY * 0.68;

      if (bodyG.current) {
        bodyG.current.setAttribute(
          "transform",
          `translate(${bodyX.toFixed(2)} ${bodyY.toFixed(2)}) rotate(${bodyRot.toFixed(2)} 80 84)`
        );
      }

      // Secondary bounce on headphones (reacts cleanly to beat pocket & wave isolation)
      if (headsetG.current) {
        const hsLagY = dancePose
          ? lerp(-walkBounceY * 0.25, dancePose.headsetOffset, dMix)
          : -walkBounceY * 0.25;
        headsetG.current.setAttribute("transform", `translate(0 ${hsLagY.toFixed(2)})`);
      }

      // 4. Legs & Sneakers (Ground-locked IK with lateral hip shift!)
      const backHipX = 68 + bodyX * 0.85;
      const frontHipX = 92 + bodyX * 0.85;

      let backFoot = computeWalkFoot(68 - 3, gaitPhase + Math.PI, walkBlend, 1);
      let frontFoot = computeWalkFoot(92 + 3, gaitPhase, walkBlend, 1);

      if (dancePose && walkBlend < 0.25) {
        backFoot = {
          x: lerp(64, dancePose.backFoot.x, dMix),
          y: lerp(RIG_GROUND_Y, dancePose.backFoot.y, dMix),
          angle: dancePose.backFoot.angle * dMix,
          dir: dancePose.backFoot.dir,
        };
        frontFoot = {
          x: lerp(96, dancePose.frontFoot.x, dMix),
          y: lerp(RIG_GROUND_Y, dancePose.frontFoot.y, dMix),
          angle: dancePose.frontFoot.angle * dMix,
          dir: dancePose.frontFoot.dir,
        };
      } else if (walkBlend < 0.15 && !isSurfing && !isFlying && !isDragged && !isNapping) {
        const standSway = Math.sin(t * 1.4) * 1.2;
        backFoot = { x: 64 + standSway, y: RIG_GROUND_Y, angle: 0 };
        frontFoot = { x: 96 + standSway, y: RIG_GROUND_Y, angle: 0 };
      } else if (isSurfing) {
        // Knee-bent surfer stance planted cleanly on the yellow drafting pencil!
        const carveY = Math.sin(t * 7.5) * 2.5;
        backFoot = { x: 60, y: 145 + carveY, angle: -8 };
        frontFoot = { x: 100, y: 142 - carveY, angle: 6 };
      } else if (isFlying) {
        // Tucked pilot knees riding the paper airplane
        const bankY = Math.sin(t * 5.2) * 2.5;
        backFoot = { x: 64, y: 136 + bankY, angle: 20 };
        frontFoot = { x: 94, y: 134 - bankY, angle: 16 };
      } else if (isDragged) {
        // Dangling feet kicking playfully in mid-air!
        const kick1 = Math.sin(t * 13) * 11;
        const kick2 = Math.sin(t * 13 + Math.PI) * 11;
        backFoot = { x: 66 + kick1, y: 155 + Math.abs(kick1) * 0.25, angle: 22 + kick1 * 1.4 };
        frontFoot = { x: 94 + kick2, y: 155 + Math.abs(kick2) * 0.25, angle: 22 + kick2 * 1.4 };
      } else if (isNapping) {
        // Seated tucked sneakers on the ground
        backFoot = { x: 62, y: RIG_GROUND_Y, angle: -18 };
        frontFoot = { x: 98, y: RIG_GROUND_Y, angle: 18 };
      }

      // Solve 2-bone knee IK with natural anatomical bend direction matching each foot's facing!
      const backShoeDir = backFoot.dir ?? 1;
      const frontShoeDir = frontFoot.dir ?? 1;
      const backBend = backShoeDir >= 0 ? 1 : -1;
      const frontBend = frontShoeDir >= 0 ? 1 : -1;
      const legLen = dancePose ? 23.5 : 21;
      const backAnkleY = backFoot.y - 10;
      const frontAnkleY = frontFoot.y - 10;
      const backKnee = solveBendPoint(backHipX, hipBaseY, backFoot.x, backAnkleY, legLen, legLen, backBend);
      const frontKnee = solveBendPoint(frontHipX, hipBaseY, frontFoot.x, frontAnkleY, legLen, legLen, frontBend);

      if (backLegPath.current) {
        backLegPath.current.setAttribute(
          "d",
          `M ${backHipX.toFixed(1)} ${hipBaseY.toFixed(1)} Q ${backKnee.x.toFixed(1)} ${backKnee.y.toFixed(1)} ${backFoot.x.toFixed(1)} ${backAnkleY.toFixed(1)}`
        );
      }
      if (backShoeG.current) {
        backShoeG.current.setAttribute(
          "transform",
          `translate(${backFoot.x.toFixed(1)} ${backFoot.y.toFixed(1)}) scale(${backShoeDir.toFixed(2)} 1) rotate(${backFoot.angle.toFixed(1)} 0 -8)`
        );
      }

      if (frontLegPath.current) {
        frontLegPath.current.setAttribute(
          "d",
          `M ${frontHipX.toFixed(1)} ${hipBaseY.toFixed(1)} Q ${frontKnee.x.toFixed(1)} ${frontKnee.y.toFixed(1)} ${frontFoot.x.toFixed(1)} ${frontAnkleY.toFixed(1)}`
        );
      }
      if (frontShoeG.current) {
        frontShoeG.current.setAttribute(
          "transform",
          `translate(${frontFoot.x.toFixed(1)} ${frontFoot.y.toFixed(1)}) scale(${frontShoeDir.toFixed(2)} 1) rotate(${frontFoot.angle.toFixed(1)} 0 -8)`
        );
      }

      // 5. Arms & Hands (Opposite human arm swing + expressive pose blending!)
      const backShoulderX = 46 + bodyX;
      const backShoulderY = 92 + bodyY;
      const frontShoulderX = 114 + bodyX;
      const frontShoulderY = 92 + bodyY;

      // Default walk arm swing (counter-phase to legs: back arm swings WITH front leg!)
      const backArmSwing = Math.sin(gaitPhase) * 18 * walkBlend;
      const frontArmSwing = Math.sin(gaitPhase + Math.PI) * 18 * walkBlend;

      let backHandX = 24 + backArmSwing;
      let backHandY = 98 + bodyY - Math.abs(backArmSwing) * 0.25 + Math.sin(t * 2.5) * 1.8 * (1 - walkBlend);
      let backHandRot = -18 + backArmSwing * 1.2;

      let frontHandX = 136 + frontArmSwing;
      let frontHandY = 96 + bodyY - Math.abs(frontArmSwing) * 0.25 + Math.sin(t * 2.5 + 1) * 1.8 * (1 - walkBlend);
      let frontHandRot = 16 + frontArmSwing * 1.2;

      let showPencil = true;
      let showCursor = true;
      let showCoffee = false;

      if (isSketching) {
        // Right/front arm holds pencil? Bring back pencil hand forward-up to sketch actively!
        showCursor = false;
        backHandX = 128 + Math.sin(t * 11) * 8;
        backHandY = 88 + bodyY + Math.cos(t * 15) * 6;
        backHandRot = 36 + Math.sin(t * 11) * 14;
        frontHandX = 118;
        frontHandY = 108 + bodyY;
        frontHandRot = 10;
      } else if (isCoding) {
        showPencil = false;
        showCursor = false;
        backHandX = 124 + Math.sin(t * 18) * 3;
        backHandY = 102 + bodyY + Math.abs(Math.sin(t * 18)) * -5;
        backHandRot = 12;
        frontHandX = 136 + Math.cos(t * 18) * 3;
        frontHandY = 102 + bodyY + Math.abs(Math.cos(t * 18)) * -5;
        frontHandRot = -8;
      } else if (dancePose) {
        // Put away stray pencil & cursor while dancing so hands read cleanly at 96px
        showPencil = dMix < 0.35;
        showCursor = dMix < 0.35;
        backHandX = lerp(backHandX, backShoulderX + dancePose.backHandRel.x, dMix);
        backHandY = lerp(backHandY, backShoulderY + dancePose.backHandRel.y, dMix);
        backHandRot = lerp(backHandRot, dancePose.backHandRel.rot, dMix);
        frontHandX = lerp(frontHandX, frontShoulderX + dancePose.frontHandRel.x, dMix);
        frontHandY = lerp(frontHandY, frontShoulderY + dancePose.frontHandRel.y, dMix);
        frontHandRot = lerp(frontHandRot, dancePose.frontHandRel.rot, dMix);
      } else if (isCoffee) {
        showCursor = false;
        showCoffee = true;
        const sipCycle = Math.max(0, Math.sin(t * 1.9));
        frontHandX = lerp(132, 114, sipCycle);
        frontHandY = lerp(100, 84, sipCycle) + bodyY;
        frontHandRot = lerp(0, -18, sipCycle);
        backHandX = 28;
        backHandY = 104 + bodyY;
        backHandRot = -12;
      } else if (isStretching) {
        const lift = Math.abs(Math.sin(t * 2.4));
        backHandX = lerp(26, 40, lift);
        backHandY = lerp(94, 34, lift) + bodyY;
        backHandRot = -35 * lift;
        frontHandX = lerp(134, 120, lift);
        frontHandY = lerp(94, 34, lift) + bodyY;
        frontHandRot = 35 * lift;
      } else if (isWaving) {
        showCursor = false;
        frontHandX = 134 + Math.sin(t * 12) * 10;
        frontHandY = 56 + bodyY + Math.cos(t * 12) * 4;
        frontHandRot = 20 + Math.sin(t * 12) * 26;
        backHandX = 26;
        backHandY = 102 + bodyY;
      } else if (isSurfing) {
        // Classic surfer balance arms out wide!
        showPencil = false; // Riding the giant pencil!
        const bal = Math.sin(t * 7.5) * 9;
        backHandX = 18;
        backHandY = 76 + bodyY + bal;
        backHandRot = -24;
        frontHandX = 142;
        frontHandY = 72 + bodyY - bal;
        frontHandRot = 24;
      } else if (isFlying) {
        // Pilot pumping fist forward!
        showPencil = false;
        frontHandX = 138;
        frontHandY = 66 + bodyY + Math.sin(t * 8) * 3;
        frontHandRot = 28;
        backHandX = 24;
        backHandY = 96 + bodyY;
      } else if (isDragged) {
        // Arms thrown up startled!
        backHandX = 26;
        backHandY = 58 + bodyY + Math.sin(t * 14) * 5;
        backHandRot = -40;
        frontHandX = 134;
        frontHandY = 58 + bodyY - Math.sin(t * 14) * 5;
        frontHandRot = 40;
      } else if (isNapping) {
        backHandX = 36;
        backHandY = 114 + bodyY;
        frontHandX = 124;
        frontHandY = 114 + bodyY;
      } else if (isExcited) {
        backHandX = 24;
        backHandY = 54 + bodyY;
        frontHandX = 136;
        frontHandY = 54 + bodyY;
      }

      const armLen = dancePose ? 21 : 17;
      const backElbow = solveBendPoint(backShoulderX, backShoulderY, backHandX, backHandY, armLen, armLen, -1);
      const frontElbow = solveBendPoint(frontShoulderX, frontShoulderY, frontHandX, frontHandY, armLen, armLen, 1);

      if (backArmPath.current) {
        backArmPath.current.setAttribute(
          "d",
          `M ${backShoulderX} ${backShoulderY.toFixed(1)} Q ${backElbow.x.toFixed(1)} ${backElbow.y.toFixed(1)} ${backHandX.toFixed(1)} ${backHandY.toFixed(1)}`
        );
      }
      if (backHandG.current) {
        backHandG.current.setAttribute(
          "transform",
          `translate(${backHandX.toFixed(1)} ${backHandY.toFixed(1)}) rotate(${backHandRot.toFixed(1)})`
        );
      }
      if (pencilPropG.current) {
        pencilPropG.current.setAttribute("opacity", showPencil ? "1" : "0");
      }

      if (frontArmPath.current) {
        frontArmPath.current.setAttribute(
          "d",
          `M ${frontShoulderX} ${frontShoulderY.toFixed(1)} Q ${frontElbow.x.toFixed(1)} ${frontElbow.y.toFixed(1)} ${frontHandX.toFixed(1)} ${frontHandY.toFixed(1)}`
        );
      }
      if (frontHandG.current) {
        frontHandG.current.setAttribute(
          "transform",
          `translate(${frontHandX.toFixed(1)} ${frontHandY.toFixed(1)}) rotate(${frontHandRot.toFixed(1)})`
        );
      }
      if (cursorPropG.current) {
        cursorPropG.current.setAttribute("opacity", showCursor ? "1" : "0");
      }
      if (coffeePropG.current) {
        coffeePropG.current.setAttribute("opacity", showCoffee ? "1" : "0");
      }

      // 6. Facial expressions (blinking, happy eyes, sleepy eyes, eye pupil gaze, cheek EQ)
      const isHappyEyes = isExcited || isVibing || (isCoffee && Math.sin(t * 1.9) > 0.65);
      const isClosedEyes = isNapping || blink;

      if (eyesOpenG.current && eyesHappyG.current && eyesClosedG.current) {
        eyesOpenG.current.setAttribute("opacity", !isClosedEyes && !isHappyEyes ? "1" : "0");
        eyesHappyG.current.setAttribute("opacity", !isClosedEyes && isHappyEyes ? "1" : "0");
        eyesClosedG.current.setAttribute("opacity", isClosedEyes ? "1" : "0");
      }

      const activeLookX = dancePose ? lerp(lookX, dancePose.gazeX ?? lookX, dMix) : lookX;
      const activeLookY = dancePose ? lerp(lookY, dancePose.gazeY ?? lookY, dMix) : lookY;
      const gx = clamp(activeLookX, -1, 1) * 3.4;
      const gy = clamp(activeLookY, -1, 1) * 3.0;
      if (pupilLeftG.current) {
        pupilLeftG.current.setAttribute("transform", `translate(${gx.toFixed(2)} ${gy.toFixed(2)})`);
      }
      if (pupilRightG.current) {
        pupilRightG.current.setAttribute("transform", `translate(${gx.toFixed(2)} ${gy.toFixed(2)})`);
      }

      if (mouthPath.current) {
        if (isDragged) {
          // Cute surprised 'o' mouth!
          mouthPath.current.setAttribute("d", "M 75 94 A 4.5 4.5 0 1 0 84 94 A 4.5 4.5 0 1 0 75 94");
        } else if (isNapping) {
          mouthPath.current.setAttribute("d", "M 74 95 Q 80 98 86 95");
        } else if (isExcited || isWaving || isSurfing) {
          mouthPath.current.setAttribute("d", "M 67 91 Q 80 104 93 91");
        } else {
          mouthPath.current.setAttribute("d", "M 69 92 Q 80 101 91 92");
        }
      }

      // Live cheek voice equalizer bars (locks to beat pocket + live Sunflower audio energy)
      const beatBoost = dancePose
        ? 0.9 + dancePose.pocketDrop * 0.75 + dancePose.snarePop * 0.65 + musicEnergy * 0.85
        : 1;
      const eqEnergy = isVibing ? 1.25 * beatBoost : isNapping ? 0.25 : 0.85;
      const h1 = 2 + Math.abs(Math.sin(t * 7.2)) * 4.5 * eqEnergy;
      const h2 = 3 + Math.abs(Math.sin(t * 9.6 + 1.1)) * 6.0 * eqEnergy;
      const h3 = 2.5 + Math.abs(Math.sin(t * 8.1 + 2.3)) * 5.5 * eqEnergy;
      const h4 = 2 + Math.abs(Math.sin(t * 10.4 + 0.5)) * 4.0 * eqEnergy;
      if (eqBar1.current) {
        eqBar1.current.setAttribute("y1", (97 - h1 / 2).toFixed(1));
        eqBar1.current.setAttribute("y2", (97 + h1 / 2).toFixed(1));
      }
      if (eqBar2.current) {
        eqBar2.current.setAttribute("y1", (97 - h2 / 2).toFixed(1));
        eqBar2.current.setAttribute("y2", (97 + h2 / 2).toFixed(1));
      }
      if (eqBar3.current) {
        eqBar3.current.setAttribute("y1", (97 - h3 / 2).toFixed(1));
        eqBar3.current.setAttribute("y2", (97 + h3 / 2).toFixed(1));
      }
      if (eqBar4.current) {
        eqBar4.current.setAttribute("y1", (97 - h4 / 2).toFixed(1));
        eqBar4.current.setAttribute("y2", (97 + h4 / 2).toFixed(1));
      }
    },
  }));

  return (
    <svg
      className="rvb-rig-svg"
      viewBox={`0 0 ${RIG_VIEWBOX_W} ${RIG_VIEWBOX_H}`}
      fill="none"
      aria-hidden="true"
    >
      <g ref={rootG}>
        {/* Giant Drafting Pencil Surfboard (shown smoothly during pencil ride) */}
        <g ref={propPencilBoard} opacity="0">
          <g transform="translate(8 144)">
            {/* Eraser */}
            <rect x="6" y="2" width="14" height="14" rx="4" fill="#F23B13" stroke="#1E1D22" strokeWidth="2.4" />
            {/* Ferrule */}
            <rect x="18" y="2" width="10" height="14" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.4" />
            {/* Yellow wooden barrel */}
            <rect x="28" y="2" width="88" height="14" fill="#FFE600" stroke="#1E1D22" strokeWidth="2.4" />
            <line x1="28" y1="9" x2="116" y2="9" stroke="#1E1D22" strokeWidth="1.6" opacity="0.35" />
            {/* Sharpened cone + graphite tip */}
            <polygon points="116,2 142,9 116,16" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="131,6 142,9 131,12" fill="#2A2830" />
          </g>
        </g>

        {/* Folded Paper Airplane (shown smoothly during flying/parachute glide) */}
        <g ref={propPaperPlane} opacity="0">
          <g transform="translate(10 124)">
            <polygon points="6,14 140,20 26,34" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="24,25 140,20 34,42" fill="#F23B13" stroke="#1E1D22" strokeWidth="2.4" strokeLinejoin="round" />
            <line x1="16" y1="19" x2="136" y2="20" stroke="#1E1D22" strokeWidth="2" />
          </g>
        </g>

        {/* Back Arm + Pencil */}
        <path
          ref={backArmPath}
          d="M 46 92 Q 34 102 24 98"
          stroke="#26242C"
          strokeWidth="6.8"
          strokeLinecap="round"
          fill="none"
        />
        <g ref={backHandG} transform="translate(24 98)">
          {/* Drafting pencil held in back hand */}
          <g ref={pencilPropG} transform="translate(-4 -4) rotate(-32)">
            <rect x="-4" y="-34" width="8" height="28" rx="1.5" fill="#F23B13" stroke="#1E1D22" strokeWidth="2.2" />
            <rect x="-4" y="-10" width="8" height="5" fill="#FFE600" stroke="#1E1D22" strokeWidth="2" />
            <polygon points="-4,-34 0,-43 4,-34" fill="#FFE600" stroke="#1E1D22" strokeWidth="2" strokeLinejoin="round" />
            <polygon points="-1.5,-39 0,-43 1.5,-39" fill="#26242C" />
          </g>
          {/* Warm cream cartoon glove */}
          <circle cx="0" cy="0" r="9.2" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.5" />
          <path d="M -3.5 -2.5 Q -1 0 -3.5 2.5" stroke="#1E1D22" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {/* Back Leg & Sneaker */}
        <path
          ref={backLegPath}
          d="M 68 117 Q 72 132 64 148"
          stroke="#26242C"
          strokeWidth="7.2"
          strokeLinecap="round"
          fill="none"
        />
        <g ref={backShoeG} transform="translate(64 158)">
          {/* Sock cuff */}
          <rect x="-7" y="-15" width="14" height="6" rx="3" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.2" />
          {/* Vermilion sneaker upper */}
          <path
            d="M -11 -11 H 6 C 14 -11 19 -6 19 -1 H -12 C -14 -4 -14 -9 -11 -11 Z"
            fill="#F23B13"
            stroke="#1E1D22"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* White rubber toe cap + lemon stripe + sole */}
          <path d="M 9 -9 C 15 -9 19 -5 19 -1 H 9 Z" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2" strokeLinejoin="round" />
          <rect x="-13" y="-4" width="33" height="5" rx="2.5" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.2" />
          <line x1="-8" y1="-5" x2="5" y2="-5" stroke="#FFE600" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="-9.5" x2="6" y2="-7.5" stroke="#FFFBF5" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {/* Front Leg & Sneaker */}
        <path
          ref={frontLegPath}
          d="M 92 117 Q 96 132 96 148"
          stroke="#26242C"
          strokeWidth="7.2"
          strokeLinecap="round"
          fill="none"
        />
        <g ref={frontShoeG} transform="translate(96 158)">
          <rect x="-7" y="-15" width="14" height="6" rx="3" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.2" />
          <path
            d="M -11 -11 H 6 C 14 -11 19 -6 19 -1 H -12 C -14 -4 -14 -9 -11 -11 Z"
            fill="#F23B13"
            stroke="#1E1D22"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M 9 -9 C 15 -9 19 -5 19 -1 H 9 Z" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2" strokeLinejoin="round" />
          <rect x="-13" y="-4" width="33" height="5" rx="2.5" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.2" />
          <line x1="-8" y1="-5" x2="5" y2="-5" stroke="#FFE600" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="-9.5" x2="6" y2="-7.5" stroke="#FFFBF5" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {/* Main CRT Speech-Bubble Body + Studio Headphones */}
        <g ref={bodyG}>
          {/* Headphones arch + earcups (bright vibrant Vermilion with crisp outline) */}
          <g ref={headsetG}>
            {/* Back earcup (left) */}
            <rect x="33" y="64" width="14" height="28" rx="7" fill="#F23B13" stroke="#1E1D22" strokeWidth="2.4" />
            {/* Headphone band — bold Vermilion, clean thin ink rim */}
            <path
              d="M 43 66 C 43 21, 117 21, 117 66"
              stroke="#1E1D22"
              strokeWidth="11.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 43 66 C 43 21, 117 21, 117 66"
              stroke="#F23B13"
              strokeWidth="7.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 55 34 C 69 27, 91 27, 105 34"
              stroke="#FFFBF5"
              strokeWidth="2.4"
              strokeLinecap="round"
              opacity="0.85"
              fill="none"
            />
          </g>

          {/* 3D Luminous Warm-Cream Monitor-Bubble Shell */}
          <path
            d="M 45 58 C 45 48, 53 43, 63 43 H 103 C 114 43, 122 50, 122 60 V 102 C 122 112, 114 118, 103 118 H 91 L 85 127 L 80 118 H 60 C 50 118, 45 111, 45 101 Z"
            fill="#F3E7D6"
            stroke="#1E1D22"
            strokeWidth="2.7"
            strokeLinejoin="round"
          />
          <rect
            x="43"
            y="44"
            width="72"
            height="72"
            rx="16"
            fill="#FFFBF5"
            stroke="#1E1D22"
            strokeWidth="2.7"
          />
          {/* Sunny Lemon inner accent trim */}
          <rect
            x="48.5"
            y="49.5"
            width="61"
            height="61"
            rx="12.5"
            fill="#FFE600"
            stroke="#1E1D22"
            strokeWidth="1.8"
          />
          {/* Soft warm studio slate screen (friendly contrast, never harsh pitch-black!) */}
          <rect
            x="52.5"
            y="53.5"
            width="53"
            height="53"
            rx="9.5"
            fill="#2B2933"
          />
          {/* Subtle glass screen sheen */}
          <path
            d="M 55 62 C 62 55, 76 55, 86 55 L 55 82 Z"
            fill="#FFFBF5"
            opacity="0.09"
          />

          {/* Soft rosy studio cheek blushes */}
          <ellipse cx="59" cy="87.5" rx="4.5" ry="2.6" fill="#FF6B4A" opacity="0.52" />
          <ellipse cx="99" cy="87.5" rx="4.5" ry="2.6" fill="#FF6B4A" opacity="0.52" />

          {/* Expressive Open Pie-Cut Eyes (larger & brighter!) */}
          <g ref={eyesOpenG}>
            <path d="M 59 62 Q 66 57 73 61" stroke="#FFFBF5" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M 85 61 Q 92 57 99 62" stroke="#FFFBF5" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="66.5" cy="74.5" rx="9" ry="11" fill="#FFFBF5" />
            <ellipse cx="91.5" cy="74.5" rx="9" ry="11" fill="#FFFBF5" />
            <g ref={pupilLeftG}>
              <ellipse cx="69" cy="75.5" rx="4.3" ry="6" fill="#201E26" />
              <circle cx="71" cy="72.4" r="2.1" fill="#FFFBF5" />
            </g>
            <g ref={pupilRightG}>
              <ellipse cx="94" cy="75.5" rx="4.3" ry="6" fill="#201E26" />
              <circle cx="96" cy="72.4" r="2.1" fill="#FFFBF5" />
            </g>
          </g>

          {/* Happy Laughing Eyes (^ ^) */}
          <g ref={eyesHappyG} opacity="0">
            <path d="M 59 77 Q 66.5 66 74 77" stroke="#FFE600" strokeWidth="3.4" strokeLinecap="round" fill="none" />
            <path d="M 84 77 Q 91.5 66 99 77" stroke="#FFE600" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          </g>

          {/* Blinking / Sleeping Eyes */}
          <g ref={eyesClosedG} opacity="0">
            <path d="M 59 76 Q 66.5 82 74 76" stroke="#FFFBF5" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M 84 76 Q 91.5 82 99 76" stroke="#FFFBF5" strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>

          {/* Cute Nose + Expressive Mouth */}
          <path d="M 78 82 Q 74.5 85.5 79 86.5" stroke="#FFFBF5" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path ref={mouthPath} d="M 69 92 Q 80 101 91 92" stroke="#FFFBF5" strokeWidth="2.8" strokeLinecap="round" fill="none" />

          {/* Live Voice Equalizer Cheek Bars */}
          <g strokeLinecap="round" strokeWidth="2.2">
            <line ref={eqBar1} x1="91" y1="95" x2="91" y2="99" stroke="#FF5A36" />
            <line ref={eqBar2} x1="95" y1="93" x2="95" y2="101" stroke="#FFE600" />
            <line ref={eqBar3} x1="99" y1="94" x2="99" y2="100" stroke="#FF5A36" />
            <line ref={eqBar4} x1="103" y1="95" x2="103" y2="99" stroke="#FFE600" />
          </g>

          {/* Front Earcup + Curved Mic Boom */}
          <rect x="111" y="61" width="16" height="31" rx="8" fill="#F23B13" stroke="#1E1D22" strokeWidth="2.5" />
          <rect x="115" y="67" width="5" height="19" rx="2.5" fill="#FFFBF5" opacity="0.5" />
          <path
            d="M 116 88 Q 108 104 94 103"
            stroke="#FFFBF5"
            strokeWidth="4.4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 116 88 Q 108 104 94 103"
            stroke="#1E1D22"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
          <rect x="86" y="99.5" width="10" height="6.5" rx="3.2" fill="#F23B13" stroke="#1E1D22" strokeWidth="2" />
        </g>

        {/* Front Arm + Yellow Cursor / Coffee Prop */}
        <path
          ref={frontArmPath}
          d="M 114 92 Q 126 102 136 96"
          stroke="#26242C"
          strokeWidth="6.8"
          strokeLinecap="round"
          fill="none"
        />
        <g ref={frontHandG} transform="translate(136 96)">
          {/* Signal Lemon Yellow Cursor Pointer */}
          <g ref={cursorPropG} transform="translate(4 -8) rotate(14)">
            <polygon
              points="0,-24 14,-4 5,-4 8,6 2,8 -1,-2 -8,2"
              fill="#FFE600"
              stroke="#1E1D22"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
          {/* Steaming Studio Espresso Mug (during coffee break) */}
          <g ref={coffeePropG} opacity="0" transform="translate(6 -8)">
            <rect x="-8" y="-10" width="16" height="16" rx="3" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.2" />
            <path d="M 8 -7 H 12 C 15 -7 15 2 12 2 H 8" stroke="#1E1D22" strokeWidth="2.2" fill="none" />
            <rect x="-5" y="-5" width="10" height="5" rx="1.5" fill="#FFE600" />
            <path d="M -3 -14 Q -5 -18 -2 -21 M 3 -14 Q 1 -18 4 -21" stroke="#F23B13" strokeWidth="2" strokeLinecap="round" />
          </g>
          {/* Warm cream cartoon glove */}
          <circle cx="0" cy="0" r="9.2" fill="#FFFBF5" stroke="#1E1D22" strokeWidth="2.5" />
          <path d="M 3.5 -2.5 Q 1 0 3.5 2.5" stroke="#1E1D22" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
});

export default VoxaBuddyRig;
