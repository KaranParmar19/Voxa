import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "./liquid-navigation.css";

const destinations = [
  ["Workbench", "#the-room"],
  ["How it works", "#how-it-works"],
  ["Docs", "/docs"],
  ["Changelog", "/changelog"],
  ["Sign up", "/signup"],
];

function flood(event) {
  const pill = event.currentTarget;
  const bounds = pill.getBoundingClientRect();
  pill.style.setProperty("--x", `${event.clientX - bounds.left}px`);
  pill.style.setProperty("--y", `${event.clientY - bounds.top}px`);
}

export default function LiquidNavigation() {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = event => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <nav ref={root} aria-label="Main navigation" className="drop-nav" data-open={open}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={id}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(value => !value)}>
        <span className="drop-trigger-label">{open ? "Close" : "Menu"}</span>
      </button>
      <div className="drop-list" id={id} inert={!open}>
        {destinations.map(([label, path], index) => {
          const Tag = path.startsWith("#") ? "a" : Link;
          return (
            <Tag key={path} {...(Tag === "a" ? { href: path } : { to: path })}
              className={path === "/signup" ? "drop-signup" : undefined}
              style={{ "--step": index, "--delay": (open ? destinations.length - index - 1 : index) * (open ? 73 : 42) + "ms" }}
              onClick={() => setOpen(false)} onPointerEnter={flood} onPointerLeave={flood}>
              <span>{label}</span>
            </Tag>
          );
        })}
      </div>
    </nav>
  );
}
