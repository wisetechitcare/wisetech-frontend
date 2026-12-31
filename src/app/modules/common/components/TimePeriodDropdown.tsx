import React from "react";
import { Select, MenuItem, SelectProps } from "@mui/material";

import { PERIOD_LABELS, PeriodMode } from "@/constants/common";

interface TimePeriodDropdownProps extends Omit<
  SelectProps,
  "value" | "onChange"
> {
  value: string;
  onChange: (mode: PeriodMode) => void;
}

const TimePeriodDropdown: React.FC<TimePeriodDropdownProps> = ({
  value,
  onChange,
  ...props
}) => {
  return (
    <Select
      value={value}
      onChange={(event) => onChange(event.target.value as PeriodMode)}
      displayEmpty
      variant="outlined"
      size="small"
      sx={{
        borderRadius: "20px",
        "& .MuiOutlinedInput-root": {
          borderRadius: "20px",
        },
        "& .MuiOutlinedInput-notchedOutline": {
          borderRadius: "20px",
          borderColor: "#D2B48C",
          borderWidth: "3px",
        },
        "& .Mui-selected": {
          borderColor: "#1E3A8A !important",
          color: "#1E3A8A !important",
        },
        "& .MuiToggleButton-root:hover": {
          borderColor: "#1E3A8A !important",
          color: "#1E3A8A !important",
        },
        ...props.sx,
      }}
      {...props}
    >
      {/* Only My Attendance uses this, and it has no All Time view. */}
      {Object.values(PeriodMode)
        .filter((mode) => mode !== PeriodMode.ALL_YEAR)
        .map((mode) => (
          <MenuItem key={mode} value={mode}>
            {PERIOD_LABELS[mode]}
          </MenuItem>
        ))}
    </Select>
  );
};

export default TimePeriodDropdown;
