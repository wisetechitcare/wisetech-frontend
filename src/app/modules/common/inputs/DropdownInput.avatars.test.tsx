// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Form, Formik } from "formik";

// The imports pull in the Metronic layout, which reads localStorage at module load; Node's own
// experimental localStorage global hides jsdom's, so give the load a working one.
vi.hoisted(() => {
  const mem = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  };
});

import DropDownInput from "./DropdownInput";

// jsdom lacks the Web Animations API and SVGGeometryElement that the kit's popup/menu use.
if (!(globalThis as any).SVGGeometryElement)
  (globalThis as any).SVGGeometryElement = class {};
if (!Element.prototype.animate) {
  Element.prototype.animate = (() => ({
    finished: Promise.resolve(),
    cancel() {},
    finish() {},
    addEventListener() {},
    removeEventListener() {},
  })) as any;
}

const open = async (options: any[], props: any = {}, initial = "") => {
  render(
    <Formik initialValues={{ f: initial }} onSubmit={() => {}}>
      <Form>
        <DropDownInput
          formikField="f"
          inputLabel="Person"
          options={options}
          isRequired={false}
          {...props}
        />
      </Form>
    </Formik>,
  );
  await userEvent.click(screen.getByRole("combobox"));
};

// The initials tile is the avatar fallback; a plain row or colour dot never renders it.
const initialsIn = (row: HTMLElement, initials: string) =>
  row.textContent?.includes(initials);

describe("DropDownInput avatar rows", () => {
  afterEach(cleanup);

  it("renders an avatar (initials) for options that carry `avatar: null` — no showAvatar needed", async () => {
    await open([{ value: "1", label: "Hannan Gojaria", avatar: null }]);
    const row = await screen.findByRole("option", { name: /Hannan Gojaria/ });
    expect(initialsIn(row, "HG")).toBe(true);
  });

  it("stays a plain row when options have no `avatar` key", async () => {
    await open([{ value: "1", label: "Hannan Gojaria" }]);
    const row = await screen.findByRole("option", { name: /Hannan Gojaria/ });
    expect(initialsIn(row, "HG")).toBe(false);
  });

  it("showAvatar forces avatar rows on options without the key", async () => {
    await open([{ value: "1", label: "Hannan Gojaria" }], { showAvatar: true });
    const row = await screen.findByRole("option", { name: /Hannan Gojaria/ });
    expect(initialsIn(row, "HG")).toBe(true);
  });

  it("avatar wins over the colour dot when both are asked for", async () => {
    await open([{ value: "1", label: "Hannan Gojaria", avatar: null }], {
      showColor: true,
    });
    const row = await screen.findByRole("option", { name: /Hannan Gojaria/ });
    expect(initialsIn(row, "HG")).toBe(true);
  });
});
