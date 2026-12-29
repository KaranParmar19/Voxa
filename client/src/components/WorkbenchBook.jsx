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

  // Angle runs 0 (flat right) -> 1 (turned flat onto left stack).
  // Forward turns 0 -> 1; backward turns 1 -> 0.
  const u = clamp(reverse ? 1 - progress : progress, 0, 1);
  const lift = Math.sin(Math.PI * u); // peaks at 90deg mid-turn
  const billow = clamp(velocity * 1.6, -5.5, 5.5) * lift;

  // Fade the turned leaf softly only in the very final 14% onto the left stack
  // so the left Workbench index remains crisp and readable at rest.
  const fade = settledFade
    ? reverse
      ? clamp((1 - u) / 0.14, 0, 1)
      : clamp((1 - u) / 0.14, 0, 1)
    : 1;

  if (vertical) {
    // Horizontal top binding on <=940px: page lifts up and flips over the top rings
    const deg = u * 174;
    const zLift = lift * 18;
    leaf.style.transform = `translate3d(0, 0, ${zLift.toFixed(1)}px) rotateX(${deg.toFixed(2)}deg) skewX(${(billow * 0.45).toFixed(2)}deg)`;
  } else {
    // Vertical spiral rings on desktop: page lifts off the right and arcs left over the spine
    const deg = -u * 174;
    const zLift = lift * 22;
    leaf.style.transform = `translate3d(0, 0, ${zLift.toFixed(1)}px) rotateY(${deg.toFixed(2)}deg) rotateZ(${(billow * 0.28).toFixed(2)}deg)`;
  }

  leaf.style.opacity = u > 0.86 ? fade.toFixed(3) : "1";

  // Dynamic specular highlight & crease shadow across front & back paper faces
  if (frontSheen) {
    const frontShade = clamp(u * 1.35, 0, 0.72);
    frontSheen.style.opacity = frontShade.toFixed(3);
  }
  if (backSheen) {
    const backShade = clamp((1 - u) * 1.15, 0, 0.65);
    backSheen.style.opacity = backShade.toFixed(3);
  }

  // Soft cast shadow on the underneath revealed page, strongest near 0deg and receding smoothly
  if (castShadow) {
    const shadowAlpha = (1 - u) * 0.42 * Math.min(1, lift * 2.4 + 0.25);
    const shift = vertical ? `translate3d(0, ${(-u * 26).toFixed(1)}%, 0)` : `translate3d(${(-u * 28).toFixed(1)}%, 0, 0)`;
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
  const dragRef = useRef(null);
  const handledPointerRef = useRef(false);
  const [cornerHover, setCornerHover] = useState(null); // "next" | "prev" | null
  const [isTurning, setIsTurning] = useState(false);

  const index = Math.max(
    0,
    tabs.findIndex((tab) => tab.id === active)
  );
  const prevTab = tabs[index - 1] || null;
  const nextTab = tabs[index + 1] || null;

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
    const reset = () => {
      dragRef.current = null;
      cleanup();
    };
    media?.addEventListener?.("change", reset);
    window.addEventListener("resize", reset);
    return () => {
      media?.removeEventListener?.("change", reset);
      window.removeEventListener("resize", reset);
      reset();
    };
  }, [cleanup]);

  const startTurn = useCallback(
    (targetId, { initialProgress = 0, isDrag = false } = {}) => {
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
        // Forward turn: outgoing page rides on the 3D turning leaf; incoming page sits live underneath
        const outgoingSnap = snapshotFrame(live);
        leafFront.replaceChildren(outgoingSnap);
        under.hidden = true;
        select(targetId);
      } else {
        // Backward turn: freeze outgoing page flat underneath while leaf swings in from the left;
        // once React commits the incoming page on the next frame, mount its snapshot onto the leaf front
        // (well before the leaf crosses 90deg where the front face becomes visible).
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
        progress: initialProgress,
        targetProgress: initialProgress,
        velocity: 0,
        dragging: isDrag,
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
  const runPhysicsLoop = useCallback(
    (onFinish) => {
      const session = sessionRef.current;
      if (!session) return;
      if (session.raf) cancelAnimationFrame(session.raf);
      session.lastTime = performance.now();

      const step = (now) => {
        const s = sessionRef.current;
        if (!s) return;

        const dt = Math.min(0.032, Math.max(0.001, (now - s.lastTime) / 1000));
        s.lastTime = now;

        // Tighter follow spring while pointer drags; paper-weight spring when released/clicked
        const stiffness = s.dragging ? 290 : 148;
        const damping = s.dragging ? 31 : 21.5;

        const displacement = s.targetProgress - s.progress;
        const accel = displacement * stiffness - s.velocity * damping;
        s.velocity += accel * dt;
        s.progress += s.velocity * dt;

        // Clamp soft overshoot at physical page stops (0 and 1)
        if (s.progress < 0) {
          s.progress = 0;
          if (s.velocity < 0) s.velocity *= -0.15;
        } else if (s.progress > 1) {
          s.progress = 1;
          if (s.velocity > 0) s.velocity *= -0.15;
        }

        paintLeaf(s);

        const settled =
          !s.dragging &&
          Math.abs(s.targetProgress - s.progress) < 0.003 &&
          Math.abs(s.velocity) < 0.015;

        if (settled) {
          s.progress = s.targetProgress;
          paintLeaf(s);
          const completed = s.targetProgress >= 0.5;
          const originalId = s.originalId;
          cleanup();
          if (!completed) {
            select(originalId);
          }
          onFinish?.();
          return;
        }

        s.raf = requestAnimationFrame(step);
      };

      session.raf = requestAnimationFrame(step);
    },
    [cleanup, select]
  );

  const turn = useCallback(
    (targetId) => {
      if (active === targetId) return;
      dragRef.current = null;
      setCornerHover(null);
      const started = startTurn(targetId, { initialProgress: 0, isDrag: false });
      if (!started) return;
      const session = sessionRef.current;
      if (!session) return;
      session.targetProgress = 1;
      // Gentle initial paper lift impulse so clicks feel tactile and organic
      session.velocity = 1.65;
      runPhysicsLoop();
    },
    [active, runPhysicsLoop, startTurn]
  );

  // Unified drag/click handler shared by corner peels, edge grips, and folio arrows
  const createDragGrip = (direction, extraProps = {}) => {
    const destination = tabs[index + direction] || null;

    return {
      ...extraProps,
      onPointerDown(event) {
        if (!destination || !event.isPrimary || event.button !== 0 || reducedMotion()) {
          return;
        }
        event.stopPropagation();
        try {
          event.currentTarget.setPointerCapture?.(event.pointerId);
        } catch {
          /* Ignore synthetic capture errors */
        }

        const vertical = isVerticalLayout();
        const rect = (stageRef.current || book.current)?.getBoundingClientRect();
        const span = vertical
          ? Math.max(220, rect?.height || 460)
          : Math.max(260, rect?.width || 680);

        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          downTime: performance.now(),
          vertical,
          span,
          direction,
          destinationId: destination.id,
          dragging: false,
          trail: [{ p: 0, t: performance.now() }],
        };
      },
      onPointerMove(event) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId || !event.buttons) return;

        const rawDelta = drag.vertical
          ? (drag.startY - event.clientY) * drag.direction
          : (drag.startX - event.clientX) * drag.direction;

        if (!drag.dragging) {
          if (Math.abs(rawDelta) < 6 && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) {
            return;
          }
          if (rawDelta < 4) return;
          drag.dragging = true;
          setCornerHover(null);
          const started = startTurn(drag.destinationId, {
            initialProgress: 0.02,
            isDrag: true,
          });
          if (started) runPhysicsLoop();
        }

        const session = sessionRef.current;
        if (!session) return;

        const nextProgress = clamp(rawDelta / (drag.span * 0.68), 0, 1);
        session.targetProgress = nextProgress;

        const now = performance.now();
        drag.trail.push({ p: nextProgress, t: now });
        while (drag.trail.length > 2 && now - drag.trail[0].t > 160) {
          drag.trail.shift();
        }
      },
      onPointerUp(event) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        dragRef.current = null;

        try {
          if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        } catch {
          /* Ignore synthetic capture errors */
        }

        if (!drag.dragging) {
          // Clean tap on the corner peel or arrow button triggers full spring turn
          handledPointerRef.current = true;
          queueMicrotask(() => {
            handledPointerRef.current = false;
          });
          turn(drag.destinationId);
          return;
        }

        handledPointerRef.current = true;
        queueMicrotask(() => {
          handledPointerRef.current = false;
        });

        const session = sessionRef.current;
        if (!session) return;

        // Compute true release flick speed over trailing 160ms window (like TactileFlipBook)
        const first = drag.trail[0];
        const last = drag.trail[drag.trail.length - 1];
        const dt = Math.max(0.016, (last.t - first.t) / 1000);
        const flickVelocity = clamp((last.p - first.p) / dt, -5.5, 5.5);

        session.dragging = false;
        session.velocity = flickVelocity;

        // Carry hand momentum into the commit threshold
        const projected = session.progress + flickVelocity * 0.16;
        session.targetProgress = projected > 0.34 ? 1 : 0;
        runPhysicsLoop();
      },
      onPointerCancel(event) {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        dragRef.current = null;
        const session = sessionRef.current;
        if (session) {
          session.dragging = false;
          session.targetProgress = 0;
          runPhysicsLoop();
        }
      },
    };
  };

  // Interactive page overlay rendered INSIDE .book-stage (exact 1:1 bounds of .room-frame)
  const stageOverlay = (
    <>
      {/* Frozen outgoing page placed flat underneath during reverse turns */}
      <div ref={underRef} hidden className="book-under" aria-hidden="true" />

      {/* Dynamic cast shadow falling onto the revealed page underneath */}
      <div ref={castShadowRef} hidden className="book-cast-shadow" aria-hidden="true" />

      {/* True 3D hinged turning leaf (GPU-composited rotateY/rotateX) */}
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

      {/* Tactile Corner Lift & Drag Peel (bottom-right dog-ear for Next page) */}
      {nextTab && !isTurning && (
        <button
          type="button"
          className={`book-corner-peel is-next${cornerHover === "next" ? " is-lifted" : ""}`}
          aria-label={`Flip to ${nextTab.label}`}
          title={`Drag or click corner to flip to ${nextTab.label}`}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setCornerHover("next");
          }}
          onPointerLeave={() => setCornerHover(null)}
          onClick={() => {
            if (handledPointerRef.current) return;
            turn(nextTab.id);
          }}
          {...createDragGrip(1)}
        >
          <span className="book-peel-under" aria-hidden="true" />
          <span className="book-peel-fold" aria-hidden="true" />
        </button>
      )}

      {/* Slim right-edge grab strip for effortless forward edge-dragging */}
      {nextTab && !isTurning && (
        <div
          className="book-edge-strip is-next"
          aria-hidden="true"
          title={`Drag edge to flip to ${nextTab.label}`}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setCornerHover("next");
          }}
          onPointerLeave={() => setCornerHover(null)}
          {...createDragGrip(1)}
        />
      )}

      {/* Slim spine-side grab strip for dragging back to the previous page */}
      {prevTab && !isTurning && (
        <div
          className="book-edge-strip is-prev"
          aria-hidden="true"
          title={`Drag from spine to flip back to ${prevTab.label}`}
          {...createDragGrip(-1)}
        />
      )}
    </>
  );

  const controls = (
    <div className="book-folio">
      <em aria-hidden="true">Drag corner to flip</em>
      <span aria-hidden="true">
        0{index + 1} / 0{tabs.length}
      </span>
    </div>
  );

  return { book, stageRef, stageOverlay, turn, controls, isTurning };
}
