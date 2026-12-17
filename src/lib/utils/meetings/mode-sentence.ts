interface ModeCounts {
  onlineCount: number;
  inPersonCount: number;
  /** Absent from an older server. */
  hybridCount?: number;
}

/** "Of these, 8 online, 3 in person and 1 as a hybrid." Only the modes that happened are named. */
export const modeSentence = ({ onlineCount, inPersonCount, hybridCount = 0 }: ModeCounts): string => {
  const modes = [
    { count: onlineCount, text: "online" },
    { count: inPersonCount, text: "in person" },
    { count: hybridCount, text: "as a hybrid" },
  ].filter(({ count }) => count > 0);
  if (!modes.length) return "";
  if (modes.length === 1) return `All of these were held ${modes[0].text}.`;
  const parts = modes.map(({ count, text }) => `${count} ${text}`);
  return `Of these, ${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}.`;
};
