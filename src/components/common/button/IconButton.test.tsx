// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buttonVariants } from "@/ds/ui/button";
import IconButton from "./IconButton";

import { ButtonSize, ButtonVariant } from "./button-variants";

afterEach(cleanup);

const glyph = <svg data-testid="glyph" />;

describe("IconButton", () => {
  it("uses the label as its accessible name and renders the Storybook 40px ghost icon button", () => {
    render(<IconButton icon={glyph} label="Edit" />);
    const button = screen.getByRole("button", { name: "Edit" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.dataset.slot).toBe("button");
    expect(button.className).toBe(buttonVariants({ variant: ButtonVariant.GHOST, size: "icon" }));
    expect(screen.getByTestId("glyph")).toBeTruthy();
  });

  it.each([
    [ButtonSize.XS, "icon-xs"],
    [ButtonSize.SM, "icon-sm"],
    [ButtonSize.MD, "icon"],
    [ButtonSize.LG, "icon-lg"],
  ] as const)("size %s renders the Storybook %s button", (size, kitSize) => {
    render(<IconButton icon={glyph} label="Edit" size={size} />);
    expect(screen.getByRole("button", { name: "Edit" }).className).toBe(
      buttonVariants({ variant: ButtonVariant.GHOST, size: kitSize }),
    );
  });

  it("loading swaps the icon for the spinner, disables the button and keeps the label", () => {
    render(<IconButton icon={glyph} label="Refresh" loading />);
    const button = screen.getByRole("button", { name: "Refresh" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByTestId("glyph")).toBeNull();
    expect(button.querySelector('[data-slot="spinner"]')).not.toBeNull();
  });

  it("calls onClick when enabled and not when disabled", () => {
    const onClick = vi.fn();
    const { rerender } = render(<IconButton icon={glyph} label="Delete" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<IconButton icon={glyph} label="Delete" onClick={onClick} disabled />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("with a tooltip it is still one button, named by its label, holding the icon", () => {
    render(<IconButton icon={glyph} label="Settings" variant={ButtonVariant.OUTLINE} tooltip />);
    const button = screen.getByRole("button", { name: "Settings" });
    expect(button.dataset.variant).toBe(ButtonVariant.OUTLINE);
    expect(button.querySelector('[data-testid="glyph"]')).not.toBeNull();
  });

  it("passes className and standard button attributes through", () => {
    render(<IconButton icon={glyph} label="Send" type="submit" className="ms-2" />);
    const button = screen.getByRole("button", { name: "Send" });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.className.split(" ")).toContain("ms-2");
  });
});
