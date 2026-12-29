import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import SlideHoverNav from "./SlideHoverNav";

export default function SlideNavigation({
  onSelectTool,
  onVermilion = true,
  navigationSurface = "#0C0C0E",
}) {
  const { user } = useAuth();

  const navItems = [
    onVermilion
      ? {
          label: "Workbench",
          href: "#the-room",
          onClick: onSelectTool ? () => onSelectTool("board") : undefined,
        }
      : {
          label: "Workbench",
          to: "/#the-room",
        },
    onVermilion
      ? {
          label: "How it works",
          href: "#how-it-works",
        }
      : {
          label: "How it works",
          to: "/#how-it-works",
        },
    {
      label: "Docs",
      to: "/docs",
    },
    {
      label: "Changelog",
      to: "/changelog",
    },
    user
      ? {
          label: "Dashboard",
          to: "/dashboard",
        }
      : {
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
        ariaLabel="Compact navigation"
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
