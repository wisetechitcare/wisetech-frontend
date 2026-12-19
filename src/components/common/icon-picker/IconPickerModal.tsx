import React, { useEffect, useMemo, useState } from "react";
import { Check, Info, LayoutGrid, Search, X } from "lucide-react";

import Button from "@/components/common/button/Button";
import IconButton from "@/components/common/button/IconButton";
import { ButtonSize, ButtonVariant } from "@/components/common/button/button-variants";
import { KIT_HEX_SWATCHES, WtColorPicker } from "@/app/modules/common/components/ui/WtColorPicker";
import { EmptyState } from "@/ds/patterns/empty-state";
import { FormDialog } from "@/ds/patterns/form-dialog";
import { DynamicIcon } from "@/ds/ui/dynamic-icon";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/ds/ui/input-group";
import { Spinner } from "@/ds/ui/spinner";
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group";

import { encodeLucideIcon, parseLucideIcon } from "@/ds/lib/icons/saved-icon";
import { MUTED_TINT } from "@/lib/constants/common";
import { LUCIDE_RESULT_LIMIT } from "@/lib/constants/common/icon-picker";
import { cn } from "@/lib/utils";

interface IconPickerModalProps {
  show: boolean;
  onHide: () => void;
  value?: string;
  onSelect: (icon: string) => void;
}

const POPULAR_ICON_NAMES = [
  "house", "wallet", "car", "briefcase", "calendar-days", "users", "settings",
  "shopping-cart", "heart", "stethoscope", "plane", "utensils", "graduation-cap",
  "package", "receipt-text", "coffee", "laptop", "gift", "book-open", "credit-card",
] as const;

interface IconTileProps {
  value: string;
  label: string;
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

function IconTile({ value, label, selected, onClick, children }: IconTileProps) {
  return (
    <ToggleGroupItem
      value={value}
      data-slot="icon-picker-tile"
      data-wt-control="swatch"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "relative flex size-20 min-w-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-border bg-card p-2 text-foreground outline-none transition-colors",
        "hover:border-primary/60 hover:bg-accent/40 focus-visible:ring-3 focus-visible:ring-ring/50",
        selected && "border-2 border-primary bg-primary/10",
      )}
    >
      {selected && (
        <span className="absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check aria-hidden className="size-3" />
        </span>
      )}
      {children}
      <span className="w-full truncate text-center text-xs leading-tight text-muted-foreground">{label}</span>
    </ToggleGroupItem>
  );
}

