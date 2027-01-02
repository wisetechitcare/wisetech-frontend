// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";

import { CompanyLogoField } from "./CompanyLogoField";

afterEach(cleanup);

const SAVED = "https://files.test/logo.png";

function Host({ saved }: { saved: string | null }) {
  const [logo, setLogo] = useState<string | null>(saved);
  return <CompanyLogoField id="logo" logo={logo} savedLogo={saved} onChange={setLogo} />;
}
const button = (name: string) => screen.queryByRole("button", { name });

it("previews the logo, removes it, and Cancel brings the saved one back", async () => {
  render(<Host saved={SAVED} />);
  expect(button("Cancel")).toBeNull();

  await userEvent.click(button("Preview")!);
  expect((await screen.findByAltText("Company logo, full size")).getAttribute("src")).toBe(SAVED);
  await userEvent.click(screen.getByRole("button", { name: "Close" }));

  await userEvent.click(await screen.findByRole("button", { name: "Remove" }));
  expect(screen.queryByAltText("Company logo")).toBeNull();
  expect(screen.getByText("The logo is removed when you save.")).toBeTruthy();

  await userEvent.click(button("Cancel")!);
  expect(screen.getByAltText("Company logo").getAttribute("src")).toBe(SAVED);
});

it("offers only Upload while there is no logo", () => {
  render(<Host saved={null} />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(button("Upload Logo")).toBeTruthy();
});
