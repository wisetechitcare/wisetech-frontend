import { Children, cloneElement, forwardRef, isValidElement, useSyncExternalStore } from 'react';
import { Box, BoxProps, Dialog, DialogActions, DialogContent, DialogProps, Fade, Grow, useMediaQuery } from '@mui/material';
import type { TransitionProps } from '@mui/material/transitions';
import { alpha } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import { T, GlassVariant, VividTone, ThemeMode } from './tokens';
import { isMaterial, useSurfaceStyle } from '@app/theme/appearance';
import { securityPinBus } from '@utils/securityPinBus';
import { GH_DARK } from '@app/theme/githubDark';
import { MRD_EASE } from './buttons';
import { useIsDark } from './tw/useIsDark';
import { useDialogUnsavedChangesBoundary } from './useDialogUnsavedChangesBoundary';
import { DialogCloseContext, DialogDirtyContext } from './UnsavedChangesContext';

/** Mode from the html class ColorModeProvider stamps — avoids MUI ThemeContext during HMR. */
function useMode(): ThemeMode {
  return useIsDark() ? 'dark' : 'light';
}

// ─── Apple-style dialog transition ────────────────────────────────────────────────────────────
// A gentle scale-up + fade (via MUI Grow) with an ease-out-expo curve on enter and a quick
// accelerate on exit — the "sheet springs in, dismisses crisply" feel. Wrapping Grow (rather than a
// hand-rolled transition) keeps MUI's focus/backdrop syncing correct. Used as GlassDialog's default.
// Apple HIG Reduce Motion: substitute the scale movement with a plain cross-fade (opacity only).
export const GlassTransition = forwardRef<unknown, TransitionProps & { children: React.ReactElement<any, any> }>(
  function GlassTransition(props, ref) {
    const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    if (reduceMotion) {
      return <Fade ref={ref} {...props} timeout={{ enter: 200, exit: 140 }} />;
    }
    return (
      <Grow
        ref={ref}
        {...props}
        timeout={{ enter: 360, exit: 220 }}
        easing={{ enter: 'cubic-bezier(0.16, 1, 0.3, 1)', exit: 'cubic-bezier(0.4, 0, 1, 1)' }}
        style={{ transformOrigin: 'center 42%', ...props.style }}
      />
    );
  },
);

/**
 * Reusable glassmorphism (Apple/macOS frost) primitives — single source of truth for the frosted
 * surfaces used across the app's modals. Two-layered by design so the SAME look reaches both:
 *   • MUI `<Dialog>` modals (the ~5 premium ones) — via `GlassDialog`
 *   • the ~90 react-bootstrap `<Modal>` bodies — via `GlassSurface` dropped into `Modal.Body`
 *
 * Token values live in `T.glass` (tokens.ts). Intensities: `regular` (shell/header/Dialog Paper —
 * the only surfaces that get an actual backdrop-filter) and `thin` (cards/rows/tiles — translucent
 * tint WITHOUT their own filter, so blur never stacks and stays GPU-cheap).
 */

// ─── glassSx: the frosted-surface sx block ────────────────────────────────────────────────────
export function glassSx(
  variant: GlassVariant = 'thin',
  opts?: { mode?: ThemeMode; tone?: VividTone; radius?: number; disableBlur?: boolean },
): SxProps<Theme> {
  const g = T.glass[opts?.mode ?? 'light'][variant];
  const radius = opts?.radius ?? g.radius;
  const tone = opts?.tone ? T.color.vivid[opts.tone] : undefined;
  /**
   * MATERIAL turns the frost off for the whole app.
   *
   * It is the same surface with translucency removed — opaque background, a
   * hairline border, a flat elevation — not a second component tree. That is
   * the only version of "choose a UI style" that does not fork the kit and then
   * drift, and it is why the switch is one read here rather than a prop
   * threaded through every call site.
   *
   * Read from the root attribute the appearance provider stamps, so a change
   * reaches surfaces that never re-render through React state.
   */
  const material = isMaterial();
  // Only `regular` surfaces (shell / header / dialog Paper) apply a real backdrop-filter. `thin`
  // surfaces (cards/rows/tiles) are translucent tint ONLY — they're designed to sit on an
  // already-frosted `regular` surface, so blurring them again would stack GPU cost for no gain.
  const useBlur = variant === 'regular' && !opts?.disableBlur && !material;

  const sx: Record<string, unknown> = {
    borderRadius: `${radius}px`,
    border: g.border,
    // Material drops the inner highlight — that specular line is what reads as
    // "glass"; keeping it on an opaque card just looks like a stray border.
    boxShadow: material ? g.shadow : `${g.shadow}, ${g.highlight}`,
    // regular+blur and thin both use the translucent tint; regular+disableBlur goes opaque.
    // Material is opaque at every level, including `thin`, so cards do not sit
    // as a translucent tint over a surface that is no longer frosted.
    backgroundColor: material ? g.fallbackBg : variant === 'thin' || useBlur ? g.bg : g.fallbackBg,
    // A subtle tone wash (~8% alpha) layered over the glass tint for accented surfaces.
    ...(tone ? { backgroundImage: `linear-gradient(0deg, ${tone}14, ${tone}14)` } : null),
  };

  if (useBlur) {
    const filter = `blur(${g.blur}px) saturate(${g.saturate}%)`;
    sx.backdropFilter = filter;
    sx.WebkitBackdropFilter = filter;
    // Opaque fallback where backdrop-filter is unsupported (Firefox <103 default / old Safari).
    sx['@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))'] = {
      backgroundColor: g.fallbackBg,
    };
    // Respect users who ask for less transparency (accessibility) — go opaque, no blur.
    sx['@media (prefers-reduced-transparency: reduce)'] = {
      backgroundColor: g.fallbackBg,
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
    };
  }
  return sx as SxProps<Theme>;
}

