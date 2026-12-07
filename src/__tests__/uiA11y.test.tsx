import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StockShieldWorkspace } from "@/components/StockShieldWorkspace";

describe("StockShieldWorkspace UI & Accessibility", () => {
  it("renders main landmarks, single aria-live region, labeled controls, and fan chart table", () => {
    render(<StockShieldWorkspace />);

    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByLabelText(/Scenario Impact Summary/i)).toHaveAttribute(
      "aria-live",
      "polite"
    );
    expect(screen.getByLabelText(/Supplier Email or WhatsApp Disruption Note/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Working Capital PO Budget/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Inspect SKU/i)).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /Fan chart percentile summary/i })).toBeInTheDocument();
  });

  it("switches Judge Mode presets and updates aria-pressed state", () => {
    render(<StockShieldWorkspace />);

    const portBtn = screen.getByRole("button", { name: /Port Customs Hold/i });
    fireEvent.click(portBtn);
    expect(portBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText(/SUP-IMPORT/i).length).toBeGreaterThanOrEqual(1);
  });

  it("shows validation error when analyzing an empty message", () => {
    render(<StockShieldWorkspace />);

    const textarea = screen.getByLabelText(/Supplier Email or WhatsApp Disruption Note/i);
    fireEvent.change(textarea, { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: /Analyze Shock/i }));

    expect(screen.getByRole("alert")).toHaveTextContent(/cannot|paste/i);
  });
});
