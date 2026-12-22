import * as React from 'react'
import type { LucideProps } from 'lucide-react'
import type { IconName } from 'lucide-react/dynamic'
import { cn } from 'cn'

import { iconFor } from '@/ds/lib/icons/registry'
import { isImageUrl, parseLucideIcon, SavedIconPrefix } from '@/ds/lib/icons/saved-icon'
import { DEFAULT_ICON_PX, hasSizeClass } from '@/ds/lib/icons/size'

/** Any component that draws an icon: a Lucide icon, a brand mark, or a custom SVG component. */
export type IconComponent = React.ComponentType<{
  className?: string
  style?: React.CSSProperties
  'aria-hidden'?: boolean | 'true' | 'false'
  'aria-label'?: string
}>

/** What a shared component's `icon` prop accepts: a component, or a stored/legacy registry name. */
export type IconSource = IconComponent | string

export interface DynamicIconProps extends LucideProps {
  /** A registry name, or a saved icon: `kt:<name>`, `lucide:<name>` or an image URL. */
  name: string
  /** Drawn instead when the name is unknown or the image fails to load. Nothing by default. */
  fallback?: React.ReactNode
}

/**
 * Without a `size-*` class it gets the app default (18px). The literal below must stay a
 * complete class string: Tailwind's scanner cannot see `size-[${DEFAULT_ICON_PX}px]`.
 * The assertion keeps it in step with DEFAULT_ICON_PX.
 */
const DEFAULT_SIZE_CLASS = 'size-[18px]'
if (import.meta.env.DEV && DEFAULT_SIZE_CLASS !== `size-[${DEFAULT_ICON_PX}px]`) {
  console.warn('[DynamicIcon] DEFAULT_SIZE_CLASS is out of step with DEFAULT_ICON_PX')
}

/**
 * Lucide's own loader, fetched the first time a `lucide:` icon draws: its name map is ~116KB, so
 * only screens that show a picked Lucide icon pay for it. Each icon then loads as its own small file.
 */
const LucideIcon = React.lazy(() =>
  import('lucide-react/dynamic').then(({ DynamicIcon: LucideDynamicIcon, iconNames }) => {
    const known = new Set<string>(iconNames)
    const isIconName = (name: string): name is IconName => known.has(name)

    function KnownLucideIcon({ name, fallback, color, ...props }: DynamicIconProps) {
      if (isIconName(name)) return <LucideDynamicIcon {...props} color={color} name={name} />
      if (import.meta.env.DEV) console.warn(`[DynamicIcon] no Lucide icon named "${name}"`)
      return fallback
    }

    return { default: KnownLucideIcon }
  }),
)

/**
 * The ONLY way to draw an icon whose name is data (DB columns, persisted config).
 * Static icons are imported from `lucide-react` directly.
 *
 * `kt:<name>` and bare names resolve through the registry, `lucide:<name>` loads that Lucide icon,
 * and an `https://` URL draws as an image. An unknown name or a failed image draws `fallback`
 * (nothing by default) and warns in DEV only.
 */
export function DynamicIcon({ name, className, fallback = null, color, ...rest }: DynamicIconProps) {
  const [failedImage, setFailedImage] = React.useState<string | null>(null)
  const sizedClassName = hasSizeClass(className) ? className : cn(DEFAULT_SIZE_CLASS, className)

  if (name.startsWith(SavedIconPrefix.LUCIDE)) {
    const lucideIcon = parseLucideIcon(name)
    return (
      <React.Suspense fallback={null}>
        <LucideIcon
          {...rest}
          name={lucideIcon?.name ?? ''}
          color={lucideIcon?.color ?? color}
          className={sizedClassName}
          fallback={fallback}
        />
      </React.Suspense>
    )
  }

  if (isImageUrl(name)) {
    if (failedImage === name) return fallback
    return <img src={name} alt="" className={cn('object-contain', sizedClassName)} onError={() => setFailedImage(name)} />
  }

  const Glyph = iconFor(name.startsWith(SavedIconPrefix.KT) ? name.slice(SavedIconPrefix.KT.length) : name)
  if (!Glyph) {
    if (import.meta.env.DEV) console.warn(`[DynamicIcon] no icon registered for "${name}"`)
    return fallback
  }
  return <Glyph {...rest} className={sizedClassName} />
}

/**
 * Renders an {@link IconSource}. FOR SHARED COMPONENTS' INTERNALS ONLY — call sites pass a
 * Lucide component or a data name to the shared component, they never render an IconSlot.
 */
export function IconSlot({ icon, className }: { icon: IconSource | null | undefined; className?: string }) {
  if (!icon) return null
  if (typeof icon === 'string') return <DynamicIcon name={icon} className={className} />
  const Icon = icon
  return <Icon className={className} />
}
