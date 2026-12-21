import * as React from "react"

import Button from "@/components/common/button/Button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/ds/ui/input-group"
import { Label } from "@/ds/ui/label"
import { Popover } from "@/ds/ui/popover"
import { Slider } from "@/ds/ui/slider"
import { ToggleGroup, ToggleGroupItem } from "@/ds/ui/toggle-group"

import { ButtonVariant } from "@/components/common/button/button-variants"
import { type Hsv, hexToHsv, hsvToHex } from "@/ds/lib/color"
import { HUE_TONES } from "@/ds/lib/tone"

const HEX = /^#[0-9a-f]{6}$/i
const hexOf = (value: string) => (HEX.test(value) ? value.toUpperCase() : "")
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const HUE_TRACK = "linear-gradient(to right, #F00, #FF0, #0F0, #0FF, #00F, #F0F, #F00)"

export type ColorSwatch = { value: string; label: string; color: string }

/** The kit palette: every category hue in `HUE_TONES`, named. Values are hue names; a custom colour is a hex. */
export const KIT_SWATCHES: ColorSwatch[] = HUE_TONES.map((h) => ({
  value: h,
  label: h[0].toUpperCase() + h.slice(1),
  color: `var(--tone-${h})`,
}))

const hexSwatch = (label: string, hex: string): ColorSwatch => ({ value: hex, label, color: hex })

/** For a colour saved as hex and painted as it is (a calendar badge, an icon): each keeps white text at 4.5 : 1 or more. */
export const HEX_SWATCHES: ColorSwatch[] = [
  hexSwatch("Blue", "#0C66E4"),
  hexSwatch("Navy", "#1E3A8A"),
  hexSwatch("Teal", "#0E7490"),
  hexSwatch("Green", "#15803D"),
  hexSwatch("Olive", "#4D7C0F"),
  hexSwatch("Gold", "#8C6A00"),
  hexSwatch("Amber", "#B45309"),
  hexSwatch("Red", "#C9372C"),
  hexSwatch("Rose", "#BE123C"),
  hexSwatch("Magenta", "#AE4787"),
  hexSwatch("Purple", "#6E5DC6"),
  hexSwatch("Violet", "#563F8A"),
  hexSwatch("Slate", "#44546F"),
]

interface ColorAreaProps {
  hsv: Hsv
  onChange: (hsv: Hsv) => void
}

const AREA_STEPS: Partial<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowDown: [0, -1],
  ArrowUp: [0, 1],
}

/** Saturation across, brightness up: click, drag, or the arrow keys (Shift for bigger steps). */
function ColorArea({ hsv, onChange }: ColorAreaProps) {
  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    onChange({ ...hsv, s: clamp((e.clientX - box.left) / box.width), v: clamp(1 - (e.clientY - box.top) / box.height) })
  }
  const nudge = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = AREA_STEPS[e.key]
    if (!step) return
    e.preventDefault()
    const size = e.shiftKey ? 0.1 : 0.01
    onChange({ ...hsv, s: clamp(hsv.s + step[0] * size), v: clamp(hsv.v + step[1] * size) })
  }

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Saturation and brightness"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(hsv.s * 100)}
      aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        pick(e)
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && pick(e)}
      onKeyDown={nudge}
      className="relative h-36 cursor-crosshair touch-none rounded-xl ring-ring/50 transition-shadow outline-hidden focus-visible:ring-4"
      style={{
        background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #FFF, transparent), hsl(${hsv.h} 100% 50%)`,
      }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm ring-1 ring-black/20"
        style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hsvToHex(hsv) }}
      />
    </div>
  )
}

interface ColorPickerProps {
  label: string
  /** A palette value, a hex, or empty for none yet. */
  value: string
  onChange: (value: string) => void
  palette?: ColorSwatch[]
  /** Offers any colour beyond the palette: a colour square, a hue slider and a hex field. */
  allowCustom?: boolean
  disabled?: boolean
}

