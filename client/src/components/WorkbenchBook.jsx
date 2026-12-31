import { useCallback, useEffect, useRef, useState } from "react";
import "./workbench-book.css";

const clamp = (n, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

const isVerticalLayout = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(max-width: 940px)")?.matches;

/**
 * Snapshot a live DOM frame into a static, non-interactive clone while preserving
 * scroll positions and textarea values so the turning leaf matches pixel-for-pixel.
 */
function snapshotFrame(live) {
  const clone = live.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.setAttribute("aria-hidden", "true");
  clone.inert = true;

  // Copy live textarea values & scroll offsets so edited code/chat never snaps
  const srcTextareas = live.querySelectorAll("textarea");
  const dstTextareas = clone.querySelectorAll("textarea");
  srcTextareas.forEach((src, i) => {
    if (dstTextareas[i]) {
      dstTextareas[i].value = src.value;
      dstTextareas[i].textContent = src.value;
    }
  });

  const scrollingSelector = "textarea, .bench-messages, pre, .vx-room-panel";
  const srcScrolls = live.querySelectorAll(scrollingSelector);
  const dstScrolls = clone.querySelectorAll(scrollingSelector);
  srcScrolls.forEach((src, i) => {
    const dst = dstScrolls[i];
    if (dst) {
      dst.scrollTop = src.scrollTop;
      dst.scrollLeft = src.scrollLeft;
    }
  });

  return clone;
}

/**
 * Pure GPU-composited per-frame paint (only writes transform & opacity).
 * Renders true 3D hinged rotation with velocity-driven paper billow,
 * specular light sheen across the turning sheet, and dynamic cast shadow
 * receding across the revealed page underneath.
 */
function paintLeaf(session) {
  const {
    leaf,
    frontSheen,
    backSheen,
    castShadow,
    vertical,
    reverse,
    progress,
    velocity,
    settledFade,
  } = session;

  const u = clamp(reverse ? 1 - progress : progress, 0, 1);
  const lift = Math.sin(Math.PI * u);
  const billow = clamp(velocity * 1.6, -5.5, 5.5) * lift;
  const fade = settledFade ? clamp((1 - u) / 0.14, 0, 1) : 1;

  if (vertical) {
    const deg = u * 174;
    const zLift = lift * 18;
    leaf.style.transform = `translate3d(0, 0, ${zLift.toFixed(1)}px) rotateX(${deg.toFixed(2)}deg) skewX(${(billow * 0.45).toFixed(2)}deg)`;
  } else {
    const deg = -u * 174;
    const zLift = lift * 22;
    leaf.style.transform = `translate3d(0, 0, ${zLift.toFixed(1)}px) rotateY(${deg.toFixed(2)}deg) rotateZ(${(billow * 0.28).toFixed(2)}deg)`;
  }

  leaf.style.opacity = u > 0.86 ? fade.toFixed(3) : "1";

  if (frontSheen) {
    const frontShade = clamp(u * 1.35, 0, 0.72);
    frontSheen.style.opacity = frontShade.toFixed(3);
  }
  if (backSheen) {
    const backShade = clamp((1 - u) * 1.15, 0, 0.65);
    backSheen.style.opacity = backShade.toFixed(3);
  }

  if (castShadow) {
    const shadowAlpha = (1 - u) * 0.42 * Math.min(1, lift * 2.4 + 0.25);
    const shift = vertical
      ? `translate3d(0, ${(-u * 26).toFixed(1)}%, 0)`
      : `translate3d(${(-u * 28).toFixed(1)}%, 0, 0)`;
    castShadow.style.opacity = clamp(shadowAlpha, 0, 0.45).toFixed(3);
    castShadow.style.transform = shift;
  }
}

export function usePageTurn(tabs, active, select) {
  const book = useRef(null);
  const stageRef = useRef(null);
  const leafRef = useRef(null);
  const leafFrontRef = useRef(null);
  const leafBackNumRef = useRef(null);
  const leafBackTitleRef = useRef(null);
  const frontSheenRef = useRef(null);
  const backSheenRef = useRef(null);
  const castShadowRef = useRef(null);
  const underRef = useRef(null);

  const sessionRef = useRef(null);
  const [isTurning, setIsTurning] = useState(false);

  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === active)
  );

  const cleanup = useCallback(() => {
    const session = sessionRef.current;
    if (session) {
      if (session.raf) cancelAnimationFrame(session.raf);
      if (session.reverseHydrateRaf) cancelAnimationFrame(session.reverseHydrateRaf);
      sessionRef.current = null;
    }
    if (leafRef.current) {
      leafRef.current.hidden = true;
      leafRef.current.style.removeProperty("transform");
      leafRef.current.style.removeProperty("opacity");
    }
    if (leafFrontRef.current) {
      leafFrontRef.current.replaceChildren();
    }
    if (underRef.current) {
      underRef.current.hidden = true;
      underRef.current.replaceChildren();
    }
    if (castShadowRef.current) {
      castShadowRef.current.hidden = true;
      castShadowRef.current.style.removeProperty("opacity");
      castShadowRef.current.style.removeProperty("transform");
    }
    setIsTurning(false);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const reset = () => cleanup();
    media?.addEventListener?.("change", reset);
    window.addEventListener("resize", reset);
    return () => {
      media?.removeEventListener?.("change", reset);
      window.removeEventListener("resize", reset);
      reset();
    };
  }, [cleanup]);

  const startTurn = useCallback(
    (targetId) => {
      cleanup();
      const targetIndex = tabs.findIndex((tab) => tab.id === targetId);
      if (targetIndex < 0 || targetIndex === index) return false;

      const stage = stageRef.current || book.current;
      const live = stage?.querySelector(".room-frame");
      const leaf = leafRef.current;
      const leafFront = leafFrontRef.current;
      const under = underRef.current;
      const castShadow = castShadowRef.current;

      if (
        reducedMotion() ||
        !live ||
        !leaf ||
        !leafFront ||
        !under ||
        !castShadow ||
        !live.offsetWidth
      ) {
        select(targetId);
        return false;
      }

      const reverse = targetIndex < index;
      const vertical = isVerticalLayout();
      const backTab = reverse ? tabs[targetIndex] : tabs[index];
      const backNum = `0${(reverse ? targetIndex : index) + 1}`;

      if (leafBackNumRef.current) leafBackNumRef.current.textContent = backNum;
      if (leafBackTitleRef.current) {
        leafBackTitleRef.current.textContent = backTab?.label || "";
      }

      if (!reverse) {
        const outgoingSnap = snapshotFrame(live);
        leafFront.replaceChildren(outgoingSnap);
        under.hidden = true;
        select(targetId);
      } else {
        const outgoingSnap = snapshotFrame(live);
        under.replaceChildren(outgoingSnap);
        under.hidden = false;
        leafFront.replaceChildren();
        select(targetId);
      }

      leaf.hidden = false;
      castShadow.hidden = false;
      setIsTurning(true);

      const session = {
        leaf,
        frontSheen: frontSheenRef.current,
        backSheen: backSheenRef.current,
        castShadow,
        vertical,
        reverse,
        originalId: active,
        targetId,
        progress: 0,
        targetProgress: 1,
        velocity: 1.65,
        settledFade: true,
        lastTime: performance.now(),
        raf: 0,
        reverseHydrateRaf: 0,
      };

      sessionRef.current = session;

      if (reverse) {
        session.reverseHydrateRaf = requestAnimationFrame(() => {
          if (sessionRef.current !== session) return;
          const freshLive = (stageRef.current || book.current)?.querySelector(".room-frame");
          if (freshLive && leafFrontRef.current) {
            leafFrontRef.current.replaceChildren(snapshotFrame(freshLive));
          }
        });
      }

      paintLeaf(session);
      return true;
    },
    [active, cleanup, index, select, tabs]
  );

  // Second-order damped spring integrator (60fps GPU-composited)
  const runPhysicsLoop = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    if (session.raf) cancelAnimationFrame(session.raf);
    session.lastTime = performance.now();

    const step = (now) => {
      const s = sessionRef.current;
      if (!s) return;

      const dt = Math.min(0.032, Math.max(0.001, (now - s.lastTime) / 1000));
      s.lastTime = now;

      const stiffness = 148;
      const damping = 21.5;

      const displacement = s.targetProgress - s.progress;
      const accel = displacement * stiffness - s.velocity * damping;
      s.velocity += accel * dt;
      s.progress += s.velocity * dt;

      if (s.progress < 0) {
        s.progress = 0;
        if (s.velocity < 0) s.velocity *= -0.15;
      } else if (s.progress > 1) {
        s.progress = 1;
        if (s.velocity > 0) s.velocity *= -0.15;
      }

      paintLeaf(s);

      const settled =
        Math.abs(s.targetProgress - s.progress) < 0.003 &&
        Math.abs(s.velocity) < 0.015;

      if (settled) {
        s.progress = s.targetProgress;
        paintLeaf(s);
        cleanup();
        return;
      }

      s.raf = requestAnimationFrame(step);
    };

    session.raf = requestAnimationFrame(step);
  }, [cleanup]);

  const turn = useCallback(
    (targetId) => {
      if (active === targetId) return;
      const started = startTurn(targetId);
      if (!started) return;
      runPhysicsLoop();
    },
    [active, runPhysicsLoop, startTurn]
  );

  // Page turn overlay rendered inside .book-stage (exact 1:1 bounds of .room-frame)
  const stageOverlay = (
    <>
      <div ref={underRef} hidden className="book-under" aria-hidden="true" />
      <div ref={castShadowRef} hidden className="book-cast-shadow" aria-hidden="true" />
      <div ref={leafRef} hidden className="book-leaf" aria-hidden="true">
        <div className="book-leaf-face book-leaf-front">
          <div ref={leafFrontRef} className="book-leaf-snapshot" />
          <div ref={frontSheenRef} className="book-leaf-sheen is-front" />
        </div>
        <div className="book-leaf-face book-leaf-back">
          <div className="book-back-folio">
            <span className="book-back-kicker">VOXA WORKBENCH</span>
            <strong ref={leafBackNumRef}>01</strong>
            <em ref={leafBackTitleRef}>Whiteboard</em>
          </div>
          <div ref={backSheenRef} className="book-leaf-sheen is-back" />
        </div>
      </div>
    </>
  );

  const next = tabs[index + 1];
  const controls = (
    <div className="book-folio">
      {next && <button type="button" onClick={() => turn(next.id)} aria-label={`Flip to ${next.label}`}>
        {next.label} <span aria-hidden="true">→</span>
      </button>}
      <span aria-hidden="true">
        0{index + 1} / 0{tabs.length}
      </span>
    </div>
  );

  return { book, stageRef, stageOverlay, turn, controls, isTurning };
}
