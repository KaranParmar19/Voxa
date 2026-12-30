import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Logo from "../components/Logo";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import "./library.css";

function EditionArt({ kind }) {
  if (kind === "docs") {
    return (
      <svg className="edition-art" viewBox="0 0 360 190" aria-hidden="true">
        <rect x="14" y="14" width="332" height="162" rx="14" fill="#0C0C0E" stroke="#FAF4EC" strokeOpacity="0.28" strokeWidth="1.5" />
        <line x1="184" y1="26" x2="184" y2="164" stroke="#FAF4EC" strokeOpacity="0.18" strokeDasharray="4 4" />
        {/* Left: mini canvas nodes */}
        <rect x="34" y="42" width="66" height="36" rx="6" fill="#FAF4EC" />
        <rect x="44" y="54" width="36" height="5" rx="2" fill="#0C0C0E" />
        <rect x="44" y="64" width="24" height="4" rx="2" fill="#F23B13" />
        <path d="M100 60 C118 60 116 112 134 112" fill="none" stroke="#FFE600" strokeWidth="2.4" strokeDasharray="5 4" />
        <rect x="102" y="96" width="66" height="36" rx="6" fill="#FFE600" />
        <rect x="112" y="108" width="40" height="5" rx="2" fill="#0C0C0E" />
        <rect x="112" y="118" width="28" height="4" rx="2" fill="#0C0C0E" opacity="0.55" />
        {/* Right: mini Yjs code lines */}
        <rect x="204" y="44" width="62" height="6" rx="3" fill="#F23B13" />
        <rect x="274" y="44" width="42" height="6" rx="3" fill="#FAF4EC" opacity="0.85" />
        <rect x="216" y="66" width="96" height="6" rx="3" fill="#FAF4EC" opacity="0.7" />
        <rect x="216" y="88" width="76" height="6" rx="3" fill="#FFE600" />
        <rect x="298" y="85" width="3" height="12" rx="1" fill="#F23B13" />
        <rect x="204" y="110" width="54" height="6" rx="3" fill="#FAF4EC" opacity="0.45" />
        {/* Voice waveform */}
        {[206, 218, 230, 242, 254, 266, 278].map((x, idx) => {
          const h = [10, 20, 14, 24, 16, 22, 10][idx];
          return (
            <rect
              key={x}
              x={x}
              y={146 - h / 2}
              width="5"
              height={h}
              rx="2.5"
              fill={idx % 2 === 1 ? "#F23B13" : "#FAF4EC"}
            />
          );
        })}
      </svg>
    );
  }

  if (kind === "log") {
    return (
      <svg className="edition-art" viewBox="0 0 360 190" aria-hidden="true">
        <rect x="14" y="14" width="332" height="162" rx="14" fill="#0C0C0E" />
        <line x1="48" y1="95" x2="312" y2="95" stroke="#FAF4EC" strokeOpacity="0.25" strokeWidth="2" />
        {[
          { cx: 74, r: 10, fill: "#FAF4EC", bar: 24 },
          { cx: 140, r: 12, fill: "#FAF4EC", bar: 36 },
          { cx: 208, r: 14, fill: "#F23B13", bar: 44 },
          { cx: 282, r: 18, fill: "#FFE600", bar: 52 },
        ].map(({ cx, r, fill, bar }) => (
          <g key={cx}>
            <line x1={cx} y1={95 - bar} x2={cx} y2={95 + bar} stroke={fill} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="3 4" />
            <circle cx={cx} cy="95" r={r} fill={fill} />
          </g>
        ))}
        <text x="48" y="154" fill="#FAF4EC" opacity="0.7" fontFamily="var(--font-mono)" fontSize="11" fontWeight="700">
          v2.1  ·  v2.2  ·  v2.3  ·  v2.4  ·  v2.5
        </text>
      </svg>
    );
  }

  if (kind === "privacy") {
    return (
      <svg className="edition-art" viewBox="0 0 360 190" aria-hidden="true">
        <rect x="14" y="14" width="332" height="162" rx="14" fill="#16161C" stroke="#FAF4EC" strokeOpacity="0.16" strokeWidth="1.5" />
        {/* Peer-to-peer WebRTC audio bridge */}
        <circle cx="88" cy="95" r="30" fill="#FAF4EC" />
        <circle cx="88" cy="95" r="10" fill="#0C0C0E" />
        <circle cx="272" cy="95" r="30" fill="#F23B13" />
        <circle cx="272" cy="95" r="10" fill="#FAF4EC" />
        <path d="M124 85 Q180 48 236 85" fill="none" stroke="#FFE600" strokeWidth="2.5" strokeDasharray="6 5" />
        <path d="M124 105 Q180 142 236 105" fill="none" stroke="#FAF4EC" strokeOpacity="0.6" strokeWidth="2" />
        <rect x="148" y="84" width="64" height="22" rx="6" fill="#0C0C0E" stroke="#FFE600" strokeWidth="1.5" />
        <text x="180" y="99" textAnchor="middle" fill="#FFE600" fontFamily="var(--font-mono)" fontSize="10.5" fontWeight="700">
          P2P
        </text>
      </svg>
    );
  }

  return (
    <svg className="edition-art" viewBox="0 0 360 190" aria-hidden="true">
      <rect x="14" y="14" width="332" height="162" rx="14" fill="#16161C" stroke="#FAF4EC" strokeOpacity="0.16" strokeWidth="1.5" />
      <rect x="44" y="38" width="128" height="114" rx="8" fill="#FAF4EC" />
      <rect x="60" y="56" width="70" height="7" rx="3" fill="#0C0C0E" />
      <rect x="60" y="74" width="94" height="5" rx="2.5" fill="#0C0C0E" opacity="0.4" />
      <rect x="60" y="88" width="84" height="5" rx="2.5" fill="#0C0C0E" opacity="0.4" />
      <rect x="60" y="114" width="54" height="20" rx="5" fill="#F23B13" />
      <rect x="194" y="54" width="124" height="82" rx="8" fill="#0C0C0E" stroke="#FFE600" strokeWidth="1.8" />
      <text x="256" y="92" textAnchor="middle" fill="#FAF4EC" fontFamily="var(--font-mono)" fontSize="12" fontWeight="700">
        100% YOUR
      </text>
      <text x="256" y="112" textAnchor="middle" fill="#FFE600" fontFamily="var(--font-mono)" fontSize="12" fontWeight="700">
        CODE &amp; INK
      </text>
    </svg>
  );
}

