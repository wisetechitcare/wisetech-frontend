import React, { useState } from "react";
import { ChevronLeft, ListFilter, Search, UserRound, X, XIcon } from "lucide-react";
import { BrandHeader } from "@/ds/patterns/brand-header";
import { Button } from "@/ds/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/ds/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/ds/ui/dropdown-menu";
import { Input } from "@/ds/ui/input";
import type { StatSortOption } from "./employeeStatGrouping";

/**
 * The attendance stat drill-in: Brand Header, sort, search, and a scrollable body.
 * Patterns/Form Dialog's shell (Dialog + Brand Header). The date under the title
 * uses the title's size and wraps, so "2 November 2026" is never cut to an ellipsis.
 */

export type { StatSortOption };

export interface StatDetailModalProps {
  show: boolean;
  onHide: () => void;
  title: string;
  /** Context under the title, e.g. "2 November 2026". */
  subtitle?: string;
  children: React.ReactNode;
  size?: "sm" | "lg" | "xl";
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  sortOption?: StatSortOption;
  onSortChange?: (value: StatSortOption) => void;
  sortOptions?: StatSortOption[];
  onBack?: () => void;
  backLabel?: string;
}

const SORT_LABELS: Record<StatSortOption, string> = {
  "name-asc": "Name (A-Z)",
  "name-desc": "Name (Z-A)",
  "checkin-asc": "Check-in (Earliest)",
  "checkin-desc": "Check-in (Latest)",
  "count-desc": "Most days first",
  "count-asc": "Fewest days first",
  none: "Sort By",
};

const DEFAULT_SORT_OPTIONS: StatSortOption[] = ["name-asc", "name-desc", "checkin-asc", "checkin-desc"];

const SORT_GROUP: Record<StatSortOption, number> = {
  "count-desc": 0,
  "count-asc": 0,
  "name-asc": 1,
  "name-desc": 1,
  "checkin-asc": 2,
  "checkin-desc": 2,
  none: 3,
};

const SIZE_CLASS = {
  sm: "sm:max-w-md",
  lg: "sm:max-w-3xl",
  xl: "sm:max-w-5xl",
} as const;

const StatDetailModal: React.FC<StatDetailModalProps> = ({
  show,
  onHide,
  title,
  subtitle,
  children,
  size = "lg",
  searchQuery = "",
  onSearchChange,
  searchPlaceholder = "Search by name or code...",
  sortOption = "none",
  onSortChange,
  sortOptions = DEFAULT_SORT_OPTIONS,
  onBack,
  backLabel = "Back to list",
}) => {
  const [sortOpen, setSortOpen] = useState(false);
  const showControls = !onBack && (Boolean(onSortChange) || Boolean(onSearchChange));

  return (
    <Dialog open={show} onOpenChange={(next) => { if (!next) onHide(); }}>
      <DialogContent
        showCloseButton={false}
        className={`flex h-[calc(100dvh-1rem)] max-h-[calc(100dvh-1rem)] w-full max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden p-0 sm:h-auto sm:max-h-[calc(100dvh-2rem)] ${SIZE_CLASS[size]}`}
      >
        <BrandHeader
          titleAs={DialogTitle}
          title={title}
          icon={onBack ? undefined : <UserRound />}
          subtitle={
            subtitle ? (
              <DialogDescription className="m-0 text-balance text-[15.5px] leading-snug font-bold text-white! sm:text-[17px]">
                {subtitle}
              </DialogDescription>
            ) : undefined
          }
          action={
            <div className="flex items-center gap-2">
              {onBack && (
                <Button
                  type="button"
                  variant="tinted"
                  size="sm"
                  onClick={onBack}
                  aria-label={backLabel}
                  className="[--tint:white]! [--tint-ink:white]!"
                >
                  <ChevronLeft aria-hidden />
                  Back
                </Button>
              )}
              <DialogClose
                render={
                  <Button
                    variant="tinted"
                    size="icon"
                    aria-label="Close"
                    className="rounded-full [--tint:white]! [--tint-ink:white]!"
                  />
                }
              >
                <XIcon />
                <span className="sr-only">Close</span>
              </DialogClose>
            </div>
          }
        />

        {showControls && (
          <div className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:px-6">
            {onSortChange && sortOptions.length > 0 && (
              <DropdownMenu open={sortOpen} onOpenChange={setSortOpen}>
                <DropdownMenuTrigger
                  render={<Button variant="outline" size="sm" className="w-full sm:w-auto" />}
                >
                  <ListFilter aria-hidden data-icon="inline-start" />
                  {SORT_LABELS[sortOption]}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {sortOptions.map((option, i) => (
                    <React.Fragment key={option}>
                      {i > 0 && SORT_GROUP[option] !== SORT_GROUP[sortOptions[i - 1]] && (
                        <DropdownMenuSeparator />
                      )}
                      <DropdownMenuItem
                        onClick={() => {
                          onSortChange(option);
                          setSortOpen(false);
                        }}
                      >
                        {SORT_LABELS[option]}
                      </DropdownMenuItem>
                    </React.Fragment>
                  ))}
                  {sortOption !== "none" && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => {
                          onSortChange("none");
                          setSortOpen(false);
                        }}
                      >
                        Clear Sort
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {onSearchChange && (
              <div className="relative min-w-0 w-full flex-1">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchQuery}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="pl-9"
                />
                {searchQuery && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 -translate-y-1/2"
                    onClick={() => onSearchChange("")}
                  >
                    <X />
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">{children}</div>
      </DialogContent>
    </Dialog>
  );
};

export default StatDetailModal;
