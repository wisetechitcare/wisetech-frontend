import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/ds/lib/utils';
import { Button, onBrandBarButtonClass, onBrandBarButtonPressedClass } from '@/ds/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/ui/tooltip';

/**
 * The eye toggle — one switch that hides every amount on a screen.
 *
 * The salary module has had this for a while, but the state lived in `SalaryView` and was
 * prop-drilled to each component that renders a figure. That works for two levels; the
 * reimbursement screen is five deep (page → workspace → table → row → cell), and threading a
 * boolean through five signatures to reach a currency span is the kind of change nobody makes
 * twice — so the second screen goes without the feature instead.
 *
 * A context costs one provider at the page root and one hook at each figure. Default is HIDDEN
 * on nothing: a page with no provider renders normally, so adding the provider is opt-in and no
 * existing screen changes behaviour.
 */

interface SensitiveDataCtx {
    /** True when amounts are readable. Defaults to hidden once a provider is present. */
    visible: boolean;
    toggle: () => void;
    /** The class to put on any element carrying a figure. */
    cls: string;
    /** True inside a real provider — lets a nested provider defer to the outer one. */
    provided: boolean;
}

const Ctx = createContext<SensitiveDataCtx>({
    // No provider: nothing is hidden, and `cls` is empty rather than 'visible' so a page that
    // never opted in does not get a transition property on every figure.
    visible: true,
    toggle: () => undefined,
    cls: '',
    provided: false,
});

export function SensitiveDataProvider({
    children,
    defaultVisible = false,
    disabled = false,
}: {
    children: React.ReactNode;
    /** Screens showing one's own data may prefer to open revealed. */
    defaultVisible?: boolean;
    /**
     * Hide nothing, as if there were no provider. For a page-level provider sitting above tabs
     * where only SOME tabs offer the eye: a tab with no switch must not blur figures it gives
     * the reader no way to reveal. The toggle's state is kept while disabled, so returning to
     * an eye tab finds it as it was left.
     */
    disabled?: boolean;
}) {
    const parent = useContext(Ctx);
    const [visible, setVisible] = useState(defaultVisible);
    const toggle = useCallback(() => setVisible((v) => !v), []);

    const value = useMemo<SensitiveDataCtx>(() => (disabled
        // Still a provider (so nested ones keep deferring, and the tree shape never changes
        // between tabs and remounts them) — it just hides nothing.
        ? { visible: true, toggle, cls: '', provided: true }
        : {
            visible,
            toggle,
            cls: visible ? 'sensitive-data-visible' : 'sensitive-data-hidden',
            provided: true,
        }), [visible, toggle, disabled]);

    // Nested inside another provider (e.g. a page whose eye sits in the sticky tab bar):
    // defer to it, so there is ONE switch and it governs every figure below it. A second
    // provider here would shadow the outer one and leave the header eye controlling nothing.
    if (parent.provided) return <>{children}</>;

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Read the toggle. `cls` goes on the element wrapping the figure. */
export const useSensitiveData = () => useContext(Ctx);

/**
 * The eye, for a page's sticky tab bar (`MaterialHeaderTab`'s `headerAction`). A heading-level
 * eye scrolls away, so hiding a figure halfway down meant scrolling back to the top; the bar
 * stays pinned.
 *
 * Same frosted cell as Lock (`onBrandBarButtonClass`). Amounts showing adds an inset ring
 * (`onBrandBarButtonPressedClass`) so the state is not the glyph alone. The label hides on a
 * phone; the tooltip keeps the words. Story: Buttons / Tinted on header.
 */
export function SensitiveDataHeaderToggle() {
    const sensitive = useSensitiveData();
    const label = sensitive.visible ? 'Hide amounts' : 'Show amounts';
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="tinted"
                        size="sm"
                        onClick={sensitive.toggle}
                        aria-pressed={sensitive.visible}
                        aria-label={label}
                        className={cn(onBrandBarButtonClass, sensitive.visible && onBrandBarButtonPressedClass)}
                    />
                }
            >
                {sensitive.visible ? <Eye /> : <EyeOff />}
                <span className="max-sm:sr-only">{label}</span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

/**
 * The eye for a LIGHT surface — the detail page's underline tab bar, where the white-on-blue
 * button above would be invisible.
 *
 * Labelled and outlined, not a bare icon. On a row of text tabs a lone glyph reads as
 * decoration: it does not say it is pressable, and an eye on its own does not say WHAT it
 * reveals. The two states are told apart by more than the glyph — hidden is quiet, showing
 * is filled in the brand tint — so the current state is legible without hunting for the
 * slash across the eye. The label drops on a phone, where the tab row needs the width.
 */
export function SensitiveDataBarToggle() {
    const sensitive = useSensitiveData();
    const label = sensitive.visible ? 'Hide amounts' : 'Show amounts';
    return (
        <Tooltip>
            <TooltipTrigger
                render={
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={sensitive.toggle}
                        aria-pressed={sensitive.visible}
                        aria-label={label}
                        className={cn('shrink-0', sensitive.visible && 'border-primary! bg-primary/10! text-primary!')}
                    />
                }
            >
                {sensitive.visible ? <Eye /> : <EyeOff />}
                <span className="max-sm:sr-only">{label}</span>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

export default SensitiveDataProvider;
