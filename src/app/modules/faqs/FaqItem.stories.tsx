import type { Meta, StoryObj } from '@storybook/react-vite';
import { Fragment } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';

import { Accordion } from '@/ds/ui/accordion';
import { Separator } from '@/ds/ui/separator';
import { FaqItem } from './FaqItem';

import { animationsSettled } from '@/ds/lib/motion';
import type { Faq } from './types';

const LEAVE_FAQS: Faq[] = [
    {
        id: 'sick',
        question: 'What is Sick Leave (SL) and when can it be used?',
        answer: 'Sick leave covers your own illness or a medical appointment.\nApply on the day, or within 2 days of returning.',
    },
    {
        id: 'lwp',
        question: 'What is Unpaid Leave (Leave Without Pay - LWP) and when is it applied?',
        answer: '- Applied once your paid leave runs out\n- Deducted from that month’s salary',
    },
    { id: 'joinee', question: 'Paid Leave for New Joinee?', answer: 'Paid leave builds up from the joining month and can be used after probation.' },
    {
        id: 'policy',
        question: 'Leave Application, Intimation & Penalty Policy',
        answer: 'Apply at least 3 days ahead for planned leave. An absence nobody was told about counts as unpaid leave.',
    },
];

const [FIRST_FAQ] = LEAVE_FAQS;

interface FaqListProps {
    faqs: Faq[];
    highlight?: string;
    onEdit?: (faq: Faq) => void;
    onDelete?: (faq: Faq) => void;
}

function FaqList({ faqs, highlight, onEdit, onDelete }: FaqListProps) {
    return (
        <Accordion multiple className="max-w-3xl overflow-visible rounded-none border-0">
            {faqs.map((faq, index) => (
                <Fragment key={faq.id}>
                    {index > 0 && <Separator />}
                    <FaqItem faq={faq} highlight={highlight} onEdit={onEdit} onDelete={onDelete} />
                </Fragment>
            ))}
        </Accordion>
    );
}

const meta = {
    title: 'Screens/FAQs/Question List',
    component: FaqList,
    args: { faqs: LEAVE_FAQS },
} satisfies Meta<typeof FaqList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Admin: Story = {
    args: { onEdit: fn(), onDelete: fn() },
    play: async ({ args, canvas }) => {
        const [edit] = canvas.getAllByRole('button', { name: 'Edit question' });
        const [remove] = canvas.getAllByRole('button', { name: 'Delete question' });
        const trigger = canvas.getByRole('button', { name: FIRST_FAQ.question });
        await expect(edit).toHaveAttribute('data-variant', 'tinted');
        await expect(remove).toHaveAttribute('data-variant', 'tinted');
        await expect(trigger).not.toContainElement(edit);
        await userEvent.click(edit);
        await expect(args.onEdit).toHaveBeenCalledWith(FIRST_FAQ);
        await userEvent.click(remove);
        await expect(args.onDelete).toHaveBeenCalledWith(FIRST_FAQ);
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(trigger);
        await waitFor(() => expect(canvas.getByText(/medical appointment/)).toBeVisible());
        await animationsSettled();
    },
};

export const Employee: Story = {
    play: async ({ canvas }) => {
        await expect(canvas.queryByRole('button', { name: 'Edit question' })).toBeNull();
        await expect(canvas.queryByRole('button', { name: 'Delete question' })).toBeNull();
    },
};

export const SearchHighlight: Story = {
    args: { highlight: 'leave' },
    play: async ({ canvasElement }) => {
        await expect(canvasElement.querySelectorAll('mark').length).toBeGreaterThan(0);
    },
};