function nameToLabel(name: string): string {
  return name.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

const IconPickerModal: React.FC<IconPickerModalProps> = ({ show, onHide, value = "", onSelect }) => {
  const [lucideNames, setLucideNames] = useState<string[]>([]);
  const [lucideLoadFailed, setLucideLoadFailed] = useState<boolean>(false);
  const [lucideQuery, setLucideQuery] = useState<string>("");
  const [selectedName, setSelectedName] = useState<string>("");
  const [selectedColor, setSelectedColor] = useState<string>("");

  useEffect(() => {
    if (!show) return;
    const savedLucide = parseLucideIcon(value);
    setSelectedName(savedLucide?.name ?? "");
    setSelectedColor(savedLucide?.color ?? "");
    setLucideQuery("");
  }, [show, value]);

  useEffect(() => {
    if (!show || lucideNames.length) return;
    import("lucide-react/dynamic")
      .then(({ iconNames }) => {
        setLucideLoadFailed(false);
        setLucideNames(iconNames);
      })
      .catch(() => setLucideLoadFailed(true));
  }, [show, lucideNames.length]);

  const lucideSearch = lucideQuery.trim().toLowerCase().replace(/\s+/g, "-");
  const popularIcons = useMemo(() => {
    const available = new Set(lucideNames);
    const curated = POPULAR_ICON_NAMES.filter((name) => available.has(name));
    if (curated.length >= 12) return curated;
    return [...curated, ...lucideNames.filter((name) => !curated.includes(name as (typeof POPULAR_ICON_NAMES)[number]))].slice(0, 20);
  }, [lucideNames]);

  const lucideMatches = useMemo(() => {
    if (!lucideSearch) return popularIcons;
    const rank = (name: string) => (name === lucideSearch ? 0 : name.startsWith(lucideSearch) ? 1 : 2);
    return lucideNames.filter((name) => name.includes(lucideSearch)).sort((a, b) => rank(a) - rank(b));
  }, [lucideNames, lucideSearch, popularIcons]);

  const previewValue = selectedName ? encodeLucideIcon(selectedName, selectedColor || undefined) : "";

  const handleConfirm = () => {
    if (!selectedName) return;
    onSelect(encodeLucideIcon(selectedName, selectedColor || undefined));
    onHide();
  };

  const renderResults = () => {
    if (lucideLoadFailed) {
      return <EmptyState variant="no-match" size="sm" icon={<Info />} title="Failed to load icons." />;
    }
    if (!lucideNames.length) {
      return <p role="status" className="m-0 flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Spinner /> Loading icons…</p>;
    }
    if (!lucideMatches.length) {
      return <EmptyState variant="no-match" size="sm" icon={<Search />} title={`No Lucide icons matched "${lucideQuery}"`} />;
    }
    return (
      <>
        {!lucideSearch && (
          <div className="mb-2">
            <p className="m-0 text-sm font-semibold">Popular icons</p>
            <p className="m-0 mt-0.5 text-xs text-muted-foreground">Browse common choices or search all Lucide icons.</p>
          </div>
        )}
        <ToggleGroup
          value={selectedName ? [selectedName] : []}
          onValueChange={(next: string[]) => { if (next[0]) setSelectedName(next[0]); }}
          className="flex max-h-64 w-full flex-wrap justify-center gap-2 overflow-y-auto p-2 sm:justify-start"
        >
          {lucideMatches.slice(0, LUCIDE_RESULT_LIMIT).map((name) => {
            const iconValue = encodeLucideIcon(name, selectedColor || undefined);
            return (
              <IconTile
                key={name}
                value={name}
                label={nameToLabel(name)}
                selected={selectedName === name}
                onClick={() => setSelectedName(name)}
              >
                <DynamicIcon name={iconValue} className="size-6.5" />
              </IconTile>
            );
          })}
        </ToggleGroup>
        {lucideMatches.length > LUCIDE_RESULT_LIMIT && (
          <p className="m-0 mt-3 text-xs text-muted-foreground">
            Showing {LUCIDE_RESULT_LIMIT} of {lucideMatches.length} matches. Type more to narrow them down.
          </p>
        )}
      </>
    );
  };

  const updateSelectedColor = (color: string) => {
    const normalized = color.toUpperCase();
    setSelectedColor(normalized);
  };

  return (
    <FormDialog
      open={show}
      onOpenChange={(open) => { if (!open) onHide(); }}
      size="lg"
      title="Choose Lucide Icon"
      icon={<LayoutGrid />}
      footer={(close) => (
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <Button variant={ButtonVariant.OUTLINE} onClick={close}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={!selectedName} startIcon={<Check aria-hidden />}>Select This Icon</Button>
        </div>
      )}
    >
      {previewValue ? (
        <section data-slot="selected-icon-preview" className="mb-4 rounded-xl border border-border p-3">
          <div className="flex items-center gap-3">
            <div
              data-testid="selected-icon-preview"
              className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted"
            >
              <DynamicIcon name={previewValue} className="size-6" />
            </div>
            <div className="min-w-0">
              <p className="m-0 text-xs text-muted-foreground">Selected Icon</p>
              <p className="m-0 truncate text-sm font-semibold">{nameToLabel(selectedName)}</p>
              <p className="m-0 text-xs text-muted-foreground">{selectedColor || "Default Lucide color"}</p>
            </div>
            <IconButton
              variant={ButtonVariant.TINTED}
              size={ButtonSize.SM}
              icon={<X aria-hidden />}
              label="Clear selected icon"
              tooltip
              className="ml-auto"
              style={MUTED_TINT}
              onClick={() => setSelectedName("")}
            />
          </div>
          <p className="m-0 mb-2 mt-3 text-sm font-semibold">Icon color</p>
          <WtColorPicker
            label="Icon color"
            value={selectedColor || "#2563EB"}
            palette={KIT_HEX_SWATCHES}
            allowCustom
            variant="row"
            onChange={updateSelectedColor}
          />
          {selectedColor && (
            <Button
              variant={ButtonVariant.OUTLINE}
              size={ButtonSize.SM}
              className="mt-2"
              onClick={() => setSelectedColor("")}
            >
              Default
            </Button>
          )}
        </section>
      ) : (
        <div className="mb-4 flex items-center gap-3 rounded-xl border border-dashed border-border bg-muted/20 p-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
            <LayoutGrid aria-hidden className="size-5" />
          </div>
          <div>
            <p className="m-0 text-sm font-medium">Choose an icon</p>
            <p className="m-0 text-xs text-muted-foreground">Browse popular icons or search Lucide.</p>
          </div>
        </div>
      )}

      <InputGroup className="mb-3">
        <InputGroupAddon><Search aria-hidden /></InputGroupAddon>
        <InputGroupInput
          aria-label="Search Lucide icons"
          placeholder="Search Lucide icons (e.g. wallet, car, gift)…"
          value={lucideQuery}
          autoFocus
          onChange={(event) => setLucideQuery(event.target.value)}
        />
        {lucideQuery && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => setLucideQuery("")}><X aria-hidden /></InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      {renderResults()}
    </FormDialog>
  );
};

export default IconPickerModal;
