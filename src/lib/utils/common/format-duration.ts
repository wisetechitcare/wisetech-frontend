/** `0` renders as an em dash, not "0h": no time logged is not zero time. */
export const formatDuration = (totalSeconds: number): string => {
  if (!totalSeconds || totalSeconds < 0) return "—";
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  if (h && m) return `${h}h ${m}m`;
  if (h) return `${h}h`;
  if (m) return `${m}m`;
  return `${totalSeconds}s`;
};
