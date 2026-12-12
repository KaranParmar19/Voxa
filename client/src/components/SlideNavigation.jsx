import React from "react";
import { Link } from "react-router-dom";
import Logo from "./Logo";
import SlideHoverNav from "./SlideHoverNav";

export default function SlideNavigation({
  onSelectTool,
  onVermilion = true,
  navigationSurface = "#0C0C0E",
}) {
  const navItems = [
    {
      label: "Workbench",
      href: onVermilion ? "#the-room" : "/#the-room",
      onClick: onSelectTool ? () => onSelectTool("board") : undefined,
    },
    {
      label: "Tools",
      href: onVermilion ? "#tools" : "/#tools",
    },
    {
      label: "Docs",
      to: "/docs",
    },
    {
      label: "Changelog",
      to: "/changelog",
    },
    {
      label: "Sign in",
      to: "/login",
    },
  ];

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        minHeight: "88px",
        padding: "18px clamp(20px, 4vw, 48px)",
        display: "flex",
        alignItems: "center",
        justifyContent: onVermilion ? "flex-end" : "space-between",
        gap: "12px",
        zIndex: 50,
      }}
    >
      {!onVermilion && (
        <Link
          to="/"
          aria-label="Voxa home"
          style={{
            display: "inline-flex",
            alignItems: "center",
            textDecoration: "none",
          }}
        >
          <Logo variant={navigationSurface === "#0C0C0E" ? "light" : "default"} />
        </Link>
      )}

      <SlideHoverNav
        direction="left"
        mobileDirection="down"
        activation="hover"
        icon="menu"
        items={navItems}
        surface={onVermilion ? "#0C0C0E" : "#FAF4EC"}
        ink={onVermilion ? "#FAF4EC" : "#0C0C0E"}
        accent="#FFFFFF"
        triggerInk="#0C0C0E"
        hoverInk={onVermilion ? "#A1A1AA" : "#71717A"}
      />
    </div>
  );
}
