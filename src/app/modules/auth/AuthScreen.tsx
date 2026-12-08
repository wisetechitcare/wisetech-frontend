import type { ReactNode } from 'react'
import { AuthLayout } from '@/ds/patterns/auth-layout'
import type { TitleTone } from '@/ds/patterns/auth-layout'
import { ThemeToggle } from '@/ds/patterns/theme-toggle'
import { useColorMode } from '@app/theme/ColorMode'
import { SIGN_IN_ILLUSTRATION } from './signInIllustration'
import { PLATFORM_BRAND, SIGN_IN_HEADLINE, SIGN_IN_TAGLINE } from './signInCopy'

/** The KAIZNOVA stacked lockup — the only place on this page the brand name is shown to sighted users. */
const PLATFORM_LOGO = '/media/brand/kaiznova-logo-stacked-light.png'

/**
 * Every sign-in page (Sign In, Forgot / Reset Password, Account Inactive) in one frame: the kit's Auth Layout with
 * the platform brand, the product headline and the light/dark switch. Pages pass only their title and form.
 */
export function AuthScreen({
  title,
  titleTone,
  description,
  children,
  footer,
}: {
  title: ReactNode
  /** The title's colour (default: the brand blue). */
  titleTone?: TitleTone
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
}) {
  const { mode, toggle } = useColorMode()
  return (
    <AuthLayout
      brandName={PLATFORM_BRAND}
      logoSrc={PLATFORM_LOGO}
      headline={SIGN_IN_HEADLINE}
      tagline={SIGN_IN_TAGLINE}
      title={title}
      titleTone={titleTone}
      description={description}
      footer={footer}
      actions={<ThemeToggle mode={mode} onToggle={toggle} />}
      illustration={SIGN_IN_ILLUSTRATION}
    >
      {children}
    </AuthLayout>
  )
}
