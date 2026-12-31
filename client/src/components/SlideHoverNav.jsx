import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./SlideHoverNav.css";

/**
 * SlideHoverNav
 * Adapted from Framer SlideHoverNav: a 52x52 menu trigger that smoothly unclips
 * a pill rail to the left on desktop (and drops down on narrow viewports).
 */
export default function SlideHoverNav({
  expanded = false,
  radius = "26px",
  activation = "hover",
  icon = "menu",
  direction = "left",
  mobileDirection = "down",
  items = [],
  surface = "#0C0C0E",
  ink = "#FAF4EC",
  accent = "#FAF4EC",
  triggerInk = "#0C0C0E",
  hoverInk = "#A1A1AA",
  borderColor = "#0C0C0E",
  duration = 420,
  ariaLabel = "Main navigation",
  style,
}) {
  const [interactiveOpen, setOpen] = useState(false);
  const open = expanded || interactiveOpen;
  const [active, setActive] = useState(true);
  const root = useRef(null);
  const trigger = useRef(null);
  const keyboard = useRef(false);
  const id = useId();

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === "undefined") return undefined;

    let visible = true;
    const update = () => {
      const enabled = visible && !document.hidden;
      setActive(enabled);
      if (!enabled) setOpen(false);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });

    observer.observe(node);
    document.addEventListener("visibilitychange", update);
    update();

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const [geometry, setGeometry] = useState({
    side: direction,
    space: 620,
    panel: 188,
    offset: 0,
  });

  const measure = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;

    const vw = window.innerWidth;
    const side = vw < 810 ? mobileDirection : direction;
    const available = side === "left" ? rect.left : vw - rect.right;
    const panel = Math.max(1, Math.min(188, vw - 24));
    const x = rect.left;
    const scale = rect.width ? rect.width / 52 : 1;

    setGeometry({
      side,
      space: Math.max(1, (available - 16) / scale - 6),
      panel,
      offset: Math.min(Math.max(12 - x, 0), vw - 12 - panel - x),
    });
  }, [direction, mobileDirection]);

  useEffect(() => {
    const raf = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  useEffect(() => {
    if (!open || !active) return undefined;
    const raf = requestAnimationFrame(measure);
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, active, measure]);

  const handleItemActivate = (e, item) => {
    if (item.onClick) {
      e.preventDefault();
      item.onClick();
    }
    setOpen(false);
    if (keyboard.current) {
      trigger.current?.focus();
    }
  };

  return (
    <nav
      ref={root}
      aria-label={ariaLabel}
      className="shn-root"
      data-open={open}
      data-active={active}
      data-side={geometry.side}
      data-icon={icon}
      style={{
        ...style,
        "--shn-corner": radius,
        "--shn-space": `${geometry.space}px`,
        "--shn-panel": `${geometry.panel}px`,
        "--shn-offset": `${geometry.offset}px`,
        "--shn-surface": surface,
        "--shn-ink": ink,
        "--shn-accent": accent,
        "--shn-trigger-ink": triggerInk,
        "--shn-hover-ink": hoverInk,
        "--shn-border": borderColor,
        "--shn-t": `${duration}ms`,
        "--shn-ease": "cubic-bezier(.22,1,.36,1)",
      }}
    >
      <div
        className="shn-rail"
        onPointerEnter={(e) => {
          if (
            active &&
            activation === "hover" &&
            e.pointerType === "mouse" &&
            window.innerWidth >= 810
          ) {
            measure();
            setOpen(true);
          }
        }}
        onPointerLeave={(e) => {
          if (
            activation === "hover" &&
            e.pointerType === "mouse" &&
            window.innerWidth >= 810 &&
            !keyboard.current
          ) {
            setOpen(false);
          }
        }}
        onPointerDown={() => {
          keyboard.current = false;
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            keyboard.current = false;
            setOpen(false);
          }
        }}
        onKeyDown={(e) => {
          keyboard.current = true;
          if (e.key === "Escape") {
            e.preventDefault();
            trigger.current?.focus();
            setOpen(false);
          }
        }}
      >
        <button
          type="button"
          className="shn-trigger"
          ref={trigger}
          disabled={expanded}
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls={id}
          onClick={(e) => {
            keyboard.current = e.detail === 0;
            measure();
            setOpen((v) => !v);
          }}
        >
          <i aria-hidden="true" />
          <i aria-hidden="true" />
        </button>

        <div
          className="shn-window"
          id={id}
          aria-hidden={!open}
          style={{ pointerEvents: open ? undefined : "none" }}
        >
          <div className="shn-links">
            {items.map((item, i) => {
              const delay =
                duration *
                (0.08 +
                  Math.min(geometry.side === "left" ? items.length - 1 - i : i, 5) * 0.045);
              const itemStyle = { "--shn-delay": `${delay}ms` };

              if (item.to) {
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={`shn-item${item.className ? ` ${item.className}` : ""}`}
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    style={itemStyle}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              }

              if (item.href) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    className="shn-item"
                    target={item.newTab ? "_blank" : undefined}
                    rel={item.newTab ? "noopener noreferrer" : undefined}
                    tabIndex={open ? 0 : -1}
                    onClick={(e) => handleItemActivate(e, item)}
                    style={itemStyle}
                  >
                    <span>{item.label}</span>
                  </a>
                );
              }

              return (
                <button
                  key={item.label}
                  type="button"
                  className="shn-item"
                  tabIndex={open ? 0 : -1}
                  onClick={(e) => handleItemActivate(e, item)}
                  style={itemStyle}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}
