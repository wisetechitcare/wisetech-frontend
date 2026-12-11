import { describe, expect, it } from "vitest";

import { resolveFieldHint } from "./field-control";

const HINT = "Use your company address.";

describe("resolveFieldHint", () => {
  it("shows the error message instead of the hint", () => {
    expect(resolveFieldHint(HINT, { type: "required", message: "Required" })).toBe("Required");
  });

  it("keeps the hint when the error has no message", () => {
    expect(resolveFieldHint(HINT, true)).toBe(HINT);
  });

  it("shows the hint when there is no error", () => {
    expect(resolveFieldHint(HINT)).toBe(HINT);
  });
});
