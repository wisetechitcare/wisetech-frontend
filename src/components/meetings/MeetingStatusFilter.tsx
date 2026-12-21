import { ChevronDown, ListFilter } from "lucide-react";

import Button from "@/components/common/button/Button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ds/ui/dropdown-menu";

import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { MEETING_STATUS_META, MeetingStatus } from "@/lib/utils/meetings/meeting-row";

interface MeetingStatusFilterProps {
  /** Every meeting's statuses: which options to offer. */
  available: MeetingStatus[];
  /** The statuses of the rows the table is showing (after search and filters): the counts. */
  statuses: MeetingStatus[];
  /** Picked status labels, as the Status column filters on them. */
  value: string[];
  onValueChange: (next: string[]) => void;
}

/** Pick any number of statuses; a meeting with any of them is listed. */
export function MeetingStatusFilter({ available, statuses, value, onValueChange }: MeetingStatusFilterProps) {
  const options = Object.values(MeetingStatus)
    .filter((status) => available.includes(status) || value.includes(MEETING_STATUS_META[status].label))
    .map((status) => ({ label: MEETING_STATUS_META[status].label, count: statuses.filter((s) => s === status).length }));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant={ButtonVariant.OUTLINE}
            size={ButtonSize.MD}
            startIcon={<ListFilter aria-hidden />}
            endIcon={<ChevronDown aria-hidden />}
          >
            {value.length ? `Status (${value.length})` : "Status"}
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="w-auto min-w-56">
        {options.map(({ label, count }) => (
          <DropdownMenuCheckboxItem
            key={label}
            checked={value.includes(label)}
            closeOnClick={false}
            onCheckedChange={(checked) => onValueChange(checked ? [...value, label] : value.filter((v) => v !== label))}
          >
            <span className="flex-1">{label}</span>
            <span className="tabular text-muted-foreground">{count}</span>
          </DropdownMenuCheckboxItem>
        ))}
        {value.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onValueChange([])}>Clear selection</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
