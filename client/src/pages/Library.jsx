import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ChevronDown, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import Logo, { BrutalistMark } from "../components/Logo";
import pilot from "../assets/studio/pilot.webp";
import "./library.css";

function Reader() {
  return (
    <svg className="library-reader" viewBox="0 0 376 246" fill="none" aria-hidden="true">
      <ellipse cx="188" cy="226" rx="123" ry="7" fill="currentColor" />
      <g stroke="currentColor" strokeWidth="4" strokeLinecap="round">
        <path d="M66 88 45 72m34-3L67 44m31 8-2-19M313 86l22-13m-32-5 13-27" />
        <path d="M36 115q-2 16-15 18 13 0 15 20 2-20 15-20-14-3-15-18ZM262 11q-2 17-16 20 14 1 16 20 2-18 15-20-13-3-15-20Z" fill="#ffe600" />
      </g>
      <g transform="translate(103 9) rotate(9 86 85)">
        <BrutalistMark size={171} />
      </g>
      <g stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
        <path fill="#ffe600" d="M64 98 175 122Q189 114 202 121L310 93 290 203 201 223Q191 232 176 224L86 205Z" />
        <path d="M75 100 75 87Q152 92 188 124 237 89 300 82L299 96 200 127 190 136 176 127Z" fill="#fff9ea" />
        <path d="M188 133v88M92 139l68 17m-65-6 40 10m-37 1 52 13" />
        <path fill="currentColor" d="M252 135q2 24 25 29-22 4-28 27-2-24-22-29 21-3 25-27Z" />
        <path fill="#fff9ea" d="M61 144c-17 2-22 21-14 35 9 19 39 28 51 15s-6-22-17-26c27 9 27-16 8-24-14-6-24-6-28 0Z" />
        <path d="M66 176q15 2 19 14m-27-6 11 9" />
        <path fill="#fff9ea" d="M316 144c17 2 22 21 14 35-9 19-39 28-51 15s6-22 17-26c-27 9-27-16-8-24 14-6 24-6 28 0Z" />
        <path d="M311 176q-15 2-19 14m27-6-11 9" />
      </g>
    </svg>
  );
}

function Flight() {
  return (
    <div className="library-flight" aria-hidden="true">
      <svg viewBox="0 0 400 220" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M388 170C228 275 207 139 283 146S271 240 125 130" strokeDasharray="8 7" />
        <path d="M302 33Q300 62 274 64Q299 67 302 95Q306 68 328 64Q304 63 302 33Z" fill="currentColor" />
        <path d="M344 16v30m-15-15h30" />
      </svg>
      <img src={pilot} alt="" />
    </div>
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
        document.getElementById(hashId)?.scrollIntoView({ behavior: "instant" });
      }
      sync();
    };
    const frame = requestAnimationFrame(jump);
    window.addEventListener("hashchange", jump);
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      document.title = previousTitle;
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", jump);
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [results, title]);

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
            <Link to="/#tools">Tools</Link>
            {policy ? <>
              <NavLink to="/privacy">Privacy</NavLink>
              <NavLink to="/terms">Terms</NavLink>
            </> : <>
              <NavLink to="/docs">Docs</NavLink>
              <NavLink to="/changelog">Changelog</NavLink>
            </>}
          </nav>
          <Link className="library-sign" to={user ? "/dashboard" : "/login"}>
            {user ? "Dashboard" : "Sign in"} <ArrowUpRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main>
        <div className="library-cover">
          <div className="library-width">
            <h1 aria-label={title}>
              {policy?.lead ?? (log ? "Change" : "Voxa")}
              <em>{policy?.script ?? (log ? "log." : "docs.")}</em>
            </h1>
            {policy?.art ?? (log ? <Flight /> : <Reader />)}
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
      <footer className="library-width library-end">
        <Link to="/" aria-label="Voxa home"><Logo /></Link>
        <Link to={next[0]}>{next[1]} <ArrowRight size={18} aria-hidden="true" /></Link>
      </footer>
    </div>
  );
}
