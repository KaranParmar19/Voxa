import React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import WaveFrame from "../../components/WaveFrame";

describe("WaveFrame component", () => {
  it("renders a full-frame wave SVG in default mode", () => {
    const { container } = render(<WaveFrame fillColor="#FAF4EC" />);
    const svg = container.querySelector("svg");
    const path = container.querySelector("path");
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 1000");
    expect(path).not.toBeNull();
    expect(path.getAttribute("fill")).toBe("#FAF4EC");
  });

  it("renders a divider wave SVG in top edge mode with clipped overflow", () => {
    const { container } = render(
      <WaveFrame
        edge="top"
        fillColor="#FAF4EC"
        backgroundColor="#F23B13"
        topIntensity={72}
        topSpeed={1.6}
      />
    );
    const root = container.firstChild;
    const svg = container.querySelector("svg");
    expect(root.style.overflow).toBe("hidden");
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 220");
  });

  it("renders bottom edge divider mode cleanly", () => {
    const { container } = render(
      <WaveFrame edge="bottom" fillColor="#F23B13" bottomIntensity={60} />
    );
    const svg = container.querySelector("svg");
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 220");
  });
});
