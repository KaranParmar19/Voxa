import React from "react";

/**
 * Stepped Brutalist Double-Arch Geometric Monogram Mark
 * Inspired directly by the corner geometric block mark in the reference poster deck.
 */
export function BrutalistMark({ color = "currentColor", size = 34, style = {} }) {
  const height = Math.round(size * 0.56);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 44 24"
      fill="none"
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: "block", flexShrink: 0, ...style }}
    >
      <path
        d="M0 0H10V7C10 9.76142 12.2386 12 15 12C17.7614 12 20 9.76142 20 7V0H24V7C24 9.76142 26.2386 12 29 12C31.7614 12 34 9.76142 34 7V0H44V11H38V24H25V17C25 15.3431 23.6569 14 22 14C20.3431 14 19 15.3431 19 17V24H6V11H0V0Z"
        fill={color}
      />
    </svg>
  );
}

export default function Logo({
  className = "",
  style = {},
  iconOnly = false,
  variant = "default", // "default" | "light" | "vermilion"
}) {
  const isLight = variant === "light";
  const isVermilion = variant === "vermilion";

  const badgeBg = isLight
    ? "#FAF4EC"
    : isVermilion
      ? "#0C0C0E"
      : "#F23B13";
  const markColor = isLight
    ? "#0C0C0E"
    : "#FAF4EC";
  const textColor = isLight || isVermilion ? "#FAF4EC" : "#0C0C0E";
  const subColor = isLight
    ? "rgba(250, 244, 236, 0.78)"
    : isVermilion
      ? "#0C0C0E"
      : "#52525B";

  return (
    <span
      className={`wordmark ${className}`.trim()}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "11px",
        userSelect: "none",
        ...style,
      }}
    >
      <span
        className="wordmark-symbol"
        aria-hidden="true"
        style={{
          width: "38px",
          height: "34px",
          borderRadius: "6px",
          background: badgeBg,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          flexShrink: 0,
        }}
      >
        <BrutalistMark color={markColor} size={24} />
      </span>
      {!iconOnly && (
        <span
          style={{
            display: "inline-flex",
            flexDirection: "column",
            lineHeight: 0.95,
            gap: "2px",
          }}
        >
          <span
            style={{
              display: "inline-flex",
              alignItems: "baseline",
              fontFamily: "var(--font-poster)",
              fontSize: "21px",
              fontWeight: 400,
              letterSpacing: "0.03em",
              textTransform: "uppercase",
              color: textColor,
            }}
          >
            <span>VOXA</span>
            <span
              className="wordmark-period"
              style={{
                display: "inline-block",
                width: "5px",
                height: "5px",
                background: isVermilion ? "#0C0C0E" : "#F23B13",
                marginLeft: "3px",
              }}
            />
          </span>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "9px",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: subColor,
            }}
          >
            CREATIVE
          </span>
        </span>
      )}
    </span>
  );
}
