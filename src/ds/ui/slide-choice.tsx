import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { cn } from "@/ds/lib/utils"

export enum SlideChoiceSide {
  NEGATIVE = "negative",
  POSITIVE = "positive",
}

export interface SlideChoiceOption {
  label: string
  icon?: React.ReactNode
}

export interface SlideChoiceProps {
  /** The side answered, or null while nobody has answered. */
  value: SlideChoiceSide | null
  /** Fires once per completed slide (or arrow key) onto a side other than `value`. */
  onValueChange: (side: SlideChoiceSide) => void
  /** Left end, in the danger tone. */
  negative: SlideChoiceOption
  /** Right end, in the success tone. */
  positive: SlideChoiceOption
  "aria-label": string
  disabled?: boolean
  className?: string
}

/** How far past centre the pill must travel, as a share of its range, for a release to count. */
const COMMIT_SHARE = 0.6

/** The hint and the end's own label are gone by this share of the way; only then does the word fade onto the pill. */
const HANDOVER_SHARE = 0.4

/** Chevrons per side in the resting pill, and the gap between each one lighting up. */
const CUE_COUNT = 3
const CUE_STAGGER_MS = 150

/** 0 → 1 as `towards` goes from the handover point to the end, so hint and word never overlap. */
const wordIn = (towards: number) => Math.max(0, (towards - HANDOVER_SHARE) / (1 - HANDOVER_SHARE))

const restOffsetOf = (value: SlideChoiceSide | null, range: number) =>
  value === SlideChoiceSide.NEGATIVE ? -range : value === SlideChoiceSide.POSITIVE ? range : 0

/**
 * Slide-to-answer for a two-way decision that should not happen on a stray tap. The track is three
 * equal parts — negative label, middle, positive label — and a glass pill one part wide rests in the
 * middle; drag it towards an answer and that word fades onto the pill. A release short of 60% glides
 * back. Keyboard: ← / Home and → / End answer directly. Sized in thirds of its container, so it fits
 * any width; label icons show from 16rem up.
 */
