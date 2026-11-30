import { useRef, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/ds/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/ds/ui/radio-group';
import { Label } from '@/ds/ui/label';
import { Button } from '@/ds/ui/button';

/** Which occurrences of a repeating meeting an action reaches (mirrors utils/meetingSeries). */
export type SeriesScope = 'THIS' | 'FOLLOWING' | 'ALL';

const OPTIONS: Array<{ value: SeriesScope; label: string }> = [
    { value: 'THIS', label: 'This event' },
    { value: 'FOLLOWING', label: 'All events' },
];

/**
 * Before editing, cancelling or deleting a repeating meeting: this one, or all events (from here on;
 * past occurrences are never changed, so "all" means this one and every one after it).
 * `ask()` resolves with the scope, or null when the person backs out. Render `dialog` once.
 * A changed repeat rule can't apply to one event alone, so `allowThis: false` hides it.
 */
export function useSeriesScope(): {
    ask: (opts: { title: string; allowThis?: boolean }) => Promise<SeriesScope | null>;
    dialog: ReactNode;
} {
    const [state, setState] = useState<{ title: string; allowThis: boolean } | null>(null);
    const [choice, setChoice] = useState<SeriesScope>('THIS');
    const resolver = useRef<(s: SeriesScope | null) => void>(() => undefined);

    const close = (result: SeriesScope | null) => {
        setState(null);
        resolver.current(result);
    };

    const ask = (opts: { title: string; allowThis?: boolean }) => {
        const allowThis = opts.allowThis !== false;
        // Only one option left (a changed repeat can't apply to one event): nothing to ask.
        if (!allowThis) return Promise.resolve<SeriesScope | null>('FOLLOWING');
        setChoice(allowThis ? 'THIS' : 'FOLLOWING');
        setState({ title: opts.title, allowThis });
        return new Promise<SeriesScope | null>((resolve) => { resolver.current = resolve; });
    };

    const dialog = (
        <Dialog open={!!state} onOpenChange={(open) => { if (!open) close(null); }}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader>
                    <DialogTitle className="pr-10">{state?.title}</DialogTitle>
                </DialogHeader>
                <RadioGroup value={choice} onValueChange={(v) => setChoice(v as SeriesScope)} className="grid gap-3 py-2">
                    {OPTIONS.filter((o) => state?.allowThis || o.value !== 'THIS').map((o) => (
                        <div key={o.value} className="flex items-center gap-3">
                            <RadioGroupItem value={o.value} id={`series-scope-${o.value}`} />
                            <Label htmlFor={`series-scope-${o.value}`} className="text-sm">{o.label}</Label>
                        </div>
                    ))}
                </RadioGroup>
                <DialogFooter>
                    <Button variant="outline" size="lg" className="h-11" onClick={() => close(null)}>Cancel</Button>
                    <Button size="lg" className="h-11" onClick={() => close(choice)}>OK</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    return { ask, dialog };
}