export default function Library({
  entries,
  log = false,
  policy,
  headerSlot = null,
  children,
}) {
  const { user } = useAuth();
  const [current, setCurrent] = useState(entries[0]?.id || "");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const { scrollTo, subscribe } = useSmoothScroll();
  const field = useRef(null);
  const index = useRef(null);

  const title = policy?.title ?? (log ? "Changelog" : "Documentation");
  const next = policy?.next ?? (log ? ["/docs", "Read the docs"] : ["/changelog", "See the changelog"]);
  const term = query.trim().toLowerCase();

  const results = useMemo(
    () => (term ? entries.filter((entry) => entry.search.toLowerCase().includes(term)) : entries),
    [entries, term]
  );

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${title} · Voxa`;
    const sync = () => {
      if (!results.length) return;
      const atEnd =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const active = results.filter(
        (entry) => document.getElementById(entry.id)?.getBoundingClientRect().top <= 135
      );
      const linked = results.find((entry) => entry.id === window.location.hash.slice(1));
      const last =
        linked && document.getElementById(linked.id)?.getBoundingClientRect().top >= 0
          ? linked
          : results.at(-1);
      const fitsPage = document.documentElement.scrollHeight <= window.innerHeight;
      const visible = fitsPage ? linked || results[0] : active.at(-1) || results[0];
      if (visible || last) {
        setCurrent((atEnd ? last : visible).id);
      }
    };
    const jump = () => {
      const hashId = window.location.hash.slice(1);
      if (hashId) {
        const target = document.getElementById(hashId);
        if (target) scrollTo(target, { immediate: true });
      }
      sync();
    };
    const frame = requestAnimationFrame(jump);
    const unsubScroll = subscribe(sync);
    window.addEventListener("hashchange", jump);
    window.addEventListener("resize", sync);
    return () => {
      document.title = previousTitle;
      cancelAnimationFrame(frame);
      unsubScroll();
      window.removeEventListener("hashchange", jump);
      window.removeEventListener("resize", sync);
    };
  }, [results, title, scrollTo, subscribe]);

  function closeIndex() {
    setOpen(false);
  }

  useEffect(() => {
    function keydown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        field.current?.blur();
      }
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (
        event.key === "/" &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !typing
      ) {
        event.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => field.current?.focus());
      }
    }
    function dismiss(event) {
      if (!index.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("keydown", keydown);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, []);

  const selected = results.find((entry) => entry.id === current) || results[0] || entries[0];

  return (
    <div className={policy ? "library legal " + policy.id : log ? "library library-log" : "library library-docs"}>
      <header className="library-bar">
        <div className="library-width">
          <Link to="/" aria-label="Voxa home"><Logo interactive /></Link>
          <nav aria-label="Main">
            <Link to="/#the-room">Workbench</Link>
            <Link to="/#how-it-works">How it works</Link>
            {policy ? (
              <>
                <NavLink to="/privacy">Privacy</NavLink>
                <NavLink to="/terms">Terms</NavLink>
              </>
            ) : (
              <>
                <NavLink to="/docs">Docs</NavLink>
                <NavLink to="/changelog">Changelog</NavLink>
              </>
            )}
          </nav>
          <Link className="library-sign" to={user ? "/dashboard" : "/login"}>
            {user ? "Dashboard" : "Sign in"} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main>
        <div className="library-cover">
          <div className="library-width">
            <h1 aria-label={title}>{title}<span>.</span></h1>
            <EditionArt kind={policy?.id ?? (log ? "log" : "docs")} />
          </div>
        </div>
        <div className="library-width library-layout">
          <aside ref={index} className="library-index">
            <button type="button" className="library-toggle" onClick={() => setOpen(!open)}
              aria-expanded={open} aria-controls="library-menu">
              <span>{log ? "Releases" : "Contents"}</span>
              {selected?.label || title}
              <ChevronDown size={18} aria-hidden="true" />
            </button>
            <div id="library-menu" data-open={open} data-lenis-prevent={open ? "" : undefined}>
              <div className="library-search">
                <Search size={18} aria-hidden="true" />
                <input
                  ref={field}
                  type="text"
                  aria-label={"Search " + title}
                  placeholder={policy ? "Find a section" : log ? "Find a release" : "Search the docs"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && results.length) {
                      document.getElementById("jump-" + results[0].id)?.click();
                    }
                  }}
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      field.current?.focus();
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                ) : (
                  <kbd>/</kbd>
                )}
              </div>
              <strong className="library-cap" aria-live="polite">
                {term
                  ? `${results.length} ${results.length === 1 ? "match" : "matches"}`
                  : log
                    ? "Release archive"
                    : "Contents"}
              </strong>
              <nav aria-label={log ? "Release archive" : title + " sections"}>
                {results.map((entry) => (
                  <a
                    key={entry.id}
                    id={"jump-" + entry.id}
                    href={"#" + entry.id}
                    data-lenis-prevent=""
                    aria-current={current === entry.id ? "location" : undefined}
                    onClick={() => {
                      closeIndex();
                      document.getElementById(entry.id)?.focus({ preventScroll: true });
                    }}
                  >
                    {log ? <small>{entry.date.slice(0, 3)}</small> : <entry.icon size={18} aria-hidden="true" />}
                    {entry.label}
                    <ArrowRight size={17} aria-hidden="true" />
                  </a>
                ))}
              </nav>
              {!results.length && (
                <p>
                  Try another keyword or{" "}
                  <button type="button" onClick={() => setQuery("")}>show all</button>.
                </p>
              )}
              {policy?.actions}
            </div>
          </aside>
          <div className="library-body">
            {headerSlot}
            {term && (
              <div className="library-filter-banner" role="status">
                <span>
                  Showing <strong>{results.length}</strong> of {entries.length} {log ? "releases" : "sections"} matching &ldquo;{query.trim()}&rdquo;
                </span>
                <button type="button" onClick={() => setQuery("")}>
                  Clear filter
                </button>
              </div>
            )}
            {typeof children === "function"
              ? results.length
                ? children(results, term)
                : (
                  <div className="library-empty" role="status">
                    <h2>No matching entries</h2>
                    <p>No sections matched &ldquo;{query.trim()}&rdquo;. Clear the search query to browse the full archive.</p>
                    <button type="button" onClick={() => setQuery("")}>Reset search</button>
                  </div>
                )
              : children}
          </div>
        </div>
      </main>
      <footer className="library-footer">
        <div className="library-width library-end">
          <div className="library-end-brand">
            <Link to="/" aria-label="Voxa home"><Logo variant="light" /></Link>
            <span>© 2026 Voxa Studio</span>
          </div>
          <nav className="library-end-links" aria-label="Footer navigation">
            <Link to="/">Home</Link>
            <Link to="/docs">Docs</Link>
            <Link to="/changelog">Changelog</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
          </nav>
          <Link className="library-end-next" to={next[0]}>
            {next[1]} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </div>
  );
}