function SlideChoice({
  value,
  onValueChange,
  negative,
  positive,
  "aria-label": ariaLabel,
  disabled = false,
  className,
}: SlideChoiceProps) {
  const laneRef = React.useRef<HTMLDivElement>(null)
  const dragRef = React.useRef<{ pointerId: number; startX: number; startOffset: number } | null>(null)
  const [range, setRange] = React.useState<number>(0)
  const [dragOffset, setDragOffset] = React.useState<number | null>(null)

  React.useLayoutEffect(() => {
    const lane = laneRef.current
    if (!lane) return
    const measure = () => setRange(lane.clientWidth / 3)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(lane)
    return () => observer.disconnect()
  }, [])

  const offset = dragOffset ?? restOffsetOf(value, range)
  const pull = range ? offset / range : 0
  const dragging = dragOffset !== null

  const answer = (side: SlideChoiceSide) => {
    if (side !== value) onValueChange(side)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { pointerId: e.pointerId, startX: e.clientX, startOffset: offset }
    setDragOffset(offset)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    setDragOffset(Math.min(range, Math.max(-range, drag.startOffset + e.clientX - drag.startX)))
  }

  const endDrag = (e: React.PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (dragRef.current?.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragOffset(null)
    if (!commit) return
    if (pull <= -COMMIT_SHARE) answer(SlideChoiceSide.NEGATIVE)
    else if (pull >= COMMIT_SHARE) answer(SlideChoiceSide.POSITIVE)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const side =
      e.key === "ArrowLeft" || e.key === "Home"
        ? SlideChoiceSide.NEGATIVE
        : e.key === "ArrowRight" || e.key === "End"
          ? SlideChoiceSide.POSITIVE
          : null
    if (!side) return
    // Held here so a surrounding menu or carousel doesn't also act on the arrow.
    e.preventDefault()
    e.stopPropagation()
    answer(side)
  }

  const chosen = value === SlideChoiceSide.NEGATIVE ? negative : value === SlideChoiceSide.POSITIVE ? positive : null
  const towardsNegative = Math.max(0, -pull)
  const towardsPositive = Math.max(0, pull)
  // Under a finger everything tracks it directly; let go and the pill, washes and words glide into place.
  const glide = !dragging && "motion-safe:transition motion-safe:duration-300 motion-safe:ease-out"
  const content = (option: SlideChoiceOption) => (
    <>
      {option.icon}
      <span className="truncate">{option.label}</span>
    </>
  )
  const layer = "pointer-events-none flex min-w-0 items-center justify-center gap-1 px-1"
  // Only an unanswered, usable pill invites a slide; the nudge stops the moment it's touched.
  const nudge = value === null && !disabled && !dragging
  // A row of chevrons lighting up outward, innermost first. `order` runs left to right, so the left
  // row starts from its right-most chevron.
  const cue = (direction: "left" | "right") => (
    <span className="flex -space-x-2">
      {Array.from({ length: CUE_COUNT }, (_, order) => {
        const step = direction === "left" ? CUE_COUNT - 1 - order : order
        const Chevron = direction === "left" ? ChevronLeft : ChevronRight
        return (
          <Chevron
            key={order}
            className={cn(
              nudge && (direction === "left" ? "motion-safe:animate-slide-cue-left" : "motion-safe:animate-slide-cue-right")
            )}
            style={{ animationDelay: `${step * CUE_STAGGER_MS}ms` }}
          />
        )
      })}
    </span>
  )
  const tones = {
    negative: disabled ? "text-muted-foreground" : "text-destructive-foreground",
    positive: disabled ? "text-muted-foreground" : "text-success-foreground",
  }

  return (
    <div data-slot="slide-choice" className={cn("@container w-full min-w-0", className)}>
      <div
        data-disabled={disabled || undefined}
        className="relative h-9 w-full touch-none overflow-hidden rounded-full border border-border bg-muted p-0.5 text-xs font-medium select-none pointer-fine:h-8 data-disabled:cursor-not-allowed [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:@max-3xs:hidden"
      >
        <span aria-hidden className={cn("absolute inset-0 bg-destructive-soft", glide)} style={{ opacity: towardsNegative }} />
        <span aria-hidden className={cn("absolute inset-0 bg-success-soft", glide)} style={{ opacity: towardsPositive }} />

        <div ref={laneRef} className="relative grid h-full grid-cols-3">
          {/* Each end's word leaves its place as the pill comes for it, and reappears on the pill. */}
          <span aria-hidden className={cn(layer, tones.negative, glide)} style={{ opacity: Math.max(0, 1 - towardsNegative / HANDOVER_SHARE) }}>
            {content(negative)}
          </span>
          <span aria-hidden />
          <span aria-hidden className={cn(layer, tones.positive, glide)} style={{ opacity: Math.max(0, 1 - towardsPositive / HANDOVER_SHARE) }}>
            {content(positive)}
          </span>

          <div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={ariaLabel}
            aria-orientation="horizontal"
            aria-valuemin={-1}
            aria-valuemax={1}
            aria-valuenow={value === SlideChoiceSide.NEGATIVE ? -1 : value === SlideChoiceSide.POSITIVE ? 1 : 0}
            aria-valuetext={chosen?.label ?? "Not answered"}
            aria-disabled={disabled || undefined}
            data-value={value ?? undefined}
            data-dragging={dragging || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e, true)}
            onPointerCancel={(e) => endDrag(e, false)}
            onKeyDown={onKeyDown}
            className={cn(
              "absolute inset-y-0 left-1/3 w-1/3 overflow-hidden rounded-full border border-border/70 bg-background/70 shadow-sm outline-none will-change-transform",
              "focus-visible:ring-3 focus-visible:ring-ring/50",
              "data-[value=negative]:border-destructive/30 data-[value=positive]:border-success/30",
              "data-dragging:scale-105 data-dragging:shadow-md",
              disabled ? "cursor-not-allowed" : dragging ? "cursor-grabbing" : "cursor-grab",
              glide
            )}
            style={{ transform: `translateX(${offset}px)` }}
          >
            <span
              aria-hidden
              className={cn(layer, "absolute inset-0 text-muted-foreground", glide)}
              style={{ opacity: Math.max(0, 1 - Math.abs(pull) / HANDOVER_SHARE) }}
            >
              {cue("left")}
              Slide
              {cue("right")}
            </span>
            <span
              aria-hidden
              className={cn(layer, "absolute inset-0", tones.negative, glide)}
              style={{ opacity: wordIn(towardsNegative), transform: `translateX(${(wordIn(towardsNegative) - 1) * 8}px)` }}
            >
              {content(negative)}
            </span>
            <span
              aria-hidden
              className={cn(layer, "absolute inset-0", tones.positive, glide)}
              style={{ opacity: wordIn(towardsPositive), transform: `translateX(${(1 - wordIn(towardsPositive)) * 8}px)` }}
            >
              {content(positive)}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}

export { SlideChoice }
