import { useLayoutEffect, useRef, useState } from "react";
import { useSmoothScroll } from "../context/SmoothScrollContext";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import "./session-proof.css";

const chapters = [
  {
    name: "Before",
    heading: "Which",
    accent: "version?",
    copy: "Mina’s board shows v3. Lee is coding from a screenshot of v2. Which version should Sam review?",
    action: "See how Voxa helps",
  },
  {
    name: "Together",
    heading: "One shared",
    accent: "room.",
    copy: "In Voxa, Mina circles v3 on the shared board. Lee updates the code beside it while Sam follows along on the call.",
    action: "See the handoff",
  },
  {
    name: "Ready",
    heading: "Ready for",
    accent: "review.",
    copy: "Lee links the updated code to the sync step. Tomorrow, Sam can open the sketch and jump straight to the lines that changed.",
    action: "Try the shared board",
  },
];

function ProofDrawing() {
  return (
    <svg className="proof-drawing" aria-hidden="true" viewBox="0 0 720 610" fill="none"
      strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id="proof-dots" width="18" height="18" patternUnits="userSpaceOnUse">
          <circle cx="5" cy="4" r="1.2" fill="#b7ad9e" />
        </pattern>
        <pattern id="proof-lines" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <path d="M0 0V7" stroke="#211a13" strokeWidth="2" />
        </pattern>
        <linearGradient id="proof-paper" x2=".15" y2="1">
          <stop stopColor="#fffef9"/><stop offset="1" stopColor="#f8f0e2"/>
        </linearGradient>
      </defs>
      {/* The review sheet stays put while the loose pieces find their places. */}
      <g transform="rotate(-2 360 290)">
        <path d="M111 73H639V557H111Z" fill="url(#proof-lines)" />
        <path d="M104 60H628V545H104Z" fill="#ffde15" stroke="currentColor" strokeWidth="3"/>
        <path d="M93 49H615V533H93Z" fill="url(#proof-paper)" stroke="currentColor" strokeWidth="3"/>
        <path d="M95 115H613V531H95Z" fill="url(#proof-dots)" opacity=".7" />
        <path d="M94 114H615M138 115V532" stroke="#c9bfae" strokeWidth="2"/>
        {[164, 279, 394, 509].map(y => <circle key={y} cx="115" cy={y} r="8" fill="#cdbb86" stroke="#706047" strokeWidth="2"/>)}
        <text x="166" y="91" className="proof-mono">MINA / BOARD</text>
        <text x="577" y="91" textAnchor="end" className="proof-mono">v3</text>
        <path d="M315 34H410L400 74H325Z" fill="currentColor" />
        <path d="M334 40L350 13Q362-1 375 13L391 40" stroke="currentColor" strokeWidth="6"/>
        <path d="M330 65H395" stroke="#716b62" strokeWidth="3"/>
        <g className="proof-script" textAnchor="middle">
          <path d="M164 166L316 162L319 238L166 240Z" fill="#ffe600" stroke="currentColor" strokeWidth="3"/>
          <text x="241" y="215">Client</text>
          <path d="M325 202Q366 200 402 204M389 192L404 204L388 215" stroke="currentColor" strokeWidth="4"/>
          <text x="495" y="216">Sync v3</text>
        </g>
        <path data-mark="" pathLength="1" strokeDasharray="1" strokeDashoffset="1" stroke="#e1370e" strokeWidth="5"
          d="M556 169C495 130 397 175 413 224S607 253 582 185Q562 144 488 156" />
        <g data-link="" stroke="#c02b09" strokeWidth="4">
          <path d="M485 256Q457 271 459 309M449 296L459 311L471 296"/>
          <path d="M293 365H265Q238 365 238 339V309M228 320L238 309L249 320"/>
        </g>
      </g>
      <g data-code="">
        <rect x="310" y="301" width="332" height="139" fill="#f23b13" stroke="currentColor" strokeWidth="3"/>
        <rect x="303" y="294" width="332" height="139" fill="currentColor"/>
        <path d="M324 350H609" stroke="#77716b" strokeWidth="1.5"/>
        <text x="325" y="333" className="proof-mono" fill="#fffaf1">LEE / relay.ts</text>
        <text x="325" y="403" fontSize="36" fontFamily="var(--font-mono)" fontWeight="700" fill="#fffaf1">
          sync(<tspan data-version="" fill="#ffe600">v2</tspan>);
        </text>
        <path data-caret="" d="M524 370V407" stroke="#ffe600" strokeWidth="4"/>
      </g>
      <g data-comment="">
        <path d="M133 341H351V507L323 536H133Z" fill="#201409" opacity=".16" transform="translate(6 8)"/>
        <path d="M133 341H351V507L323 536H133Z" fill="#ffe600" stroke="currentColor" strokeWidth="2"/>
        <path d="M351 507L323 536V507Z" fill="#fff5ab" stroke="currentColor" strokeWidth="2"/>
        <path d="M191 316L278 324L275 364L186 356Z" fill="#ff7652" opacity=".83"/>
        <text x="153" y="395" className="proof-mono">SAM</text>
        <g className="proof-script proof-note">
          <text data-note="" x="153" y="450">Which</text>
          <text data-note="" x="153" y="490">one?</text>
        </g>
        <g stroke="currentColor" strokeWidth="5">
          {[4,9,5,14,10,3,8,4].map((h,i) => <path key={i} d={`M${242+i*11} ${387-h}v${h*2}`}/>)}
        </g>
      </g>
      <g data-stamp="" opacity="0">
        <g transform="rotate(-9 504 494)" stroke="#c1300c">
          <rect x="399" y="455" width="210" height="80" rx="5" strokeWidth="5"/>
          <rect x="406" y="462" width="196" height="66" rx="3" strokeWidth="1.5"/>
          <path d="M422 496L437 511L459 477" strokeWidth="6"/>
          <text x="471" y="517" fontFamily="var(--font-poster)" fontSize="52" stroke="none" fill="#c1300c">READY</text>
        </g>
      </g>
    </svg>
  );
}

