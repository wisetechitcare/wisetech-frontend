import type { ReactNode } from 'react'
import { AuthLayout } from '@/ds/patterns/auth-layout'
import { ThemeToggle } from '@/ds/patterns/theme-toggle'
import { useColorMode } from '@app/theme/ColorMode'
import { SIGN_IN_ILLUSTRATION } from '@app/modules/auth/signInIllustration'
import {
  PLATFORM_CONSOLE_BRAND,
  PLATFORM_CONSOLE_HEADLINE,
  PLATFORM_CONSOLE_TAGLINE,
} from './platformCopy'

/** Same Auth Layout recipe as tenant sign-in; brand copy is KAIZNOVA platform. */
export function PlatformAuthScreen({
  title,
  description,
  children,
  footer,
}: {
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const { mode, toggle } = useColorMode()
  return (
    <AuthLayout
      brandName={PLATFORM_CONSOLE_BRAND}
      logoSrc={mode === 'dark'
        ? '/media/brand/kaiznova-logo-stacked-dark.png'
        : '/media/brand/kaiznova-logo-stacked-light.png'}
      headline={PLATFORM_CONSOLE_HEADLINE}
      tagline={PLATFORM_CONSOLE_TAGLINE}
      title={title}
      description={description}
      footer={footer}
      actions={<ThemeToggle mode={mode} onToggle={toggle} />}
      illustration={SIGN_IN_ILLUSTRATION}
    >
      {children}
    </AuthLayout>
  )
}
