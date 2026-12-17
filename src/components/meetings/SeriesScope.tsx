import { useRef, useState, type ReactNode } from 'react';

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/ds/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/ds/ui/radio-group';
import { Label } from '@/ds/ui/label';
import Button from '@/components/common/button/Button';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

/** Which events of a repeating meeting an action reaches, as the server names them. */
export enum SeriesScope {
    THIS = 'THIS',
    FOLLOWING = 'FOLLOWING',
    ALL = 'ALL',
}

const OPTIONS: Array<{ value: SeriesScope; label: string }> = [
    { value: SeriesScope.THIS, label: 'This event' },
    { value: SeriesScope.FOLLOWING, label: 'All events' },
];

/**
 * Asks whether to change this event or all from here on; past ones never change. `ask()` answers null when the
 * person backs out. Pass `allowThis: false` for a changed repeat rule, which can't apply to one event.
 */
export function useSeriesScope(): {
    ask: (opts: { title: string; allowThis?: boolean }) => Promise<SeriesScope | null>;
    dialog: ReactNode;
} {
    const [state, setState] = useState<{ title: string; allowThis: boolean } | null>(null);
    const [choice, setChoice] = useState<SeriesScope>(SeriesScope.THIS);
    const resolver = useRef<(s: SeriesScope | null) => void>(() => undefined);

    const close = (result: SeriesScope | null) => {
        setState(null);
        resolver.current(result);
    };

    const ask = (opts: { title: string; allowThis?: boolean }) => {
        const allowThis = opts.allowThis !== false;
        if (!allowThis) return Promise.resolve<SeriesScope | null>(SeriesScope.FOLLOWING);
        setChoice(allowThis ? SeriesScope.THIS : SeriesScope.FOLLOWING);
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
                    {OPTIONS.filter((o) => state?.allowThis || o.value !== SeriesScope.THIS).map((o) => (
                        <div key={o.value} className="flex items-center gap-3">
                            <RadioGroupItem value={o.value} id={`series-scope-${o.value}`} />
                            <Label htmlFor={`series-scope-${o.value}`} className="text-sm">{o.label}</Label>
                        </div>
                    ))}
                </RadioGroup>
                <DialogFooter>
                    <Button variant={ButtonVariant.OUTLINE} size={ButtonSize.LG} onClick={() => close(null)}>Cancel</Button>
                    <Button size={ButtonSize.LG} onClick={() => close(choice)}>OK</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    return { ask, dialog };
}
