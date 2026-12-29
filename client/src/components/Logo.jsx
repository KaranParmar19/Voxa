import { useId } from "react";

const INK = "#0C0C0E";
const PAPER = "#FAF4EC";
const VERMILION = "#F23B13";
const LEMON = "#FFE600";

// True G2 continuous-curvature superellipse squircle (64x64 coordinate space)
const SQUIRCLE_PATH =
  "M 32 2 C 53.5 2 62 10.5 62 32 C 62 53.5 53.5 62 32 62 C 10.5 62 2 53.5 2 32 C 2 10.5 10.5 2 32 2 Z";

// Interlocking folded studio "V" ribbons matching the Nano Banana Pro 3 emblem
const LEFT_RIBBON_PATH = "M 11 17.5 H 20.2 L 32 39.8 L 27.4 48.2 Z";
const RIGHT_RIBBON_PATH = "M 43.8 17.5 H 53 L 36.6 48.2 H 27.4 Z";

function isDarkColor(value) {
  const c = String(value || "").trim().toLowerCase();
  return (
    c === "#0c0c0e" ||
    c === "#0a0a0c" ||
    c === "#111" ||
    c === "#111111" ||
    c === "#000" ||
    c === "#000000" ||
    c === "black"
  );
}

function isLightColor(value) {
  const c = String(value || "").trim().toLowerCase();
  return (
    c === "#faf4ec" ||
    c === "#f4efe6" ||
    c === "#fff" ||
    c === "#ffffff" ||
    c === "white"
  );
}

function EmblemArtwork({
  clipId,
  tile,
  leftRibbon,
  rightRibbon,
  beacon,
  rimStroke = null,
  rimOpacity = 1,
  interactive = false,
}) {
  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <path d={SQUIRCLE_PATH} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Continuous-curvature squircle badge */}
        <path d={SQUIRCLE_PATH} fill={tile} />

        {/* Interlocking folded V ribbons + Signal Lemon live studio beacon */}
        <g
          className="voxa-logo-glyph"
          style={
            interactive
              ? {
                  transform:
                    "translate(var(--voxa-dx, 0px), var(--voxa-dy, 0px))",
                  transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                }
              : undefined
          }
        >
          <path
            className="voxa-mark-cursor-a"
            d={LEFT_RIBBON_PATH}
            fill={leftRibbon}
          />
          <path
            className="voxa-mark-cursor-b"
            d={RIGHT_RIBBON_PATH}
            fill={rightRibbon}
          />
          <circle
            className="voxa-mark-beacon"
            cx="32"
            cy="22.4"
            r="4.7"
            fill={beacon}
          />
        </g>
      </g>

      {rimStroke && (
        <path
          d={SQUIRCLE_PATH}
          fill="none"
          stroke={rimStroke}
          strokeOpacity={rimOpacity}
          strokeWidth="1.4"
        />
      )}
    </>
  );
}

/**
 * Voxa Brand Emblem (1:1 Swiss continuous-curvature squircle mark)
 * Used across the live Room session header, favicon, modals, and icon-only slots.
 */
