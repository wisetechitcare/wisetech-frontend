import { ClipboardEvent, KeyboardEvent, useState } from 'react';
import { Circle, Plus, Square, X } from 'lucide-react';

import { Input } from '@/ds/ui/input';
import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';

import { newId } from './values';

export interface Choice {
  id: string;
  text: string;
}

interface ChoiceListProps {
  choices: Choice[];
  /** Pick-many shows boxes, pick-one shows circles. */
  many: boolean;
  error?: string;
  onChange: (choices: Choice[]) => void;
}

export const newChoice = (text = ''): Choice => ({ id: newId(), text });

/** One row per option, as in Google Forms: Enter adds the next, a pasted list becomes rows. */
export function ChoiceList({ choices, many, error, onChange }: ChoiceListProps) {
  const [focusId, setFocusId] = useState<string>('');
  const Mark = many ? Square : Circle;

  const insert = (at: number, added: Choice[]) => {
    onChange([...choices.slice(0, at), ...added, ...choices.slice(at)]);
    setFocusId(added[added.length - 1].id);
  };

  const remove = (at: number) => {
    onChange(choices.filter((_, i) => i !== at));
    setFocusId(choices[at - 1]?.id ?? '');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>, at: number) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      insert(at + 1, [newChoice()]);
    }
    if (event.key === 'Backspace' && !choices[at].text && choices.length > 1) {
      event.preventDefault();
      remove(at);
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>, at: number) => {
    const lines = event.clipboardData.getData('text').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    const added = lines.map(newChoice);
    onChange([...choices.slice(0, at), ...added, ...choices.slice(choices[at].text ? at : at + 1)]);
    setFocusId(added[added.length - 1].id);
  };

  return (
    <div className="space-y-2">
      {choices.map((choice, i) => (
        <div key={choice.id} className="flex items-center gap-2">
          <Mark aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <Input
            aria-label={`Option ${i + 1}`}
            placeholder={`Option ${i + 1}`}
            autoFocus={choice.id === focusId}
            value={choice.text}
            onChange={(e) => onChange(choices.map((c) => (c.id === choice.id ? { ...c, text: e.target.value } : c)))}
            onKeyDown={(e) => onKeyDown(e, i)}
            onPaste={(e) => onPaste(e, i)}
          />
          <IconButton size={ButtonSize.SM} icon={<X />} label={`Remove option ${i + 1}`} disabled={choices.length === 1} onClick={() => remove(i)} />
        </div>
      ))}
      <Button type="button" variant={ButtonVariant.GHOST} size={ButtonSize.SM} startIcon={<Plus />}
        onClick={() => insert(choices.length, [newChoice()])}>Add option</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
