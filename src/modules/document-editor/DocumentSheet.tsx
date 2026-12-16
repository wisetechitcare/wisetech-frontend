import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/ds/lib/utils";
import { PAPER_SIZES, type PaperSize } from "@services/documents";
import { EDIT_BLUE } from "./theme";
import type { PreviewToggle } from "./types";

/** Resolves once the image has loaded or failed. */
const settled = (img: HTMLImageElement) => new Promise((done) => {
  img.addEventListener("load", done, { once: true });
  img.addEventListener("error", done, { once: true });
});

/**
 * The live A4 document surface.
 *
 * It renders the HTML the SERVER produced from the stored template — the same
 * string the PDF pipeline prints. There is no React re-implementation of the
 * layout here, which is what makes "the preview is identical to the PDF" a
 * structural fact instead of a maintenance promise.
 *
 * Live editing works by patching, not re-rendering: the server wrapped every
 * editable merge field in `<span data-field="…">`, so a keystroke writes
 * `textContent` on those nodes. Two consequences worth stating:
 *
 *   1. No client-side merge engine exists, so it cannot drift from the server's.
 *   2. Typed text is never parsed as markup — `textContent` cannot inject HTML —
 *      so the preview stays safe even though the surrounding document is injected.
 *
 * The sheet is a fixed 210mm wide and scaled to fit its column, so it is the real
 * page geometry at every zoom level rather than a responsive approximation.
 */


export interface DocumentSheetProps {
  /** Server-rendered HTML for the current version, `<style>` block included. */
  html: string;
  /** Current editable values. Changes are patched into the DOM, not re-rendered. */
  editable: Record<string, string>;
  /** null = fit to the container width. */
  zoom?: number | null;
  /** Fires when a field is patched, so the caller can flash the affected row. */
  onFieldPatched?: (field: string) => void;
  /** Paper the page is laid out on. The server's stylesheet sizes the sheet via `paper-<key>`. */
  paper?: PaperSize;
  /**
   * Set = the tinted fields are typed into directly on the page. Each keystroke
   * reports the field's plain text; the value then flows back through `editable`
   * like any other edit, so every other copy of the field updates too.
   */
  onFieldEdit?: (field: string, value: string) => void;
  /** Fires when the caret leaves a field (blur / Enter) — the moment a linked value is worked out. */
  onFieldCommit?: (field: string) => void;
  /** Fields that may span lines (Enter inserts a line break); the rest stay one line. */
  multilineFields?: readonly string[];
  /** Required fields — painted red while empty, so the page shows what is missing. */
  requiredFields?: readonly string[];
  /**
   * The server's page-layout script (the same one its PDF renderer runs). Cuts the document into A4 pages: content that
   * no longer fits flows on to a new page, with the header and footer repeated.
   */
  paginator?: string;
  /** Parts of the page that follow a Yes/No field at once, before the server re-renders. */
  previewToggles?: readonly PreviewToggle[];
  /** Hover text for a field typed on the page; undefined = "Click to edit". */
  fieldTitle?: (field: string) => string | undefined;
  /** Grey hint inside an empty field typed on the page; undefined = "Click to add". Gone once the field is clicked. */
  fieldPlaceholder?: (field: string) => string | undefined;
  /** A finished (published) page: no tint, outline or "Click to add" on the merge fields — it reads like the paper. */
  readOnly?: boolean;
}

const NONE: readonly string[] = [];
const NO_TOGGLES: readonly PreviewToggle[] = [];

/** Focus `node` with the caret `offset` characters into its text (end of the text when it is shorter). */
const placeCaret = (node: HTMLElement, offset: number) => {
  node.focus({ preventScroll: true });
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let left = offset;
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const length = text.textContent?.length ?? 0;
    if (left <= length) {
      range.setStart(text, left);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      return;
    }
    left -= length;
  }
  range.selectNodeContents(node);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
};

