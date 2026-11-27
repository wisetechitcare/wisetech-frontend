import React from "react";
import type { VariantProps } from "class-variance-authority";
import { ChevronDown } from "lucide-react";
import { Badge, badgeVariants } from "@/ds/ui/badge";
import { tonePair, type SemanticTone } from "@app/theme/tokens";
import { cn } from "@/ds/lib/utils";
import { useBillingLabels } from "./useBillingLabels";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/** Admin hex (#rgb / #rrggbb) — same check WtColorPicker exports, kept local so this module never reaches MUI. */
const isHexColor = (value: unknown): value is string =>
  typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim());

/**
 * SemanticTone → kit Badge variant. Indigo/cyan are real Badge variants (category hues), not remapped
 * to brand/info the way the thin ToneBadge adapter still does.
 */
const BADGE_VARIANT = {
  brand: "brand",
  success: "success",
  danger: "danger",
  warning: "warning",
  indigo: "indigo",
  cyan: "cyan",
  neutral: "neutral",
} as const satisfies Record<SemanticTone, BadgeVariant>;

/**
 * The fallback tone for every Billing code, so a status never means one colour on one screen and another elsewhere.
 * Billing → Configure overrides any of these; this is what shows while that config is still on the wire.
 *
 * The bands are shared across groups on purpose: indigo while a document is out with the client, amber while money is
 * outstanding, cyan once it is collected and the invoice is due, green when done.
 */
export const BILLING_STATUS_TONES: Record<string, SemanticTone> = {
  // A bill (bills.status): DRAFT → PROFORMA / AWAITING_PAYMENT → PARTIALLY_PAID → PAID → INVOICED, or CANCELLED.
  DRAFT: "neutral",
  PROFORMA: "indigo",
  AWAITING_PAYMENT: "indigo",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  INVOICED: "success",
  CANCELLED: "neutral",
  // A document (generated_documents.status) and its versions (document_versions.status).
  PUBLISHED: "indigo",
  GENERATED: "indigo",
  SENT: "cyan",
  VIEWED: "cyan",
  CLIENT_ACCEPTED: "success",
  CLIENT_REJECTED: "danger",
  // Being replaced by a newer revision is the system working, not a problem.
  SUPERSEDED: "neutral",
  ARCHIVED: "neutral",
  // A bill's payment state (`paymentStatusOf`): PENDING is "nothing in yet", not an error.
  PENDING: "neutral",
  FULLY_PAID: "success",
  // The Billing Tracker's Bill Stage (trackerStatus.ts) — also every document version's chip (its `stageCode`)…
  READY_FOR_PROFORMA: "cyan",
  PROFORMA_DRAFT: "neutral",
  PROFORMA_GENERATED: "success",
  PROFORMA_SENT: "indigo",
  PROFORMA_REJECTED: "danger",
  READY_FOR_INVOICE: "cyan",
  INVOICE_DRAFT: "neutral",
  INVOICE_GENERATED: "cyan",
  INVOICE_SENT: "indigo",
  INVOICE_REJECTED: "danger",
  COMPLETED: "success",
  ON_HOLD: "warning",
  // …and the band it sits in. Mirrors the server's defaults (`services/billing/statusLabels.ts`).
  PAYMENT: "warning",
  INVOICE: "cyan",
  CLOSED: "success",
};

/**
 * A Billing code's colour: Billing → Configure's tone name or hex, else the fallback above, so a chip is never
 * colourless while the config loads.
 */
const useBillingColour = () => {
  const labels = useBillingLabels();
  return (code: string): string => labels.tone(code) ?? BILLING_STATUS_TONES[code] ?? "neutral";
};

/** A Billing code as a soft chip. Every screen renders its statuses through here, so Configure changes all of them. */
export const BillingStatusBadge: React.FC<{ status?: string | null; dense?: boolean }> = ({
  status, dense = true,
}) => {
  const labels = useBillingLabels();
  const colourOf = useBillingColour();
  if (!status) return null;
  const colour = colourOf(status);
  const className = cn(dense && "h-5 text-[0.7rem]");
  if (isHexColor(colour)) {
    return (
      <Badge
        variant="custom"
        dot
        className={className}
        style={{ "--tone": colour } as React.CSSProperties}
      >
        {labels.label(status)}
      </Badge>
    );
  }
  const variant = BADGE_VARIANT[colour as SemanticTone] ?? "neutral";
  return (
    <Badge variant={variant} dot className={className}>
      {labels.label(status)}
    </Badge>
  );
};

/**
 * A Billing code as the tint of the table cell it sits in, instead of a chip — the Leads table's convention
 * (`${statusColour}20`), applied per cell. The root is `relative` so the absolute tint fills this cell content.
 * Colour alone carries no meaning to a screen reader, so the label is still there, visually hidden, and on hover.
 */
export const BillingStatusTint: React.FC<{ status: string; children: React.ReactNode }> = ({ status, children }) => {
  const labels = useBillingLabels();
  const colour = useBillingColour()(status);
  const solid = isHexColor(colour) ? colour : tonePair(colour as SemanticTone).fg;
  const label = labels.label(status);
  return (
    // `relative` anchors the absolute tint — DataTable cells are not themselves positioned.
    <div className="relative -m-3 min-h-[2.5rem] p-3">
      {/* The tint is a RUNTIME colour (Configure's tone or an admin's hex), so it travels as a CSS
          variable and Tailwind does the mixing — the same mechanism the kit's Badge `custom` uses.
          A static Tailwind class cannot express a value that only exists at render time. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[color-mix(in_srgb,var(--tint)_28%,transparent)]"
        style={{ "--tint": solid } as React.CSSProperties}
      />
      <div title={label} className="relative">
        {children}
        {/* `sr-only` IS the visually-hidden recipe this file used to spell out by hand. */}
        <span className="sr-only">{label}</span>
      </div>
    </div>
  );
};

/**
 * A Billing code as a kit Badge for tracker columns that used to render SolidChip.
 * Same wording / colour as BillingStatusBadge; optional chevron when the cell opens a menu.
 */
export const BillingSolidChip: React.FC<{ code: string; dropdown?: boolean }> = ({ code, dropdown }) => {
  const labels = useBillingLabels();
  const colour = useBillingColour()(code);
  const className = cn("h-5 text-[0.7rem]", dropdown && "pr-1");
  const label = labels.label(code);
  const chip = isHexColor(colour) ? (
    <Badge variant="custom" dot className={className} style={{ "--tone": colour } as React.CSSProperties}>
      {label}
      {dropdown ? <ChevronDown aria-hidden data-icon="inline-end" /> : null}
    </Badge>
  ) : (
    <Badge variant={BADGE_VARIANT[colour as SemanticTone] ?? "neutral"} dot className={className}>
      {label}
      {dropdown ? <ChevronDown aria-hidden data-icon="inline-end" /> : null}
    </Badge>
  );
  return chip;
};
