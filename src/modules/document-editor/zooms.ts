/**
 * The zoom choices for a document page. 0 = Fit: the whole width on any screen; a fixed zoom pans sideways when the page
 * is wider than the screen.
 */
export const ZOOMS = [
  { label: "Fit", value: 0 },
  { label: "50%", value: 0.5 },
  { label: "75%", value: 0.75 },
  { label: "100%", value: 1 },
  { label: "125%", value: 1.25 },
] as const;
