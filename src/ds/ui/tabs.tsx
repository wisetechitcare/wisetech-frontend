import { Tabs as TabsPrimitive } from "@animate-ui/react/primitives/base-ui/tabs"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { titleCaseChildren } from "@/ds/lib/text"
import type { IconComponent } from "@/ds/ui/dynamic-icon"

interface TabItem<T extends string> {
  id: T
  label: string
  icon?: IconComponent
  /** A number after the label, hidden at 0. */
  count?: number
  disabled?: boolean
}

interface TabsProps<T extends string> extends TabsPrimitive.Root.Props {
  /** Draws the tab bar from a list. Without it, compose `TabsList` and `TabsTrigger` as children. */
  tabs?: readonly TabItem<T>[]
  activeTabId?: T
  onTabChange?: (id: T) => void
  /** Styles every `count` in the `tabs` list. */
  countClassName?: string
  /** Like `aria-label`, only for the `tabs` list. When you compose the parts, set both on `TabsList`. */
  variant?: "blue" | "pill"
}

function Tabs<T extends string>({
  className,
  tabs,
  activeTabId,
  onTabChange,
  countClassName,
  variant,
  "aria-label": ariaLabel,
  children,
  ...props
}: TabsProps<T>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn(
        "group/tabs flex gap-2 data-horizontal:flex-col",
        className
      )}
      value={activeTabId}
      onValueChange={(id: T) => onTabChange?.(id)}
      {...props}
    >
      {tabs && (
        <TabsList variant={variant} aria-label={ariaLabel}>
          {tabs.map(({ id, label, icon: Icon, count, disabled }) => (
            <TabsTrigger key={id} value={id} disabled={disabled}>
              {Icon && <Icon aria-hidden />} {label}{" "}
              {!!count && (
                <span className={cn("flex h-5 min-w-5 items-center justify-center rounded-full bg-current/10 px-1 text-xs", countClassName)}>
                  {count}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      )}
      {children}
    </TabsPrimitive.Root>
  )
}

const tabsListVariants = cva(
  "group/tabs-list inline-flex w-fit [--tab-px:--spacing(2)] items-center justify-center rounded-4xl p-[3px] text-muted-foreground group-data-horizontal/tabs:h-9 group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col group-data-vertical/tabs:rounded-2xl data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        // The app's module bar (MaterialHeaderTab): its brand gradient, white on it in both themes. Scrolls when full.
        blue: "w-full [--tab-px:--spacing(3.5)] justify-start gap-1 overflow-x-auto rounded-none bg-(--brand) bg-linear-to-r/srgb from-(--brand-bright)/60 via-(--brand) via-55% to-(--brand-deep) px-3 scrollbar-none group-data-horizontal/tabs:h-13",
        // The look of the app's detail pages (UnderlineTabs): an outlined capsule track. Scrolls when full.
        // The outline is an inset ring: Bootstrap's `.border` is !important and navy, and a scrolling parent cuts an outer ring.
        pill: "max-w-full justify-center-safe gap-1 overflow-x-auto rounded-full bg-muted p-1 [--tab-px:--spacing(4)] scrollbar-none inset-ring-1 inset-ring-border inset-shadow-xs",
        // Existing screens only: new code uses `blue` or `pill`.
        line: "gap-1 bg-transparent",
      },
    },
    defaultVariants: {
      variant: "pill",
    },
  }
)

function TabsList({
  className,
  variant = "pill",
  children,
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    >
      {/* A custom (hidden) indicator switches off animate-ui's sliding one. That slid the blue pill
          in after the label had already turned white, so the label vanished for a moment on click;
          without it each tab paints its own pill and switches instantly. */}
      {variant === "pill" && <TabsPrimitive.Indicator className="hidden" />}
      {children}
    </TabsPrimitive.List>
  )
}

/** Every tab, in every variant. */
const TABS_TRIGGER_BASE = cn(
  "relative inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5 rounded-xl border border-transparent px-(--tab-px) py-1 text-sm font-medium whitespace-nowrap transition-all",
  "group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start group-data-vertical/tabs:px-2.5 group-data-vertical/tabs:py-1.5",
  "text-foreground/60 hover:text-foreground dark:text-muted-foreground dark:hover:text-foreground",
  "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring",
  "disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
  "has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  // WiseTech: the selected tab is unmistakable — a filled brand pill (pill variant), brand text + brand
  // underline (line variant). It was the background colour on a muted track, barely different from its siblings.
  "data-active:bg-primary data-active:text-primary-foreground data-active:shadow-sm dark:data-active:text-primary-foreground"
)

