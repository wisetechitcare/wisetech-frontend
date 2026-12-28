import { Building2, Check } from "lucide-react";
import { ALL_ORGS } from "@/hooks/useOrgScope";
import { Button } from "@/ds/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/ds/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ds/ui/select";
import { cn } from "@/ds/lib/utils";

/**
 * The module-wide organization filter for `ModuleTabBar` `headerAction`.
 *
 * One control in the module's tab bar instead of a filter on every tab: the same org stays
 * selected as you move between tabs. Feed it `useOrgScope()`; the module passes the chosen id
 * down to its tabs.
 *
 * NO LABEL, deliberately — "All organizations" beside a building icon says what it is.
 *
 * Phones get one 36px icon button with a menu: a 200px select cannot share a ~360px bar
 * with the tabs. A white dot says a specific organization is selected.
 */
interface Props {
  scopeId: string;
  setScopeId: (id: string) => void;
  selectOptions: { value: string; label: string }[];
  /** A single-org family has nothing to filter; renders nothing. */
  hasChoice: boolean;
}

const onPrimaryTrigger =
  "border-primary-foreground/20 bg-primary-foreground/14 text-primary-foreground shadow-none hover:bg-primary-foreground/18 hover:text-primary-foreground focus-visible:border-primary-foreground/40 focus-visible:ring-primary-foreground/50 data-placeholder:text-primary-foreground/80 [&_svg]:text-primary-foreground/85";

export function ModuleOrgFilter({
  scopeId,
  setScopeId,
  selectOptions,
  hasChoice,
}: Props) {
  if (!hasChoice) return null;

  const scopedToOne = scopeId !== ALL_ORGS;
  const currentLabel =
    selectOptions.find((option) => option.value === scopeId)?.label ??
    "Organization";

  return (
    <>
      {/* Desktop / tablet: content-sized select on the primary bar. */}
      <div className="hidden sm:block">
        <Select
          items={selectOptions}
          value={scopeId}
          onValueChange={(next) => setScopeId(String(next))}
        >
          <SelectTrigger
            size="sm"
            aria-label="Organization"
            className={cn("min-w-50", onPrimaryTrigger)}
          >
            <Building2 aria-hidden className="size-4 shrink-0 opacity-90" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" className="min-w-55">
            {selectOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Phone: icon + menu. */}
      <div className="sm:hidden">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Organization: ${currentLabel}. Change organization`}
                title="Organization"
                className={cn(
                  "relative size-9 rounded-[10px] text-primary-foreground hover:bg-primary-foreground/14 hover:text-primary-foreground",
                  scopedToOne ? "bg-primary-foreground/18" : "bg-transparent",
                )}
              />
            }
          >
            <Building2 aria-hidden className="size-5" />
            {scopedToOne && (
              <span
                aria-hidden
                className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-background"
              />
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-55">
            {selectOptions.map((option) => {
              const selected = option.value === scopeId;
              return (
                <DropdownMenuItem
                  key={option.value}
                  onClick={() => setScopeId(option.value)}
                  className={cn(selected && "font-bold text-primary")}
                >
                  <span className="min-w-0 flex-1">{option.label}</span>
                  {selected && (
                    <Check aria-hidden className="size-4 shrink-0" />
                  )}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  );
}

export default ModuleOrgFilter;
