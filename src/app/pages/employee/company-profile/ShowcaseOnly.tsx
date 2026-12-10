import { type ReactNode } from "react"
import { Navigate } from "react-router-dom"

import { ownsShowcase } from "@app/modules/company-profile/showcase-owner"
import { useHomeRootOrg } from "@hooks/useRootOrgNames"

interface ShowcaseOnlyProps {
  children: ReactNode
}

/** Renders the showcase only for the company it belongs to; anyone else goes to the dashboard. */
export function ShowcaseOnly({ children }: ShowcaseOnlyProps) {
  const { id } = useHomeRootOrg()
  if (!id) return null
  return ownsShowcase(id) ? <>{children}</> : <Navigate to="/dashboard" replace />
}
