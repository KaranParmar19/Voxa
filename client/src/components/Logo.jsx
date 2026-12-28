const ink = "#0c0c0e";
const paper = "#faf4ec";
const vermilion = "#f23b13";

function InkSpot({ color }) {
  return (
    <g>
      <path fill={color} d="M54 1 64 19 82 2 81 24 106 15 96 37 119 35 101 52 120 63 100 70 114 91 90 86 94 110 73 98 65 120 54 101 35 118 36 95 11 104 22 82 0 84 17 67 0 54 21 48 6 27 30 32 26 8 46 21Z" />
      <g transform="rotate(-9 60 60)">
        <g fill="#fff6e4">
          <ellipse cx="48" cy="60" rx="14" ry="28" />
          <ellipse cx="75" cy="60" rx="11.5" ry="25" />
        </g>
        <g fill="#050505" className="voxa-pupils">
          <ellipse cx="55" cy="61" rx="6.5" ry="13" />
          <ellipse cx="81" cy="61" rx="5.5" ry="11.5" />
        </g>
      </g>
    </g>
  );
}

export function BrutalistMark({ color = "currentColor", size = 34, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true"
      style={{ display: "block", flexShrink: 0, ...style }}>
      <InkSpot color={color} />
    </svg>
  );
}

function lookAtPointer({ currentTarget, clientX, clientY, pointerType }) {
  if (pointerType !== "mouse") return;
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  const x = (clientX - left) / width - 152 / 410;
  const y = (clientY - top - height / 2) / width;
  const length = Math.max(.08, Math.hypot(x, y));
  currentTarget.style.setProperty("--gaze", `translate(${5 * x / length - 6}px, ${8 * y / length}px)`);
}

export default function Logo({
  className = "", style, iconOnly = false, variant = "default", interactive = false,
}) {
  const light = variant === "light";
  const spot = variant === "vermilion" ? ink : vermilion;
  if (iconOnly) return <BrutalistMark color={spot} size={38} style={style} />;

  return (
    <svg viewBox="0 0 410 120" width="126" role="img" aria-label="Voxa"
      onPointerMove={interactive ? lookAtPointer : undefined}
      onPointerLeave={interactive ? (e) => e.currentTarget.style.removeProperty("--gaze") : undefined}
      className={`voxa-logo ${className}`} style={{ display: "block", ...style }}
      xmlns="http://www.w3.org/2000/svg">
      <g fill={light ? paper : ink} transform="translate(14 0) skewX(-7)">
        <path d="M0 10H39L49 76 60 10H98L72 110H24Z" />
        <path d="M190 10H232L245 39 259 10H299L270 59 295 110H254L242 80 226 110H186L218 58Z" />
        <path fillRule="evenodd" d="M286 110 321 10H370L399 110H359L356 96H329L325 110ZM334 73H352L345 37Z" />
      </g>
      <g transform="translate(92 0)">
        <InkSpot color={spot} />
      </g>
    </svg>
  );
}