const ease = t => {
  const n = Math.max(0, Math.min(1, t));
  return n * n * (3 - 2 * n);
};

function makePainter(root) {
  const part = name => root.querySelector("[data-" + name + "]");
  const code = part("code");
  const comment = part("comment");
  const stamp = part("stamp");
  const mark = part("mark");
  const link = part("link");
  const caret = part("caret");
  const version = part("version");
  const notes = root.querySelectorAll("[data-note]");
  const track = part("progress");
  let last = -1;
  let lastStage = -1;
  return progress => {
    if (progress === last) return;
    last = progress;
    const align = ease((progress - .06) / .37);
    const finish = ease((progress - .68) / .22);
    const loose = 1 - align;
    code.setAttribute("transform", `translate(${44 * loose - 10 * finish} ${-27 * loose - 10 * finish}) rotate(${9 * loose - 2} 470 364)`);
    comment.setAttribute("transform", `translate(${-88 * loose - 55 * align} ${-46 * loose - 14 * finish}) rotate(${-11 * loose + 4 * align - 6 * finish} 240 440)`);
    mark.style.strokeDashoffset = 1 - ease((progress - .19) / .18);
    link.style.opacity = finish;
    caret.style.opacity = align * (1 - finish);
    stamp.style.opacity = finish;
    stamp.setAttribute("transform", `translate(504 494) scale(${1.16 - finish * .16}) translate(-504 -494)`);
    track.style.transform = `scaleX(${progress})`;
    const stage = progress < .32 ? 0 : progress < .74 ? 1 : 2;
    if (stage !== lastStage) {
      version.textContent = stage ? "v3" : "v2";
      const [first, second] = [["Which", "one?"], ["I see", "v3."], ["Review", "tomorrow"]][stage];
      notes[0].textContent = first;
      notes[1].textContent = second;
      lastStage = stage;
      return stage;
    }
  };
}

