import { Autocomplete, InputAdornment, Stack, TextField } from "@mui/material";
import { GIFT_UNIT_GROUPS, type StandardUnit, unitByCode, UNITS } from "@/lib/constants/units";

export type GiftSizeValue = { unit: string; size: string };

/** A unit a run can show: a standard one, or the company's own one an older run was saved with. */
export type GiftUnit = Pick<StandardUnit, "code" | "name" | "symbol" | "isCountable"> & { group: string };

type Props = {
  value: GiftSizeValue;
  onChange: (next: GiftSizeValue) => void;
  /** A run's current unit, listed even when it isn't a standard one, so editing never forces a change. */
  keep?: GiftUnit | null;
};

const GIFT_UNITS: GiftUnit[] = UNITS.filter((u) => GIFT_UNIT_GROUPS.includes(u.group));

const unitLabel = (u: GiftUnit) => (u.symbol === u.name.toLowerCase() ? u.name : `${u.name} (${u.symbol})`);

/**
 * Searchable "Unit" + "Quantity" per person, always both.
 * Countable (Unit, Box): whole gifts each ("2 box"). Measurable (kg, L): amount each ("0.25 kg").
 */
export default function GiftSizeFields({ value, onChange, keep }: Props) {
  const options = keep && !GIFT_UNITS.some((u) => u.code === keep.code) ? [keep, ...GIFT_UNITS] : GIFT_UNITS;
  const selected = options.find((u) => u.code === value.unit) ?? null;
  const countable = (selected ?? unitByCode(value.unit))?.isCountable !== false;

  // A decimal ("0.25") isn't a valid count of boxes: reset it when switching to a countable unit.
  const pickUnit = (next: GiftUnit) =>
    onChange({ unit: next.code, size: next.isCountable && !/^\d+$/.test(value.size) ? "1" : value.size });

  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <Autocomplete
        options={options}
        value={selected}
        onChange={(_, next) => next && pickUnit(next)}
        groupBy={(u) => u.group}
        getOptionLabel={unitLabel}
        isOptionEqualToValue={(a, b) => a.code === b.code}
        disableClearable={selected !== null}
        fullWidth
        renderInput={(params) => <TextField {...params} label="Unit" />}
      />
      <TextField
        label="Quantity"
        value={value.size}
        onChange={(e) => onChange({ ...value, size: e.target.value })}
        placeholder={countable ? "e.g. 2" : "e.g. 0.25"}
        required
        fullWidth
        inputProps={{ inputMode: countable ? "numeric" : "decimal" }}
        InputProps={{
          endAdornment: selected ? <InputAdornment position="end">{selected.symbol}</InputAdornment> : undefined,
        }}
      />
    </Stack>
  );
}