export function BrutalistMark({
  color = INK,
  size = 34,
  accent,
  style,
  className = "",
}) {
  const clipId = `voxa-emblem-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const tile = color === "currentColor" ? INK : color;
  const darkTile = isDarkColor(tile);
  const lightTile = isLightColor(tile);

  const leftRibbon = lightTile ? INK : PAPER;
  const rightRibbon = accent || (darkTile ? VERMILION : lightTile ? VERMILION : INK);
  const beacon = darkTile ? LEMON : lightTile ? LEMON : LEMON;
  const rimStroke = lightTile ? INK : darkTile ? PAPER : null;
  const rimOpacity = lightTile ? 0.16 : darkTile ? 0.14 : 0;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`voxa-mark ${className}`}
      style={{ display: "block", flexShrink: 0, ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      <EmblemArtwork
        clipId={clipId}
        tile={tile}
        leftRibbon={leftRibbon}
        rightRibbon={rightRibbon}
        beacon={beacon}
        rimStroke={rimStroke}
        rimOpacity={rimOpacity}
      />
    </svg>
  );
}

function nudgeEmblem({ currentTarget, clientX, clientY, pointerType }) {
  if (pointerType !== "mouse") return;
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  const dx = Math.max(
    -1,
    Math.min(1, ((clientX - left) / Math.max(1, width) - 0.5) * 2)
  );
  const dy = Math.max(
    -1,
    Math.min(1, ((clientY - top) / Math.max(1, height) - 0.5) * 2)
  );
  currentTarget.style.setProperty("--voxa-dx", `${(dx * 2.1).toFixed(2)}px`);
  currentTarget.style.setProperty("--voxa-dy", `${(dy * 1.7).toFixed(2)}px`);
}

function resetEmblem({ currentTarget }) {
  currentTarget.style.removeProperty("--voxa-dx");
  currentTarget.style.removeProperty("--voxa-dy");
}

/**
 * Voxa Brand Lockup
 * Pairs the Swiss continuous-curvature squircle mark with an optically kerned
 * geometric Space Grotesk wordmark across every product surface:
 * - "default": Warm Paper / light surfaces (Obsidian flagship mark + Obsidian wordmark)
 * - "vermilion": Hero & Signup vermilion fields (Obsidian flagship mark + Warm Paper wordmark)
 * - "light": Dark Obsidian surfaces (Vermilion mark + Warm Paper wordmark)
 * - "lemon": Signal Lemon surfaces (Obsidian flagship mark + Obsidian wordmark)
 */
export default function Logo({
  className = "",
  style,
  iconOnly = false,
  variant = "default",
  interactive = false,
}) {
  const clipId = `voxa-lockup-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  if (iconOnly) {
    const markColor = variant === "light" ? VERMILION : INK;
    return (
      <BrutalistMark
        color={markColor}
        size={34}
        style={style}
        className={className}
      />
    );
  }

  const palette =
    {
      default: {
        tile: INK,
        leftRibbon: PAPER,
        rightRibbon: VERMILION,
        beacon: LEMON,
        wordmark: INK,
        rimStroke: null,
        rimOpacity: 0,
      },
      vermilion: {
        tile: INK,
        leftRibbon: PAPER,
        rightRibbon: VERMILION,
        beacon: LEMON,
        wordmark: PAPER,
        rimStroke: PAPER,
        rimOpacity: 0.16,
      },
      light: {
        tile: VERMILION,
        leftRibbon: PAPER,
        rightRibbon: INK,
        beacon: LEMON,
        wordmark: PAPER,
        rimStroke: null,
        rimOpacity: 0,
      },
      lemon: {
        tile: INK,
        leftRibbon: PAPER,
        rightRibbon: VERMILION,
        beacon: LEMON,
        wordmark: INK,
        rimStroke: null,
        rimOpacity: 0,
      },
    }[variant] || {
      tile: INK,
      leftRibbon: PAPER,
      rightRibbon: VERMILION,
      beacon: LEMON,
      wordmark: INK,
      rimStroke: null,
      rimOpacity: 0,
    };

  return (
    <svg
      viewBox="0 0 166 56"
      width="124"
      height="42"
      role="img"
      aria-label="Voxa"
      onPointerMove={interactive ? nudgeEmblem : undefined}
      onPointerLeave={interactive ? resetEmblem : undefined}
      className={`voxa-logo voxa-logo-${variant} ${className}`}
      style={{ display: "block", height: "auto", overflow: "visible", ...style }}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Flagship Squircle Emblem (scaled cleanly from 64x64 into 56px lockup height) */}
      <g transform="scale(0.875)">
        <EmblemArtwork
          clipId={clipId}
          tile={palette.tile}
          leftRibbon={palette.leftRibbon}
          rightRibbon={palette.rightRibbon}
          beacon={palette.beacon}
          rimStroke={palette.rimStroke}
          rimOpacity={palette.rimOpacity}
          interactive={interactive}
        />
      </g>

      {/* Precision Editorial Wordmark */}
      <text
        x="65"
        y="40.5"
        fill={palette.wordmark}
        fontFamily="'Space Grotesk', 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif"
        fontSize="39"
        fontWeight="700"
        letterSpacing="-0.045em"
      >
        Voxa
      </text>
    </svg>
  );
}
