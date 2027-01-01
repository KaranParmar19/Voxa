import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderWithProviders } from "./utils/renderWithProviders";
import Docs from "../pages/Docs";
import Terms from "../pages/Terms";

function renderDocs() {
  return renderWithProviders(<Docs />, { route: "/docs", path: "/docs" });
}

function renderTerms() {
  return renderWithProviders(<Terms />, { route: "/terms", path: "/terms" });
}

describe("Docs page", () => {
  it("renders interactive system architecture diagram and product screenshots with explicit dimensions", () => {
    renderDocs();

    expect(screen.getByRole("img", { name: /Voxa Studio System Architecture Diagram/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open SVG/i })).toHaveAttribute("href", "/docs/architecture.svg");

    const authFlowBtn = screen.getByRole("button", { name: "Auth & OAuth" });
    fireEvent.click(authFlowBtn);
    expect(authFlowBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/60-second SHA-256 AuthCode in MongoDB/i)).toBeInTheDocument();

    const images = screen.getAllByRole("img").filter((el) => el.tagName === "IMG");
    expect(images.length).toBeGreaterThanOrEqual(4);
    for (const img of images) {
      expect(img.getAttribute("alt")?.trim().length).toBeGreaterThan(10);
      expect(Number(img.getAttribute("width"))).toBeGreaterThan(0);
      expect(Number(img.getAttribute("height"))).toBeGreaterThan(0);
    }
  });

  it("filters API endpoints by category and switches tabbed code examples", () => {
    renderDocs();

    expect(screen.getByText("/api/auth/exchange-code")).toBeInTheDocument();
    expect(screen.getByText("yjs-update")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Socket Events/i }));
    expect(screen.queryByText("/api/auth/exchange-code")).toBeNull();
    expect(screen.getByText("yjs-update")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "JavaScript" }));
    expect(screen.getByText(/Checkout API Review/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Cloudflare Workers" }));
    expect(screen.getByText(/npx wrangler deploy/i)).toBeInTheDocument();
  });

  it("supports live search filtering and displays an empty state when unmatched", () => {
    renderDocs();

    const search = screen.getByRole("textbox", { name: /Search/i });
    fireEvent.change(search, { target: { value: "idempotent" } });
    expect(screen.getByRole("heading", { name: "Data model & indexing" })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "zzzz-no-such-term" } });
    expect(screen.getByText(/Try another keyword/i)).toBeInTheDocument();
  });
});

describe("Terms of Service page", () => {
  it("renders all 10 production clauses, plain-English summary, role matrix, and search", () => {
    renderTerms();

    expect(screen.getByText("Plain-English Summary")).toBeInTheDocument();
    expect(screen.getByText("Your work stays yours")).toBeInTheDocument();
    expect(screen.getByText("Peer-to-peer, unrecorded")).toBeInTheDocument();
    expect(screen.getByText("Scope & Acceptance of Terms")).toBeInTheDocument();
    expect(screen.getByText("Disclaimers, Limitation of Liability & Updates")).toBeInTheDocument();

    const roleTable = screen.getByRole("table");
    expect(roleTable).toHaveTextContent("Host");
    expect(roleTable).toHaveTextContent("Editor");
    expect(roleTable).toHaveTextContent("Viewer");

    const search = screen.getByRole("textbox", { name: /Search/i });
    fireEvent.change(search, { target: { value: "Wandbox" } });
    expect(screen.getByText("Code Execution & Third-Party Infrastructure")).toBeInTheDocument();
  });
});