export default function SessionProof({ onTryBoard }) {
  const section = useRef(null);
  const jump = useRef(null);
  const [chapter, setChapter] = useState(0);
  const { scrollTo } = useSmoothScroll();

  useLayoutEffect(() => {
    const root = section.current;
    const spread = root.querySelector(".proof-spread");
    const content = spread.firstElementChild;
    const paint = makePainter(root);
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let travel = 0;
    let frame = 0;
    let visible = true;
    let current = 0;

    function renderAt(progress) {
      const next = paint(progress);
      if (next !== undefined) {
        current = next;
        setChapter(next);
      }
    }

    function update() {
      frame = 0;
      if (!visible || !travel) return;
      const top = root.getBoundingClientRect().top;
      renderAt(Math.min(1, Math.max(0, -top / travel)));
    }

    function schedule() {
      if (travel && visible && !frame) frame = requestAnimationFrame(update);
    }

    function measure() {
      // The sticky spread gains a min-height when pinned. Measure the content
      // and padding so enabling the pin cannot change the fit decision.
      const style = getComputedStyle(spread);
      const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
      const height = content.getBoundingClientRect().height;
      const fits = height > 0 && height + padding <= window.innerHeight;
      root.toggleAttribute("data-pinned", fits && !motion?.matches);
      travel = root.hasAttribute("data-pinned") ? root.offsetHeight - spread.offsetHeight : 0;
      if (travel > 0) update();
      else renderAt(current / 2);
    }

    jump.current = index => {
      // A click selects the page even when the scroll position is already at its limit.
      renderAt(index / 2);
      if (!travel) return;
      const start = window.scrollY + root.getBoundingClientRect().top;
      scrollTo(Math.round(start + travel * [.04, .5, .96][index]), { immediate: true });
    };

    measure();
    const resize = typeof ResizeObserver === "function" && new ResizeObserver(measure);
    if (resize) resize.observe(content);
    const view = typeof IntersectionObserver === "function" && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: "120px" });
    if (view) view.observe(root);
    motion?.addEventListener?.("change", measure);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      jump.current = null;
      if (view) view.disconnect();
      if (resize) resize.disconnect();
      cancelAnimationFrame(frame);
      motion?.removeEventListener?.("change", measure);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
    };
  }, [scrollTo]);

  function onKey(event, index) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = { ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[target].focus({ preventScroll: true });
    jump.current?.(target);
  }

  return (
    <section id="room-assembly" className="session-proof" ref={section} aria-label="From separate drafts to a shared review">
      <div className="proof-spread">
        <div className="vx-wrap">
          <div className="proof-head">
            <span aria-hidden="true">Design review <i>/</i> 0{chapter + 1} of 03</span>
            <div className="proof-tabs" role="group" aria-label="Session chapters">
              {chapters.map(({ name }, i) => (
                <button type="button" key={name} aria-controls="review-example" aria-pressed={chapter === i}
                  onClick={() => jump.current?.(i)} onKeyDown={event => onKey(event, i)}><span aria-hidden="true">0{i + 1}</span>{name}</button>
              ))}
            </div>
            <div className="proof-rule" aria-hidden="true"><span data-progress="" /></div>
          </div>
          <div className="proof-layout">
            <div className="proof-notes">
              <div className="proof-copy" id="review-example" aria-live="polite" aria-atomic="true">
                {chapters.map(({ heading, accent, copy }, i) => (
                  <div key={heading} aria-hidden={chapter !== i} className="proof-caption">
                    <h2>{heading} <em>{accent}</em></h2>
                    <p>{copy}</p>
                  </div>
                ))}
              </div>
              <button type="button" className="proof-next"
                onClick={() => chapter < 2 ? jump.current?.(chapter + 1) : onTryBoard()}>
                {chapters[chapter].action}
                {chapter === 2 ? <ArrowUpRight aria-hidden="true" size={19} /> : <ArrowRight aria-hidden="true" size={19} />}
              </button>
            </div>
            <ProofDrawing />
          </div>
        </div>
      </div>
    </section>
  );
}