// ─── GlassSurface: the core frosted surface (framework-agnostic) ──────────────────────────────
// Omit BoxProps' polymorphic `ref` (typed Ref<unknown>) — it collides with the forwardRef
// HTMLDivElement ref and, through GlassCard, produces a Ref<unknown> conflict.
export interface GlassSurfaceProps extends Omit<BoxProps, 'ref'> {
  variant?: GlassVariant;
  tone?: VividTone;
  radius?: number;
  /** Force the opaque fallback (skip backdrop-filter) — for perf-sensitive/low-end contexts. */
  disableBlur?: boolean;
}

export const GlassSurface = forwardRef<HTMLDivElement, GlassSurfaceProps>(function GlassSurface(
  { variant = 'thin', tone, radius, disableBlur, sx, ...rest }, ref,
) {
  const mode = useMode();
  return (
    <Box
      ref={ref}
      sx={[glassSx(variant, { mode, tone, radius, disableBlur }), ...(Array.isArray(sx) ? sx : [sx])] as SxProps<Theme>}
      {...rest}
    />
  );
});

// ─── GlassDialog: MUI Dialog with a frosted Paper + dimmed/blurred backdrop ───────────────────
/**
 * Height behaviour for GlassDialog Paper.
 * - `default` — viewport margin (`100dvh - 96px`); general dialogs.
 * - `form` — nested / multi-section editors (`min(72vh, 680px)`); stays shorter than a workspace.
 * - `workspace` — primary list/workspace sheets; same margin as default, roomier intent.
 */
export type GlassDialogPreset = 'default' | 'form' | 'workspace';

const PRESET_MAX_HEIGHT: Record<GlassDialogPreset, SxProps<Theme>> = {
  default: { maxHeight: 'calc(100dvh - 96px)' },
  form: { maxHeight: { xs: '100%', sm: 'min(72vh, 680px)' } },
  workspace: { maxHeight: 'calc(100dvh - 96px)' },
};

export interface GlassDialogProps extends Omit<DialogProps, 'title'> {
  /** Rendered flush at the top of the Paper (typically the kit's <BrandHeader/>). */
  header?: React.ReactNode;
  /** Go full-screen on phones. Default true. */
  mobileFullScreen?: boolean;
  /** Skip the Paper's backdrop-filter (perf). */
  disableBlur?: boolean;
  /**
   * A PLAIN white sheet instead of the frosted one: opaque Paper, hairline border, and a dimmed
   * but UNBLURRED scrim.
   *
   * Glass reads well over a dashboard. Over a dense form — a scheduling grid, a column of
   * inputs — whatever is behind the modal shows through the surface a person is trying to read,
   * and the blurred backdrop smears it further. This is the same dialog with that turned off,
   * rather than a second dialog component: the scroll region, the phone full-screen and the
   * transition are all still wanted.
   */
  plain?: boolean;
  /**
   * Shared height recipe so every form/workspace dialog agrees — do not restate
   * `maxHeight` in PaperProps per screen unless you have a one-off reason.
   */
  preset?: GlassDialogPreset;
  /** Disable automatic dirty-field close protection when a form shell owns its own guard. */
  disableUnsavedChangesGuard?: boolean;
}

