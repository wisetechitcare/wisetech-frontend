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
import { MEETING_STATUS_META } from "@/lib/constants/meetings/meeting-colors";
import { MeetingStatus } from "@/lib/utils/meetings/meeting-row";

interface MeetingStatusFilterProps {
  /** Every listed meeting's statuses, for the options and their counts. */
  statuses: MeetingStatus[];
  /** Picked status labels, as the Status column filters on them. */
  value: string[];
  onValueChange: (next: string[]) => void;
}

/** Pick any number of statuses; a meeting with any of them is listed. */
export function MeetingStatusFilter({ statuses, value, onValueChange }: MeetingStatusFilterProps) {
  const options = Object.values(MeetingStatus)
    .map((status) => ({ label: MEETING_STATUS_META[status].label, count: statuses.filter((s) => s === status).length }))
    .filter(({ label, count }) => count > 0 || value.includes(label));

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
