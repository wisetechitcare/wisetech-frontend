type PhoneTabMode = "row" | "nav" | "icons" | "bare";

const PHONE_TAB_METRICS = { iconCell: 36, gap: 4, nameRoom: 92, navCell: 64, rowChrome: 46 } as const;

export function pickPhoneTabMode(available: number, count: number, rowNeeded: number): PhoneTabMode {
  const { iconCell, gap, nameRoom, navCell } = PHONE_TAB_METRICS;
  const gaps = Math.max(0, count - 1) * gap;
  if (available === 0) return "nav";
  if (available >= rowNeeded + gaps) return "row";
  if (available >= count * navCell + gaps) return "nav";
  if (available >= count * iconCell + gaps + nameRoom) return "icons";
  return "bare";
}

export function measureRowNeeded(names: string[]): number {
  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = document.createElement("canvas").getContext("2d");
  } catch {
    ctx = null;
  }
  if (!ctx) return Infinity;
  ctx.font = "700 12.5px Inter, sans-serif";
  return names.reduce((sum, name) => sum + Math.ceil(ctx.measureText(name).width) + PHONE_TAB_METRICS.rowChrome, 0);
}

export function scrollEdges(scrollLeft: number, scrollWidth: number, clientWidth: number) {
  return { atStart: scrollLeft <= 1, atEnd: scrollLeft + clientWidth >= scrollWidth - 1 };
}
