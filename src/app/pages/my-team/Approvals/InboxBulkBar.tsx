import { useState } from "react";
import { CircleHelp } from "lucide-react";

import Button from "@/components/common/button/Button";
import {
  ButtonSize,
  ButtonVariant,
} from "@/components/common/button/button-variants";
import { ConfirmDialog } from "@/components/common/modal/ConfirmDialog";

import type { InboxRow } from "./inbox-rows";
import { RejectModal } from "./RejectModal";

interface InboxBulkBarProps {
  selected: InboxRow[];
  isBusy: boolean;
  onApprove: (rows: InboxRow[]) => Promise<unknown>;
  /** Resolves false when nothing was rejected, which keeps the reason dialog open. */
  onReject: (rows: InboxRow[], reason: string) => Promise<boolean>;
  onMarkRead: (rows: InboxRow[]) => Promise<unknown>;
  onClear: () => void;
}

const requests = (count: number): string =>
  `${count} request${count === 1 ? "" : "s"}`;

/** Acts on the ticked items. Each button counts only the items it applies to. */
export function InboxBulkBar({
  selected,
  isBusy,
  onApprove,
  onReject,
  onMarkRead,
  onClear,
}: InboxBulkBarProps) {
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [isRejecting, setIsRejecting] = useState<boolean>(false);
  const decidable = selected.filter((r) => r.canBulkDecide);
  const readable = selected.filter((r) => r.canMarkRead);
  const people = new Set(
    decidable.map((r) => r.step?.instance.employee?.id).filter(Boolean),
  ).size;

  if (!selected.length) return null;
  return (
    <div
      role="region"
      aria-label="Selected items"
      className="flex flex-wrap items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-accent-foreground"
    >
      <span className="text-sm font-medium" aria-live="polite">
        {selected.length} selected
      </span>
      {decidable.length > 0 && (
        <>
          <Button
            variant={ButtonVariant.TINTED}
            size={ButtonSize.SM}
            className="[--tint:var(--cta-success)]"
            disabled={isBusy}
            onClick={() => setIsApproving(true)}
          >
            Approve Selected ({decidable.length})
          </Button>
          <Button
            variant={ButtonVariant.TINTED}
            size={ButtonSize.SM}
            className="[--tint:var(--cta-danger)]"
            disabled={isBusy}
            onClick={() => setIsRejecting(true)}
          >
            Reject Selected ({decidable.length})
          </Button>
        </>
      )}
      {readable.length > 0 && (
        <Button
          variant={ButtonVariant.OUTLINE}
          size={ButtonSize.SM}
          disabled={isBusy}
          onClick={() => {
            void onMarkRead(readable);
          }}
        >
          Mark as Read ({readable.length})
        </Button>
      )}
      <Button
        variant={ButtonVariant.GHOST}
        size={ButtonSize.SM}
        className="ms-auto"
        disabled={isBusy}
        onClick={onClear}
      >
        Clear Selection
      </Button>

      <ConfirmDialog
        open={isApproving}
        onClose={() => setIsApproving(false)}
        icon={<CircleHelp />}
        title={`Approve ${requests(decidable.length)}?`}
        message={`From ${people} ${people === 1 ? "person" : "people"}. Each one is approved at your level, the same as approving it on its own.`}
        confirmLabel={`Approve ${requests(decidable.length)}`}
        loading={isBusy}
        onConfirm={async () => {
          await onApprove(decidable);
          setIsApproving(false);
        }}
      />
      <RejectModal
        step={null}
        bulkCount={isRejecting ? decidable.length : 0}
        submitting={isBusy}
        onClose={() => {
          if (!isBusy) setIsRejecting(false);
        }}
        onConfirm={async (reason) => {
          if (await onReject(decidable, reason)) setIsRejecting(false);
        }}
      />
    </div>
  );
}
