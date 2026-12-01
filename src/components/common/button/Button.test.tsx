// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Plus } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Button from "./Button";

import { ButtonSize, ButtonVariant, buttonVariants } from "./button-variants";
import { cn } from "@/lib/utils";

afterEach(cleanup);

const expectedClasses = (variant: ButtonVariant, size: ButtonSize) => cn(buttonVariants({ variant, size }), "relative");

describe("Button", () => {
  it("renders a primary, medium, type=button button by default", () => {
    render(<Button>Save</Button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.getAttribute("type")).toBe("button");
    expect(button.dataset.slot).toBe("button");
    expect(button.className).toBe(expectedClasses(ButtonVariant.PRIMARY, ButtonSize.MD));
  });

  it.each(Object.values(ButtonVariant))("the %s variant renders the Storybook button's classes", (variant) => {
    render(<Button variant={variant}>Go</Button>);
    const button = screen.getByRole("button", { name: "Go" });
    expect(button.className).toBe(expectedClasses(variant, ButtonSize.MD));
    expect(button.dataset.variant).toBe(variant);
  });

  it.each(Object.values(ButtonSize))("the %s size renders the Storybook button's classes", (size) => {
    render(<Button size={size}>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" }).className).toBe(expectedClasses(ButtonVariant.PRIMARY, size));
  });

  it("title-cases a plain label, like the Storybook button", () => {
    render(<Button>add employee</Button>);
    expect(screen.getByRole("button", { name: "Add Employee" })).toBeTruthy();
  });

  it("puts the start and end icons in their icon slots", () => {
    render(
      <Button startIcon={<svg data-testid="start" />} endIcon={<svg data-testid="end" />}>
        Export
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Export" });
    expect(button.querySelector('[data-icon="inline-start"] [data-testid="start"]')).not.toBeNull();
    expect(button.querySelector('[data-icon="inline-end"] [data-testid="end"]')).not.toBeNull();
  });

  it("loading with a start icon swaps the icon for the spinner and keeps the label visible", () => {
    render(
      <Button startIcon={<Plus data-testid="start" />} loading>
        Saving
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Saving" });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByTestId("start")).toBeNull();
    expect(button.querySelector('[data-icon="inline-start"] [data-slot="spinner"]')).not.toBeNull();
    expect(screen.getByText("Saving").className).not.toContain("opacity-0");
  });

  it("loading without a start icon centres the spinner and keeps the label's space", () => {
    render(<Button loading>Saving</Button>);
    const button = screen.getByRole("button", { name: "Saving" });
    expect(screen.getByText("Saving").className).toContain("opacity-0");
    expect((button.querySelector('[data-slot="spinner"]') as HTMLElement).className).toContain("absolute");
  });

  it("calls onClick when enabled and not when disabled", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("passes className and standard button attributes through", () => {
    render(
      <Button type="submit" name="save" className="w-full">
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Save" });
    expect(button.getAttribute("type")).toBe("submit");
    expect(button.getAttribute("name")).toBe("save");
    expect(button.className.split(" ")).toContain("w-full");
  });
});
