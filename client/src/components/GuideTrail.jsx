import { useLayoutEffect, useRef } from "react";
import "./guide-trail.css";

// Keep the trail in paper coordinates. Only its drawn length changes on scroll.
export default function GuideTrail() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const svg = root.current;
    const pages = svg.parentElement;
    const markers = Array.from(pages.querySelectorAll(".field-number"));
    const path = svg.querySelector("path");
    const pencil = svg.querySelector("g");
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let centers = [];
    let length = 0;
    let angle = -32;
    let last = -1;
    let visible = true;

    function paint() {
      frame = 0;
      if (!length) return;
      const y = window.innerHeight * .55 - svg.getBoundingClientRect().top;
      const [first, , end] = centers;
      const progress = motion?.matches ? 1 : Math.max(0, Math.min(1, (y - first) / (end - first)));
      if (progress === last) return;
      last = progress;
      const point = path.getPointAtLength(length * progress);
      path.style.strokeDashoffset = String(1 - progress);
      pencil.style.visibility = progress > 0 && progress < 1 ? "visible" : "hidden";
      pencil.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${angle + 8 * Math.sin(progress * 10)})`);
      markers.forEach((marker, i) => {
        marker.parentElement.toggleAttribute("data-read", point.y >= centers[i] - 20);
      });
    }

    function schedule() {
      if (visible && !frame) frame = requestAnimationFrame(paint);
    }

    function measure() {
      const box = svg.getBoundingClientRect();
      if (!box.width || !box.height || !path.getTotalLength || !path.getPointAtLength) return;
      angle = box.width < 60 ? 22 : -32;
      const x = box.width / 2;
      centers = markers.map(marker => {
        const rect = marker.getBoundingClientRect();
        return rect.top - box.top + rect.height / 2;
      });
      let d = `M${x} ${centers[0]}`;
      for (let i = 1; i < centers.length; i++) {
        const start = centers[i - 1];
        const gap = centers[i] - start;
        const bend = Math.min(x * .65, 36) * (i === 1 ? 1 : -1);
        const mid = start + gap * .51;
        d += ` C${x} ${start + gap * .26} ${x + bend} ${mid - 25} ${x} ${mid}`;
        d += ` c${-bend * 1.25} 36 ${-bend * 1.25} -29 0 0`;
        d += ` C${x + bend} ${mid + 25} ${x - bend * .42} ${centers[i] - gap * .24} ${x} ${centers[i]}`;
      }
      path.setAttribute("d", d);
      length = path.getTotalLength();
      last = -1;
      schedule();
    }

    const resize = typeof ResizeObserver === "function" && new ResizeObserver(measure);
    const view = typeof IntersectionObserver === "function" && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
    }, { rootMargin: "100px" });
    measure();
    if (resize) {
      resize.observe(svg);
      markers.forEach(marker => resize.observe(marker.parentElement));
    }
    if (view) view.observe(pages);
    window.addEventListener("resize", measure);
    const onScroll = () => { if (!motion?.matches) schedule(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    motion?.addEventListener?.("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      if (resize) resize.disconnect();
      if (view) view.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll);
      motion?.removeEventListener?.("change", schedule);
    };
  }, []);

  return (
    <svg ref={root} className="field-trail" aria-hidden="true" fill="none" strokeLinecap="round">
      <path stroke="#cb310d" strokeWidth="3" pathLength="1" strokeDasharray="1" />
      <g visibility="hidden" stroke="#101012" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M0 0 -6 -15V-56Q-6-60-2-60H2Q6-60 6-56V-15Z" fill="#ffe600"/>
        <path d="M0 0 -6-15 -3-17 0-15 3-17 6-15Z" fill="#fbd6ae"/>
        <path d="M0 0 -2-5H2Z" fill="#bf2909"/>
        <path d="M-6-48H6V-42H-6Z" fill="#fffdf7"/>
        <path d="M-6-48V-56Q-6-60-2-60H2Q6-60 6-56V-48Z" fill="#ff6542"/>
        <path d="M2-20V-41"/>
      </g>
    </svg>
  );
}