const DocumentSheet: React.FC<DocumentSheetProps> = ({
  html, editable, zoom = null, onFieldPatched, paper = "a4", onFieldEdit, onFieldCommit, multilineFields = NONE, requiredFields = NONE, paginator,
  previewToggles = NO_TOGGLES, fieldTitle, fieldPlaceholder, readOnly = false,
}) => {
  const commitRef = useRef(onFieldCommit);
  commitRef.current = onFieldCommit;
  const frameRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const [height, setHeight] = useState(0);
  // Bumped to lay the page out again from scratch (the caret left a field, web fonts arrived).
  const [relayout, setRelayout] = useState(0);

  // Page width in CSS pixels at 96dpi. The sheet itself is sized in mm/in.
  const pagePx = PAPER_SIZES.find((p) => p.key === paper)?.px ?? 794;
  // Fit = the whole width on any screen, never cut off at the side; the zoom levels are there for reading the detail.
  const scale = zoom ?? fitScale;

  // Fit-to-width. ResizeObserver rather than a window listener, because the panel
  // resizes when the left drawer opens without the window changing at all.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    // The room INSIDE the frame's padding: measuring the whole frame left the page a few pixels too wide at Fit.
    const measure = () => {
      const style = getComputedStyle(frame);
      const room = frame.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      // Hidden (a phone showing Settings) there is no room to measure: keep the last scale.
      if (room > 0) setFitScale(Math.min(1, room / pagePx));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [pagePx]);

  // The server's page-layout script (the one its PDF renderer runs too), compiled once.
  const paginate = useMemo(
    () => (paginator ? (new Function("root", paginator) as (root: HTMLElement) => void) : null),
    [paginator],
  );

  const editRef = useRef(onFieldEdit);
  editRef.current = onFieldEdit;
  const enabled = !!onFieldEdit;

  /** The editable values, written into the page's tinted fields. */
  const patchValues = (root: HTMLElement) => {
    for (const toggle of previewToggles) {
      const off = editable[toggle.field] === "No";
      root.querySelectorAll<HTMLElement>(toggle.selector).forEach((node) => {
        if (toggle.hide === "display") node.style.display = off ? "none" : "";
        else node.style.visibility = off ? "hidden" : "";
      });
    }
    for (const [field, value] of Object.entries(editable)) {
      const nodes = root.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(field)}"]`);
      if (!nodes.length) continue;
      nodes.forEach((node) => {
        // textContent, never innerHTML: typed text is text, at every zoom level.
        // The node being typed into already shows its text — rewriting it would
        // throw the caret back to the start.
        if (node === document.activeElement) return;
        if (node.textContent !== value) node.textContent = value;
      });
      onFieldPatched?.(field);
    }
    // Empty required fields: flagged red on the page itself.
    root.querySelectorAll<HTMLElement>("[data-field]").forEach((node) => {
      const field = node.dataset.field ?? "";
      node.classList.toggle("ed-missing", requiredFields.includes(field) && !String(editable[field] ?? "").trim());
    });
  };

  // In-place editing. `plaintext-only` keeps pasted formatting out, and the value is
  // read back as text — the server re-escapes it on render either way.
  const arm = (root: HTMLElement) => {
    root.querySelectorAll<HTMLElement>("[data-field]").forEach((node) => {
      node.contentEditable = enabled ? "plaintext-only" : "false";
      // No spell-check squiggles: names, addresses and codes are not dictionary words, and the marks print over the page.
      node.spellcheck = false;
      if (enabled) node.title = fieldTitle?.(node.dataset.field ?? "") ?? "Click to edit";
      else node.removeAttribute("title");
      const placeholder = enabled ? fieldPlaceholder?.(node.dataset.field ?? "") : undefined;
      if (placeholder) node.dataset.placeholder = placeholder;
      else delete node.dataset.placeholder;
    });
    // A part the template lets the user take off the page gets a remove button. Added here, so it never prints.
    if (enabled) root.querySelectorAll<HTMLElement>("[data-remove-field]").forEach((node) => {
      const field = node.dataset.removeField;
      if (!field) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "doc-remove";
      button.textContent = "×";
      button.title = "Remove from this document";
      button.setAttribute("aria-label", `Remove ${node.textContent?.trim()}`);
      button.onclick = () => editRef.current?.(field, "No");
      node.append(button);
    });
  };

  // Lay the document out: fresh HTML, the values written in, then cut into A4 pages (page-fitting content flows on to
  // the next page with the header and footer repeated). The layout depends on the text, so it is redone whenever the
  // values change — except while the caret is inside the page, where only the text is patched (rebuilding the page
  // would take the caret away) and the layout is redone when it leaves.
  const laidOut = useRef<{ html: string; paper: string; paginate: unknown; enabled: boolean; relayout: number } | null>(null);
  const rebuilding = useRef(false);
  // A rebuild while the mouse is held on the page would replace the field under it mid-click: the click then finishes
  // on a detached node and needs repeating. It waits for the release instead (`held` / `heldRebuild`).
  const held = useRef(false);
  const heldRebuild = useRef(false);
  // The parent passes a fresh array each render; compare by content so a re-render alone never rebuilds the page.
  const requiredKey = requiredFields.join("|");
  const awaited = useRef(new Set<string>());
  useLayoutEffect(() => {
    const root = sheetRef.current;
    if (!root) return;
    const last = laidOut.current;
    const sameShape = !!last && last.html === html && last.paper === paper && last.paginate === paginate
      && last.enabled === enabled && last.relayout === relayout;
    if (sameShape && root.contains(document.activeElement)) {
      patchValues(root);
    } else if (held.current && last) {
      heldRebuild.current = true;
    } else {
      // Typing: remember which field (and which copy of it) holds the caret and where, so the rebuilt page gives it back.
      const active = document.activeElement as HTMLElement | null;
      const field = active && root.contains(active) ? active.dataset.field : undefined;
      let copy = 0;
      let caret = 0;
      if (field && active) {
        copy = [...root.querySelectorAll(`[data-field="${CSS.escape(field)}"]`)].indexOf(active);
        const selection = window.getSelection();
        if (selection?.rangeCount) {
          const range = selection.getRangeAt(0);
          const before = range.cloneRange();
          before.selectNodeContents(active);
          before.setEnd(range.endContainer, range.endOffset);
          caret = before.toString().length;
        }
      }
      // Replacing the page drops the field that has the caret; the browser reports that as the field losing focus.
      // That is OUR rebuild, not the user leaving — `rebuilding` tells the focus-out handler to ignore it (otherwise
      // it would ask for another layout, which drops the field again: an endless loop that froze the tab).
      rebuilding.current = true;
      try {
        root.innerHTML = html;
        patchValues(root);
        arm(root);
        try { paginate?.(root); } catch { /* an unpaginated page is still a readable page */ }
        laidOut.current = { html, paper, paginate, enabled, relayout };
        // A photo still loading was laid out with no height and spills over the page once it arrives: lay out again
        // then. Listened to here, in the layout's own task, so a load landing before an effect could run is not
        // missed; once per photo, so one the browser will not cache cannot loop.
        const late = [...root.querySelectorAll("img")].filter((img) => !img.complete && !awaited.current.has(img.src));
        late.forEach((img) => awaited.current.add(img.src));
        if (late.length) void Promise.all(late.map(settled)).then(() => setRelayout((n) => n + 1));
        if (field) {
          const copies = root.querySelectorAll<HTMLElement>(`[data-field="${CSS.escape(field)}"]`);
          const target = copies[Math.max(0, copy)] ?? copies[copies.length - 1];
          if (target) placeCaret(target, caret);
        }
      } finally {
        rebuilding.current = false;
      }
    }
    // A document can be several sheets: the wrapper carries first top to last bottom.
    // getBoundingClientRect is the VISUAL box: it includes every ancestor's transform too (a dialog's opening zoom),
    // so it is brought back to the wrapper's units by the page's own width — else the frame scrolls by the difference.
    const sheets = [...root.querySelectorAll<HTMLElement>(".sheet")].filter((el) => el.style.display !== "none");
    if (!sheets.length) return;
    const top = sheets[0].getBoundingClientRect().top;
    const units = (pagePx * scale) / (root.getBoundingClientRect().width || pagePx * scale);
    setHeight((sheets[sheets.length - 1].getBoundingClientRect().bottom - top) * units);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, paper, paginate, enabled, relayout, scale, editable, onFieldPatched, requiredKey]);

  // Web fonts arrive after the first layout and change every text height: lay out again once they are in.
  // `ready` alone misses the page's own font: its @import only starts loading once the HTML is in, which can be after
  // `ready` resolved — the text then grew taller and spilled past the page instead of flowing on to the next one.
  // Only a face not seen before counts: every rebuild re-inserts that @import, which "loads" the cached face again —
  // relaying out on that would rebuild, re-insert, reload… an endless loop that flickers the field being typed in.
  useEffect(() => {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (!fonts) return;
    let live = true;
    const key = (f: FontFace) => `${f.family}|${f.weight}|${f.style}`;
    const seen = new Set<string>();
    fonts.forEach((f) => { if (f.status === "loaded") seen.add(key(f)); });
    const onLoaded = (event: Event) => {
      const fresh = ((event as FontFaceSetLoadEvent).fontfaces ?? []).filter((f) => !seen.has(key(f)));
      if (!fresh.length || !live) return;
      fresh.forEach((f) => seen.add(key(f)));
      setRelayout((n) => n + 1);
    };
    fonts.ready.then(() => { if (live) setRelayout((n) => n + 1); });
    fonts.addEventListener("loadingdone", onLoaded);
    return () => { live = false; fonts.removeEventListener("loadingdone", onLoaded); };
  }, []);

  useEffect(() => {
    const root = sheetRef.current;
    if (!root || !enabled) return;
    const fieldOf = (target: EventTarget | null) =>
      (target as HTMLElement | null)?.closest?.<HTMLElement>("[data-field]") ?? null;
    // The page is laid out again a moment after typing pauses, so text that grows past the page flows on to the next
    // one while it is typed (the caret stays where it is) — the signature is never pushed into the footer.
    let pause: ReturnType<typeof setTimeout> | undefined;
    const onInput = (event: Event) => {
      const node = fieldOf(event.target);
      if (node?.dataset.field) editRef.current?.(node.dataset.field, node.innerText.replace(/\n$/, ""));
      clearTimeout(pause);
      pause = setTimeout(() => setRelayout((n) => n + 1), 350);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const node = fieldOf(event.target);
      if (event.key === "Enter" && node && !multilineFields.includes(node.dataset.field ?? "")) {
        event.preventDefault();
        node.blur();
      }
    };
    const onFocusOut = (event: FocusEvent) => {
      // A field removed by our own rebuild (now or reported a moment later) is not the user leaving it.
      if (rebuilding.current || !(event.target instanceof Node && event.target.isConnected)) return;
      const field = fieldOf(event.target)?.dataset.field;
      if (field) commitRef.current?.(field);
      // Moving to another field of the page keeps the page as it is (rebuilding it would drop that click);
      // leaving the page altogether is the moment to lay it out again, now that the text may have grown.
      if (!(event.relatedTarget instanceof Node && root.contains(event.relatedTarget))) setRelayout((n) => n + 1);
    };
    // A click on an empty field lands on its "Click to add" hint, which is drawn by CSS and is not text: the browser
    // focuses the field but leaves the caret wherever it was (another field), so typing went nowhere until a second
    // click. Once the click settles, a focused field without the caret gets it.
    const onFocusIn = (event: FocusEvent) => {
      const node = fieldOf(event.target);
      if (!node) return;
      requestAnimationFrame(() => {
        const anchor = window.getSelection()?.anchorNode ?? null;
        if (document.activeElement === node && !node.contains(anchor)) placeCaret(node, node.textContent?.length ?? 0);
      });
    };
    const onPress = () => { held.current = true; };
    // After the release the click has landed on the field it started on; a rebuild held back meanwhile runs now
    // (on the next task, after mouseup and click) and hands the caret back to that field.
    const onRelease = () => {
      if (!held.current) return;
      held.current = false;
      if (!heldRebuild.current) return;
      heldRebuild.current = false;
      setTimeout(() => setRelayout((n) => n + 1), 0);
    };
    root.addEventListener("input", onInput);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("focusin", onFocusIn);
    root.addEventListener("focusout", onFocusOut);
    root.addEventListener("pointerdown", onPress);
    window.addEventListener("pointerup", onRelease);
    window.addEventListener("pointercancel", onRelease);
    return () => {
      root.removeEventListener("input", onInput);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("focusin", onFocusIn);
      root.removeEventListener("focusout", onFocusOut);
      root.removeEventListener("pointerdown", onPress);
      window.removeEventListener("pointerup", onRelease);
      window.removeEventListener("pointercancel", onRelease);
      clearTimeout(pause);
    };
  }, [enabled, multilineFields]);

  return (
    <div
      ref={frameRef}
      // The page can be wider than the screen: this is the area you pan across, by swipe, trackpad or arrow keys.
      tabIndex={0}
      role="region"
      aria-label="Document page — scroll sideways to see all of it"
      // `overscroll-x-contain`: a sideways swipe at the edge pans the page, it does not trigger the
      // browser's back gesture.
      // The desk colours stay literal rather than becoming tokens. They are not themed UI surface —
      // they are the neutral desk a sheet of white PRINTED paper sits on, chosen per theme so the
      // page's edge stays visible against it. A token would track the tenant's brand and could land
      // on white, erasing that edge.
      className="w-full overflow-x-auto overscroll-x-contain rounded-lg bg-[#e9edf2] p-1 [-webkit-overflow-scrolling:touch] sm:p-3 md:p-5 dark:bg-[#1c2128]"
    >
      {/*
        Centred, not pinned left. The scaled sheet is narrower than the desk at
        every zoom below Fit, and left-aligning it left a dead column the width of
        a second page. `mx: auto` is safe inside the scrolling frame: margin auto
        only claims space that is actually free, so at 125% on a narrow panel it
        resolves to zero and the sheet scrolls instead of being clipped.
      */}
      {/* Runtime geometry (the scaled page box) stays in `style`: these are computed pixel values,
          not design decisions a utility class could carry. */}
      <div className="mx-auto" style={{ height: height || undefined, width: pagePx * scale }}>
        <div
          ref={sheetRef}
          className={cn(
            `paper-${paper}`,
            // Each page's shadow and the gap between pages come from the server stylesheet (paper.ts): it is
            // unlayered, so it outranks any utility here.
            "origin-top-left",
            "[&_.ed]:max-w-full [&_.ed]:[overflow-wrap:anywhere] [&_.ed]:[word-break:break-word]",
            !readOnly && "[&_.ed]:bg-[rgba(95,168,223,0.13)] [&_.ed]:outline-1 [&_.ed]:outline-offset-1 [&_.ed]:outline-dashed [&_.ed]:outline-[rgba(95,168,223,0.55)]",
            enabled && [
              "[&_.ed]:cursor-text [&_.ed]:rounded-[2px] [&_.ed]:transition-[background-color,outline-color] [&_.ed]:duration-[120ms]",
              // Not while focused: hover would otherwise replace the white under the pointer, flickering as it moves.
              "[&_.ed:not(:focus):hover]:bg-[rgba(95,168,223,0.24)]",
              // The printed page is white paper in both themes, so the focused field is literally white with the
              // page's ink — also inside a coloured band (a table heading), whose white text would vanish on it.
              "[&_.ed:focus]:bg-white [&_.ed:focus]:text-[#1D2530] [&_.ed:focus]:outline-2 [&_.ed:focus]:outline-(--edit-blue)",
              // An empty field still needs something to click: a grey hint — its own placeholder, else "Click to add" —
              // that goes away once the field is clicked, so typing starts on a clean field.
              // min-h-lh: once focused the hint is gone, and an empty box would collapse to nothing — no caret.
              "[&_.ed:empty]:inline-block [&_.ed:empty]:min-w-[4em] [&_.ed:empty]:min-h-lh",
              "[&_.ed:empty]:before:font-normal [&_.ed:empty]:before:text-[#9AA7B5] [&_.ed:empty]:before:content-['Click_to_add']",
              "[&_.ed[data-placeholder]:empty]:before:content-[attr(data-placeholder)]",
              "[&_.ed:empty:focus]:before:content-none!",
              // Full cell height: the page is scaled down on a phone, so the target takes all the room it has.
              "[&_[data-remove-field]]:relative [&_.doc-remove]:absolute [&_.doc-remove]:inset-y-0 [&_.doc-remove]:right-0 [&_.doc-remove]:w-8 [&_.doc-remove]:cursor-pointer [&_.doc-remove]:text-lg",
              "[&_.doc-remove]:text-[#9AA7B5] [&_.doc-remove:hover]:text-[#E53E3E] [&_.doc-remove:focus-visible]:text-[#E53E3E] [&_.doc-remove:focus-visible]:outline-2 [&_.doc-remove:focus-visible]:-outline-offset-2 [&_.doc-remove:focus-visible]:outline-(--edit-blue)",
            ],
            "[&_.ed.ed-missing]:bg-[rgba(229,62,62,0.10)] [&_.ed.ed-missing]:outline-1 [&_.ed.ed-missing]:outline-dashed [&_.ed.ed-missing]:outline-[rgba(229,62,62,0.7)]",
            "[&_.ed.ed-missing:empty]:before:text-[#E53E3E] [&_.ed.ed-missing:empty]:before:content-['Required']",
          )}
          style={{ width: pagePx, transform: `scale(${scale})`, "--edit-blue": EDIT_BLUE } as React.CSSProperties}
          // The document's HTML is written in by the layout effect above (the document's own stylesheet ships inside
          // it and is scoped to `.sheet`, so it cannot reach the surrounding ERP chrome). The editable tint above
          // marks which parts this user may change; print/PDF never sees it, because that render happens
          // server-side from the same HTML without these rules.
        />
      </div>
    </div>
  );
};

export default DocumentSheet;
