import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';

import Button from '@/components/common/button/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/ds/ui/dropdown-menu';

import { ButtonVariant } from '@/components/common/button/button-variants';

interface FilterGroup {
  label: string;
  value: string;
  /** The first one is the default, and does not count as a filter. */
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

interface FilterMenuProps {
  groups: FilterGroup[];
  onClear: () => void;
}

/** The filters of a table behind one button, which names those that are on. */
export default function FilterMenu({ groups, onClear }: FilterMenuProps) {
  const active = groups.flatMap(({ value, options }) => options.slice(1).filter((option) => option.value === value));
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant={active.length ? ButtonVariant.TINTED : ButtonVariant.OUTLINE}
              startIcon={<SlidersHorizontal aria-hidden />}
              endIcon={<ChevronDown aria-hidden />}
            />
          }
        >
          {active.length ? `Filters: ${active.map(({ label }) => label).join(', ')}` : 'Filters'}
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56">
          {groups.map(({ label, value, options, onChange }) => (
            <DropdownMenuGroup key={label}>
              <DropdownMenuLabel>{label}</DropdownMenuLabel>
              <DropdownMenuRadioGroup aria-label={label} value={value} onValueChange={onChange}>
                {options.map((option) => (
                  <DropdownMenuRadioItem key={option.value} value={option.value} closeOnClick>
                    {option.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {active.length > 0 && (
        <Button type="button" variant={ButtonVariant.GHOST} startIcon={<X aria-hidden />} onClick={onClear}>
          Clear Filters
        </Button>
      )}
    </>
  );
}