export function GlassDialog({
  header, mobileFullScreen = true, disableBlur, plain = false, preset = 'default', children,
  disableUnsavedChangesGuard = false,
  /**
   * `disableEnforceFocus` defaults to FALSE — the dialog keeps focus.
   *
   * It defaulted to true, which meant every dialog in the app let Tab walk out into the page
   * behind it: a keyboard user tabbing through a modal ended up on the navigation underneath,
   * with no way back and no idea the dialog was still open. A screen-reader user has it worse,
   * because nothing announces the move. Audit L17.
   *
   * The permissive default existed for a real reason: react-select renders its menu in a portal
   * OUTSIDE the dialog's DOM, so MUI's focus trap yanks focus back the moment the menu opens and
   * the menu becomes unusable. That is a property of three dialogs, not of all of them, so those
   * three pass `disableEnforceFocus` explicitly and everything else gets the accessible default.
   * (`WtField searchable` is MUI Autocomplete, which the trap handles correctly — only the
   * react-select family needs the opt-out.)
   */
  PaperProps, slotProps, disableEnforceFocus = false, maxWidth = 'md', fullWidth = true,
  fullScreen: fullScreenProp = false,
  TransitionComponent, ...rest
}: GlassDialogProps) {
  const {
    dirtyContext: dialogDirtyContext,
    closeContext: dialogCloseContext,
    requestClose,
    discardDialog,
  } = useDialogUnsavedChangesBoundary(disableUnsavedChangesGuard);
  const guardedHeader = isValidElement(header)
    && typeof (header.props as { onClose?: unknown }).onClose === 'function'
    ? cloneElement(
        header as React.ReactElement<{ onClose?: () => void }>,
        {
          onClose: () => requestClose(
            (header.props as { onClose: () => void }).onClose,
          ),
        },
      )
    : header;
  const guardedOnClose: DialogProps['onClose'] = (event, reason) => {
    if (!rest.onClose) return;
    requestClose(() => rest.onClose?.(event, reason));
  };
  // The app-wide PIN prompt renders outside this dialog; enforcing focus makes its input untypeable.
  const pinPromptOpen = useSyncExternalStore(securityPinBus.subscribe, () => securityPinBus.getSnapshot().pending);
  const mode = useMode();
  // Subscribed, not read: a plain read would keep painting whichever treatment
  // was current when the dialog mounted.
  const surface = useSurfaceStyle();
  const isPhone = useMediaQuery('(max-width:600px)');
  // A caller can request a true workspace sheet on every viewport. Keep the
  // existing mobile default, but do not silently downgrade explicit fullScreen.
  const fullScreen = fullScreenProp || (mobileFullScreen && isPhone);
  const scrim = T.glass[mode].scrim;
  const scrimBlur = `blur(${T.glass[mode].scrimBlur}px)`;
  /**
   * Flat = the caller asked for it, OR the app-wide UI Design setting says
   * Material. `plain` stays an override rather than becoming the default, so a
   * dialog that must be flat over a dense form is still flat under either
   * setting — it just no longer has to be the only way to get there.
   */
  const flat = plain || surface === 'material';

  // Does the caller use MUI's own dialog scaffolding? `DialogContent` is already a
  // flex-1 scroll region and `DialogActions` is already a pinned footer, so those
  // dialogs must be left alone — wrapping them would put the footer inside the
  // scroller and it would scroll away with the content.
  //
  // Everyone else passes a plain <Box>/fragment. A flex item with visible overflow
  // resolves `min-height: auto`, so it refuses to shrink, grows past the Paper, and
  // is then CLIPPED by the `overflow: hidden` below (which the rounded glass corners
  // need). MUI's stock Paper avoids this with `overflow-y: auto`; the glass override
  // traded that away and never replaced it, so tall content was unreachable —
  // no scrollbar, no keyboard scroll, just cut off.
  const managesOwnScrolling = Children.toArray(children).some(
    (child) => {
      if (!isValidElement(child)) return false;
      const t = child.type as { wtDialogChrome?: boolean } | typeof DialogContent | typeof DialogActions;
      return (
        t === DialogContent
        || t === DialogActions
        || (typeof t === 'function' && (t as { wtDialogChrome?: boolean }).wtDialogChrome === true)
      );
    },
  );

  return (
    <>
      <Dialog
        {...rest}
        onClose={guardedOnClose}
        maxWidth={maxWidth}
        fullWidth={fullWidth}
        fullScreen={fullScreen}
        disableEnforceFocus={disableEnforceFocus || pinPromptOpen}
        TransitionComponent={TransitionComponent ?? GlassTransition}
        PaperProps={{
          ...PaperProps,
          sx: [
          // `flat`, not `plain`: Material is an app-wide choice, so it has to
          // reach every kit dialog, not only the ones whose author happened to
          // pass the prop. `glassSx` alone would have turned the frost off and
          // left the glass recipe's tint and highlight behind — close to flat,
          // but not the same sheet the explicitly-plain dialogs render, which
          // is how one setting produced two looks.
          flat
            ? {
                backgroundColor: 'background.paper',
                backgroundImage: 'none',
                backdropFilter: 'none',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: '14px',
                boxShadow: '0 24px 64px -12px rgba(15,23,42,0.28)',
              }
            : glassSx('regular', { mode, disableBlur }),
          {
            fontFamily: T.font.family,
            overflow: 'hidden',
            // Flex column so DialogContent can scroll inside a height-capped Paper
            // (header + footer stay pinned). Breathing room comes from `preset`.
            display: 'flex',
            flexDirection: 'column',
            ...(fullScreen
              ? { borderRadius: 0, maxHeight: '100%' }
              : PRESET_MAX_HEIGHT[preset]),
          },
          ...(PaperProps?.sx ? (Array.isArray(PaperProps.sx) ? PaperProps.sx : [PaperProps.sx]) : []),
          ] as SxProps<Theme>,
        }}
        slotProps={{
          ...slotProps,
          backdrop: {
            ...(slotProps?.backdrop as object),
            sx: {
            backgroundColor: scrim,
            // Dimmed but not smeared in plain mode — the blur is half of what reads as "glass",
            // and leaving it on made the Paper override look like it had not worked.
            //
            // The app-wide Material setting counts as plain here. `glassSx`
            // already drops the frost from the Paper when Material is chosen,
            // but the scrim went on blurring behind it — so picking Material
            // gave a flat sheet over a smeared page, half of each treatment.
            backdropFilter: flat ? 'none' : scrimBlur,
            WebkitBackdropFilter: flat ? 'none' : scrimBlur,
            },
          },
        }}
      >
      {/* flexShrink:0 — the header is chrome; it must not be squeezed to make room
          for a tall body, which is what a default flex item would do. */}
      <DialogDirtyContext.Provider value={dialogDirtyContext}>
        <DialogCloseContext.Provider value={dialogCloseContext}>
          {guardedHeader ? <Box sx={{ flexShrink: 0 }}>{guardedHeader}</Box> : null}
          {managesOwnScrolling ? children : (
            <Box
              sx={{
                flex: '1 1 auto',
                // Required: without it this flex item keeps `min-height: auto` and will not
                // shrink below its content, so overflowY never has anything to scroll.
                minHeight: 0,
                overflowY: 'auto',
                // Keep a wheel/trackpad gesture that reaches the end of the dialog from
                // continuing on to scroll the page behind the scrim.
                overscrollBehavior: 'contain',
              }}
            >
              {children}
            </Box>
          )}
        </DialogCloseContext.Provider>
      </DialogDirtyContext.Provider>
      </Dialog>
      {discardDialog}
    </>
  );
}