/** On every tab, but only a selected `line` tab shows it. */
const TABS_TRIGGER_UNDERLINE = cn(
  // The underline sits inside the tab: below it, any scrolling tab list (overflow-x-auto) clipped it away.
  "after:absolute after:bg-primary after:opacity-0 after:transition-opacity",
  "group-data-horizontal/tabs:after:inset-x-0 group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-0.5",
  "group-data-vertical/tabs:after:inset-y-0 group-data-vertical/tabs:after:-right-1 group-data-vertical/tabs:after:w-0.5",
  "group-data-[variant=line]/tabs-list:data-active:after:opacity-100"
)

const TABS_TRIGGER_LINE = cn(
  // Line tabs hug their label: stretched across a full-width strip they drift apart and read as unrelated.
  "group-data-[variant=line]/tabs-list:flex-none group-data-[variant=line]/tabs-list:bg-transparent",
  "group-data-[variant=line]/tabs-list:data-active:bg-transparent group-data-[variant=line]/tabs-list:data-active:text-primary group-data-[variant=line]/tabs-list:data-active:shadow-none dark:group-data-[variant=line]/tabs-list:data-active:text-primary"
)

const TABS_TRIGGER_PILL = cn(
  "group-data-[variant=pill]/tabs-list:rounded-full group-data-[variant=pill]/tabs-list:border-0 group-data-[variant=pill]/tabs-list:text-muted-foreground",
  "group-data-[variant=pill]/tabs-list:data-active:font-bold group-data-[variant=pill]/tabs-list:data-active:text-primary-foreground",
  // The kit Toggle's selected and hover states. Its grey hover fill would not show on the grey track, so a brand tint.
  "group-data-[variant=pill]/tabs-list:not-aria-selected:hover:bg-primary/10 group-data-[variant=pill]/tabs-list:not-aria-selected:hover:text-primary",
  "group-data-[variant=pill]/tabs-list:data-active:hover:bg-primary/90 group-data-[variant=pill]/tabs-list:data-active:hover:text-primary-foreground",
  // Only hover fades: while two tabs swap colours, a fade makes both labels unreadable.
  "group-data-[variant=pill]/tabs-list:transition-none group-data-[variant=pill]/tabs-list:not-aria-selected:hover:transition-colors"
)

const TABS_TRIGGER_BLUE = cn(
  // Every tab is rounded, so the hover fill has the selected tab's shape.
  "group-data-[variant=blue]/tabs-list:h-8.5 group-data-[variant=blue]/tabs-list:flex-none group-data-[variant=blue]/tabs-list:gap-2 group-data-[variant=blue]/tabs-list:rounded-full group-data-[variant=blue]/tabs-list:font-semibold group-data-[variant=blue]/tabs-list:[&_svg:not([class*='size-'])]:size-5.75",
  "group-data-[variant=blue]/tabs-list:text-white/90 group-data-[variant=blue]/tabs-list:hover:text-white group-data-[variant=blue]/tabs-list:not-aria-selected:hover:bg-white/8",
  "group-data-[variant=blue]/tabs-list:focus-visible:border-white group-data-[variant=blue]/tabs-list:focus-visible:ring-white/50 group-data-[variant=blue]/tabs-list:focus-visible:outline-white",
  "group-data-[variant=blue]/tabs-list:data-active:bg-white/16 group-data-[variant=blue]/tabs-list:data-active:font-bold group-data-[variant=blue]/tabs-list:data-active:text-white group-data-[variant=blue]/tabs-list:data-active:shadow-none"
)

function TabsTrigger({ className, children, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        TABS_TRIGGER_BASE,
        TABS_TRIGGER_UNDERLINE,
        TABS_TRIGGER_LINE,
        TABS_TRIGGER_PILL,
        TABS_TRIGGER_BLUE,
        className
      )}
      {...props}
      children={titleCaseChildren(children)}
    />
  )
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("flex-1 text-sm outline-none", className)}
      {...props}
    />
  )
}

/** `ToggleList` is the old name of `TabsList`, for the screens that import it. */
export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants, TabsList as ToggleList }
