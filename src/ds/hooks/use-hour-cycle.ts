import { createContext, useContext } from "react"

import { DEFAULT_HOUR_CYCLE, type HourCycle } from "@/ds/lib/iso-time"

export const HourCycleContext = createContext<HourCycle>(DEFAULT_HOUR_CYCLE)

/** The 12/24-hour setting given to KitProvider; time fields display with it unless told otherwise. */
export function useHourCycle(): HourCycle {
  return useContext(HourCycleContext)
}
