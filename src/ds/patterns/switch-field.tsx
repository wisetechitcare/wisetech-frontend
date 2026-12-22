import { useId } from 'react';
import { Switch } from '@/ds/ui/switch';

interface SwitchFieldProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
    /** What happens when it is off, or anything else worth knowing before deciding. */
    hint?: string;
    disabled?: boolean;
}

/** A switch with its label and explanation beside it. */
export function SwitchField({ checked, onChange, label, hint, disabled }: SwitchFieldProps) {
    const id = useId();
    return (
        <div className="flex items-start gap-2.5">
            <Switch id={id} size="sm" className="mt-0.5" checked={checked} onCheckedChange={onChange} disabled={disabled} />
            <label htmlFor={id} className="cursor-pointer text-sm select-none">
                {label}
                {hint && <span className="block text-muted-foreground">{hint}</span>}
            </label>
        </div>
    );
}
