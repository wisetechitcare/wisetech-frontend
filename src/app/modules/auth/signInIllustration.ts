/**
 * The sign-in illustration: a 27 KB still paints first; the 3.6 MB GIF loads in the
 * background on desktop only and loops while the page is open (user decision 2026-11-16).
 * Its 800px frame carries transparent margins — the crop shows only the drawing.
 * Tenant sign-in and the platform console share this frame.
 */
export const SIGN_IN_ILLUSTRATION = {
  still: `${import.meta.env.BASE_URL}media/login/wtgif-still.webp`,
  animated: `${import.meta.env.BASE_URL}media/login/WTgif.gif`,
  loopMs: 4470,
  crop: { width: 800, height: 800, x: 71, y: 186, w: 658, h: 517 },
}
