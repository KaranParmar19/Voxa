import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import GradientReveal from "../../components/GradientReveal";

describe("GradientReveal component", () => {
  it("renders in overlay mode without mutating parent pointerEvents", () => {
    const { container } = render(
      <div data-testid="parent" style={{ position: "relative", height: 400 }}>
        <GradientReveal look="voxa" play={{ trigger: "inView", action: "reveal" }} />
      </div>
    );

    const parent = screen.getByTestId("parent");
    expect(parent.style.pointerEvents).toBe("");
    expect(container.querySelector("canvas")).not.toBeNull();
  });

  it("renders children safely in wrapper mode", () => {
    render(
      <GradientReveal look="ember" play={{ trigger: "fixed" }} amount={0}>
        <section>
          <h2>Wrapped Section</h2>
          <button type="button">Action</button>
        </section>
      </GradientReveal>
    );

    expect(screen.getByText("Wrapped Section")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
  });

  it("exposes accessible toggle button when trigger is click", () => {
    render(
      <GradientReveal
        look="voxa"
        play={{ trigger: "click", action: "reveal", label: "Toggle curtain" }}
      />
    );

    const toggle = screen.getByRole("button", { name: "Toggle curtain" });
    expect(toggle).toBeInTheDocument();
    expect(() => fireEvent.click(toggle)).not.toThrow();
  });

  it("renders optional under and over text overlays", () => {
    render(
      <GradientReveal
        look="custom"
        colors={{ curtain: "#0C0C0E", stops: "2", glow: "#F23B13", glow2: "#FAF4EC" }}
        under={{ on: true, text: "Line one\nLine two", tag: "h2" }}
        over={{ on: true, text: "Curtain headline", tag: "h3" }}
      />
    );

    expect(screen.getByText("Line one")).toBeInTheDocument();
    expect(screen.getByText("Line two")).toBeInTheDocument();
    expect(screen.getByText("Curtain headline")).toBeInTheDocument();
  });
});
