import { CalendarPlus } from "lucide-react";

import Button, { type ButtonProps } from "@/components/common/button/Button";

type ScheduleMeetingButtonProps = Omit<ButtonProps, "children" | "startIcon">;

export function ScheduleMeetingButton(props: ScheduleMeetingButtonProps) {
  return (
    <Button startIcon={<CalendarPlus aria-hidden />} {...props}>
      Schedule Meeting
    </Button>
  );
}
