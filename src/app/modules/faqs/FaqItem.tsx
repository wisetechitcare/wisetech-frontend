import { ArrowRight, Pencil, Trash2 } from 'lucide-react';
import type { CSSProperties } from 'react';

import IconButton from '@/components/common/button/IconButton';
import { AccordionContent, AccordionHeader, AccordionItem, AccordionTrigger } from '@/ds/ui/accordion';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { DANGER_TINT } from '@/lib/constants/common';
import type { Faq } from './types';

const ANSWER_TEXT: CSSProperties = { margin: 0, fontSize: 13.5, lineHeight: 1.65 };
const MATCH_MARK: CSSProperties = {
    padding: '0 2px',
    borderRadius: 3,
    color: 'inherit',
    backgroundColor: 'color-mix(in oklch, var(--warning) 45%, transparent)',
};
const BULLET_PATTERN = /^[-*•]|^\d+[.)]/;

function splitAnswer(answer: string) {
    const lines = answer.split('\n').map((line) => line.trim()).filter(Boolean);
    const bulleted = lines.length > 1 && lines.some((line) => BULLET_PATTERN.test(line));
    return {
        bulleted,
        lines: bulleted ? lines.map((line) => line.replace(/^[-*•]\s*/, '').replace(/^\d+[.)]\s*/, '')) : lines,
    };
}

interface HighlightedProps {
    text: string;
    needle?: string;
}

function Highlighted({ text, needle }: HighlightedProps) {
    const term = needle?.trim();
    if (!term) return <>{text}</>;

    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'ig'));
    if (parts.length === 1) return <>{text}</>;

    const lower = term.toLowerCase();
    return (
        <>
            {parts.map((part, index) =>
                part.toLowerCase() === lower ? (
                    <mark key={index} style={MATCH_MARK}>
                        {part}
                    </mark>
                ) : (
                    <span key={index}>{part}</span>
                ),
            )}
        </>
    );
}

interface FaqItemProps {
    faq: Faq;
    highlight?: string;
    onEdit?: (faq: Faq) => void;
    onDelete?: (faq: Faq) => void;
}

export function FaqItem({ faq, highlight, onEdit, onDelete }: FaqItemProps) {
    const answer = splitAnswer(faq.answer);
    const showActions = Boolean(onEdit || onDelete);

    return (
        <AccordionItem
            value={faq.id}
            className="group/faq px-2.5 py-2 transition-colors duration-150 not-last:border-b-0 hover:bg-muted data-open:bg-transparent data-open:hover:bg-muted"
            style={{ borderRadius: 12 }}
        >
            <AccordionHeader className="items-start gap-2">
                <AccordionTrigger
                    hideIcon
                    className="items-start justify-start gap-2.5 border-0 p-0 leading-normal hover:no-underline"
                >
                    <ArrowRight
                        aria-hidden
                        className="mt-1 size-3.25 shrink-0 text-muted-foreground transition-transform duration-200 group-aria-expanded/accordion-trigger:rotate-90"
                    />
                    <span className="text-sm leading-normal font-semibold text-foreground">
                        <Highlighted text={faq.question} needle={highlight} />
                    </span>
                </AccordionTrigger>

                {showActions && (
                    <div className="flex shrink-0 gap-1 opacity-0 transition-opacity duration-150 group-focus-within/faq:opacity-100 group-hover/faq:opacity-100 pointer-coarse:opacity-100">
                        {onEdit && (
                            <IconButton
                                variant={ButtonVariant.TINTED}
                                size={ButtonSize.SM}
                                icon={<Pencil aria-hidden />}
                                label="Edit question"
                                tooltip
                                onClick={() => onEdit(faq)}
                            />
                        )}
                        {onDelete && (
                            <IconButton
                                variant={ButtonVariant.TINTED}
                                size={ButtonSize.SM}
                                icon={<Trash2 aria-hidden />}
                                label="Delete question"
                                tooltip
                                style={DANGER_TINT}
                                onClick={() => onDelete(faq)}
                            />
                        )}
                    </div>
                )}
            </AccordionHeader>

            <AccordionContent className="p-0 leading-normal">
                <div className="pt-2 pr-2 pl-6.5 text-muted-foreground">
                    {answer.bulleted ? (
                        <ul className="flex flex-col gap-1" style={{ margin: 0, paddingLeft: 20 }}>
                            {answer.lines.map((line, index) => (
                                <li key={index} style={ANSWER_TEXT}>
                                    <Highlighted text={line} needle={highlight} />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {answer.lines.map((line, index) => (
                                <p key={index} style={ANSWER_TEXT}>
                                    <Highlighted text={line} needle={highlight} />
                                </p>
                            ))}
                        </div>
                    )}
                </div>
            </AccordionContent>
        </AccordionItem>
    );
}
