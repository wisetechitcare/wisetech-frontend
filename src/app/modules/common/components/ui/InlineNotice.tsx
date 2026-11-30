/**
 * InlineNotice / InlineHint — thin adapters over `@/ds` feedback.
 *
 * New screens should import `Alert` / `AlertDescription` from `@/ds/ui/alert` directly.
 * This file keeps the legacy prop API (`trio`, KTIcon `icon`, `role`) so existing call
 * sites migrate without a megapatch; look and tone come from the Storybook Alert kit.
 */
import type { ReactNode } from 'react';
import {
  CalendarOff,
  CheckCircle2,
  CircleAlert,
  Clock,
  Info,
  Lock,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';

import { Alert, AlertDescription } from '@/ds/ui/alert';
import { cn } from '@/ds/lib/utils';

import { TRIO, type Trio } from './tw/tokens';

export interface InlineNoticeProps {
  children: ReactNode;
  /** Defaults to amber — the colour of "stop and read this", not of failure. */
  trio?: Trio;
  /** Legacy KTIcon name; mapped to a Lucide glyph. Omit for a tone-default icon. */
  icon?: string;
  /**
   * `alert` interrupts a screen reader; `status` waits its turn. Use `alert` only for
   * something that blocks the action the reader is attempting.
   */
  role?: 'status' | 'alert';
  className?: string;
}

type NoticeVariant = 'info' | 'success' | 'warning' | 'danger';

function variantForTrio(trio: Trio): NoticeVariant {
  if (trio === TRIO.rose) return 'danger';
  if (trio === TRIO.green) return 'success';
  if (trio === TRIO.amber) return 'warning';
  return 'info';
}

function NoticeIcon({ icon, variant }: { icon?: string; variant: NoticeVariant }) {
  const common = { 'aria-hidden': true as const, className: 'size-4 shrink-0' };
  switch (icon) {
    case 'lock':
    case 'lock-2':
      return <Lock {...common} />;
    case 'shield-tick':
      return <ShieldCheck {...common} />;
    case 'check-circle':
      return <CheckCircle2 {...common} />;
    case 'warning':
      return <TriangleAlert {...common} />;
    case 'calendar-slash':
      return <CalendarOff {...common} />;
    case 'time':
      return <Clock {...common} />;
    case 'information-5':
    case 'information-2':
      return <Info {...common} />;
    default:
      break;
  }
  switch (variant) {
    case 'danger':
      return <CircleAlert {...common} />;
    case 'warning':
      return <TriangleAlert {...common} />;
    case 'success':
      return <CheckCircle2 {...common} />;
    case 'info':
    default:
      return <Info {...common} />;
  }
}

export function InlineNotice({
  children,
  trio = TRIO.amber,
  icon,
  role = 'status',
  className,
}: InlineNoticeProps) {
  const variant = variantForTrio(trio);
  return (
    <Alert variant={variant} role={role} className={cn('text-xs', className)}>
      <NoticeIcon icon={icon} variant={variant} />
      <AlertDescription className="text-xs font-semibold leading-snug text-current">
        {children}
      </AlertDescription>
    </Alert>
  );
}

/** Quiet guidance — no Alert chrome; Lucide info + muted copy. */
export function InlineHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start gap-1.5 text-[11.5px] leading-snug text-muted-foreground', className)}>
      <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
