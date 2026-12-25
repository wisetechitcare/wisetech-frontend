import { describe, expect, it } from "vitest";

import { pickPhoneTabMode, scrollEdges } from "./tab-bar-layout";

describe("pickPhoneTabMode", () => {
  it("assumes nav before the bar is measured", () => {
    expect(pickPhoneTabMode(0, 5, 100)).toBe("nav");
  });

  it("row when every name fits on one line", () => {
    expect(pickPhoneTabMode(416, 5, 400)).toBe("row");
    expect(pickPhoneTabMode(415, 5, 400)).toBe("nav");
  });

  it("nav down to 64px per tab", () => {
    expect(pickPhoneTabMode(336, 5, Infinity)).toBe("nav");
    expect(pickPhoneTabMode(335, 5, Infinity)).toBe("icons");
  });

  it("icons down to 36px per tab plus room for one name", () => {
    expect(pickPhoneTabMode(288, 5, Infinity)).toBe("icons");
    expect(pickPhoneTabMode(287, 5, Infinity)).toBe("bare");
  });

  it("row for a single tab, which has no gaps", () => {
    expect(pickPhoneTabMode(120, 1, 120)).toBe("row");
  });
});

describe("scrollEdges", () => {
  it("is at both ends while everything fits", () => {
    expect(scrollEdges(0, 500, 500)).toEqual({ atStart: true, atEnd: true });
  });

  it("tells the start, the middle and the end apart", () => {
    expect(scrollEdges(0, 900, 500)).toEqual({ atStart: true, atEnd: false });
    expect(scrollEdges(200, 900, 500)).toEqual({ atStart: false, atEnd: false });
    expect(scrollEdges(400, 900, 500)).toEqual({ atStart: false, atEnd: true });
  });
});
