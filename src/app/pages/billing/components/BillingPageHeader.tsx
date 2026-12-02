/**
 * Billing’s title block — IconBox + PageHeader so Billing pages and App Settings
 * cannot drift on spacing / type scale, and the module never reaches EntityPageHeader (MUI).
 */
import type { ReactNode } from "react";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { IconBox } from "@/ds/patterns/icon-box";
import { PageHeader } from "@/ds/patterns/page-header";
import type { Tone } from "@/ds/lib/tone";

const BillingPageHeader = ({
  title,
  description,
  icon,
  tone = "blue",
  action,
}: {
  title: string;
  description?: string;
  icon: string;
  tone?: Tone;
  action?: ReactNode;
}) => (
  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
    <IconBox icon={<DynamicIcon name={icon} className="size-5" />} tone={tone} size="lg" />
    <PageHeader
      title={title}
      description={description}
      actions={action}
      className="mb-0 min-w-0 flex-1 gap-3 sm:items-center"
    />
  </div>
);

export default BillingPageHeader;