// ─── GlassCard: thin-glass card for section / row / tile chrome ───────────────────────────────
export interface GlassCardProps extends GlassSurfaceProps {
  /** Padding + shape preset. */
  preset?: 'section' | 'tile' | 'row';
  /** Adds a hover lift (translateY + shadow). */
  interactive?: boolean;
  /** Tone-colored 4px left keyline (e.g. an enabled indicator). */
  accentEdge?: VividTone | false;
}

const PRESET_SX: Record<NonNullable<GlassCardProps['preset']>, SxProps<Theme>> = {
  section: { p: { xs: 1.5, sm: 2 } },
  tile: { p: 1.5 },
  row: { p: 1.5 },
};

export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(function GlassCard(
  { preset = 'section', interactive = false, accentEdge = false, sx, ...rest }, ref,
) {
  const edge = accentEdge ? T.color.vivid[accentEdge] : undefined;
  // The light hover shadow is blue-grey (rgba(16,24,40,…)) — on a near-black canvas that reads as
  // haze, not lift. Dark uses the near-black elevation from the shared GitHub palette.
  const hoverShadow = useMode() === 'dark' ? GH_DARK.shadowMd : T.shadow.cardHover;
  return (
    <GlassSurface
      ref={ref}
      variant="thin"
      sx={[
        PRESET_SX[preset],
        edge ? { borderLeft: `4px solid ${edge}` } : null,
        interactive
          ? {
              transition: `transform .15s ${MRD_EASE}, box-shadow .15s ease`,
              '&:hover': { transform: 'translateY(-2px)', boxShadow: hoverShadow },
            }
          : null,
        ...(Array.isArray(sx) ? sx : [sx]),
      ] as SxProps<Theme>}
      {...rest}
    />
  );
});