/**
 * Choose a colour for something an admin configures (leave type, status, calendar event): one full-width field
 * that opens the palette, a colour square with a hue slider, and a hex field, all in the app's theme. The value is
 * a palette value (a hue name follows theme and dark mode) or an upper-case hex. Replaces the live kit's
 * `WtColorPicker`.
 */
export function ColorPicker({ label, value, onChange, palette = KIT_SWATCHES, allowCustom = true, disabled }: ColorPickerProps) {
  const labelId = React.useId()
  const triggerId = React.useId()
  /** The hex being typed, until the field loses focus; null shows the current colour. */
  const [draft, setDraft] = React.useState<string | null>(null)
  /** What the square and slider last chose: a hex alone loses the hue of a grey or black. */
  const [chosen, setChosen] = React.useState<{ hex: string; hsv: Hsv } | null>(null)
  const swatch = palette.find((s) => s.value === value)
  const hex = hexOf(value)
  const color = swatch?.color ?? (hex || "transparent")
  const hsv = chosen?.hex === hex ? chosen.hsv : hexToHsv(hex || "#FF0000")
  const pickHex = (next: string) => HEX.test(next) && onChange(next.toUpperCase())
  const pickHsv = (next: Hsv) => {
    const nextHex = hsvToHex(next)
    setChosen({ hex: nextHex, hsv: next })
    onChange(nextHex)
  }

  const content = (
    <>
      <ToggleGroup
        aria-label="Preset colours"
        value={swatch ? [value] : []}
        // Clicking the chosen swatch again reports []; keep the current choice instead of clearing it.
        onValueChange={(next: string[]) => next[0] && onChange(next[0])}
        spacing={2}
        className="flex-wrap"
      >
        {palette.map((s) => (
          <ToggleGroupItem
            key={s.value}
            value={s.value}
            aria-label={s.label}
            title={s.label}
            className="size-7 min-w-7 rounded-full p-0 aria-pressed:ring-2 aria-pressed:ring-foreground aria-pressed:ring-offset-2 aria-pressed:ring-offset-background"
          >
            <span aria-hidden className="size-full rounded-full ring-1 ring-foreground/10 ring-inset" style={{ background: s.color }} />
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {allowCustom && (
        <>
          <ColorArea hsv={hsv} onChange={pickHsv} />
          <Slider
            aria-label="Hue"
            min={0}
            max={360}
            value={[hsv.h]}
            track={HUE_TRACK}
            onValueChange={(next) => pickHsv({ ...hsv, h: typeof next === "number" ? next : next[0] })}
          />
          <InputGroup>
            <InputGroupAddon>
              <span aria-hidden className="size-4 rounded-full ring-1 ring-foreground/15" style={{ background: color }} />
            </InputGroupAddon>
            <InputGroupInput
              aria-label="Hex"
              placeholder="#1E3A8A"
              value={draft ?? hex}
              aria-invalid={draft && !HEX.test(draft) ? true : undefined}
              onChange={(e) => {
                const next = e.target.value.trim()
                setDraft(next)
                pickHex(next)
              }}
              onBlur={() => setDraft(null)}
            />
          </InputGroup>
        </>
      )}
    </>
  )

  return (
    <div className="grid gap-2">
      <Label id={labelId}>{label}</Label>
      <Popover aria-label={label} align="start" content={content}>
        <Button
          id={triggerId}
          aria-labelledby={`${labelId} ${triggerId}`}
          variant={ButtonVariant.GHOST}
          disabled={disabled}
          className="w-full justify-between border-input bg-input/30 px-3.5 font-normal hover:bg-input/50 aria-expanded:bg-input/50"
          startIcon={
            <span className="flex items-center gap-2.5">
              <span aria-hidden className="size-5 rounded-full border-2 border-background ring-1 ring-foreground/15" style={{ background: color }} />
              <span className="text-muted-foreground">Choose Color</span>
            </span>
          }
        >
          {(hex || swatch) && <span className="text-xs font-medium text-muted-foreground">{hex || swatch?.label}</span>}
        </Button>
      </Popover>
    </div>
  )
}
