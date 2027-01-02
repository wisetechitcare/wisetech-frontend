import { lazy, Suspense, useState } from 'react';
import { Cake, X } from 'lucide-react';
import { useSelector } from 'react-redux';

import Button from '@/components/common/button/Button';
import IconButton from '@/components/common/button/IconButton';
import { IconBox } from '@/ds/patterns/icon-box';
import { Avatar, AvatarFallback } from '@/ds/ui/avatar';
import { Badge } from '@/ds/ui/badge';
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/ds/ui/item';
import { Popover, PopoverTitle } from '@/ds/ui/popover';

import { ButtonSize, ButtonVariant } from '@/components/common/button/button-variants';
import { cn } from '@/lib/utils';
import type { RootState } from '@redux/store';

const BirthdayCardDialog = lazy(() => import('@/app/pages/employee/components/birthdaycard/BirthdayCardDialog'));

export interface BirthdayPerson {
    id: string;
    firstName: string;
    lastName: string;
}

export enum BirthdayPlacement {
    HEADER = 'header',
    STRIP = 'strip',
}

interface BirthdayBannerProps {
    people: BirthdayPerson[];
    placement: BirthdayPlacement;
}

const DISMISSED_KEY = 'birthday-strip-dismissed-on';
const FESTIVE_CLASSES = 'border-tone-rose/20 bg-linear-to-r from-tone-rose-soft to-tone-amber-soft';

// ItemMedia nudges itself down 2px beside a description; the same variant is needed to undo it.
const CENTERED_MEDIA = 'group-has-data-[slot=item-description]/item:translate-y-0 group-has-data-[slot=item-description]/item:self-center';

const fullName = (p: BirthdayPerson): string => `${p.firstName} ${p.lastName}`.replace(/\s+/g, ' ').trim();

/** "Ayyan Hodekar", "Ayyan Hodekar & Priya Shah", "Ayyan Hodekar, Priya Shah & Raj Kumar". */
const joinNames = (people: BirthdayPerson[]): string => {
    const names = people.map(fullName);
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}` : names[0] ?? '';
};

const todayKey = (): string => new Date().toDateString();

const isDismissedToday = (): boolean => {
    try {
        return localStorage.getItem(DISMISSED_KEY) === todayKey();
    } catch {
        return false;
    }
};

/**
 * Today's birthdays. In the top bar: the full greeting where there is room (2xl), otherwise a round
 * button like the bell that lists the names on click. Phones also get a dismissible card under the bar;
 * once it is hidden, the button still shows whose birthday it is.
 * An admin can open each person's birthday card.
 */
export function BirthdayBanner({ people, placement }: BirthdayBannerProps) {
    const isAdmin = useSelector((state: RootState) => Boolean(state?.auth?.currentUser?.isAdmin));
    const [cardFor, setCardFor] = useState<BirthdayPerson | null>(null);
    const [isDismissed, setIsDismissed] = useState<boolean>(isDismissedToday);
    const [isListOpen, setIsListOpen] = useState<boolean>(false);

    if (!people.length) return null;
    const names = joinNames(people);

    const dismiss = () => {
        setIsDismissed(true);
        try {
            localStorage.setItem(DISMISSED_KEY, todayKey());
        } catch {
            // Storage blocked: it stays hidden until the page reloads.
        }
    };

    const cardDialog = cardFor && (
        <Suspense fallback={null}>
            <BirthdayCardDialog
                open
                kind="employee"
                personId={cardFor.id}
                personName={fullName(cardFor)}
                onClose={() => setCardFor(null)}
            />
        </Suspense>
    );

    if (placement === BirthdayPlacement.HEADER) {
        const openCard = (person: BirthdayPerson) => {
            setIsListOpen(false);
            setCardFor(person);
        };
        const list = (
            <>
                <PopoverTitle>Happy birthday 🎉</PopoverTitle>
                <ItemGroup className="gap-1">
                    {people.map((person) => (
                        <Item key={person.id} role="listitem" size="xs" className="flex-nowrap px-0 py-1">
                            <ItemMedia>
                                <Avatar>
                                    <AvatarFallback name={fullName(person)} className="bg-tone-rose-soft text-tone-rose-foreground" />
                                </Avatar>
                            </ItemMedia>
                            <ItemContent className="min-w-0">
                                <ItemTitle className="font-semibold">{fullName(person)}</ItemTitle>
                            </ItemContent>
                            {isAdmin && (
                                <ItemActions>
                                    <Button size={ButtonSize.SM} variant={ButtonVariant.OUTLINE} onClick={() => openCard(person)}>
                                        Card
                                    </Button>
                                </ItemActions>
                            )}
                        </Item>
                    ))}
                </ItemGroup>
            </>
        );

        return (
            <div className="me-2.5 flex items-center lg:me-4 2xl:me-5">
                {/* Wide screens: the whole greeting. It never wraps; a long name ends in an ellipsis. */}
                <Item
                    role="status"
                    variant="outline"
                    size="xs"
                    title={`Happy birthday, ${names}`}
                    className={cn('hidden w-auto max-w-sm flex-nowrap rounded-full py-1 ps-1 pe-4 whitespace-nowrap 2xl:flex', FESTIVE_CLASSES)}
                >
                    <ItemMedia>
                        <IconBox icon={<Cake />} tone="rose" size="sm" className="rounded-full" />
                    </ItemMedia>
                    {/* One line of text, so the greeting and the name share a baseline. */}
                    <ItemContent className="min-w-0">
                        <p className="m-0 truncate text-sm leading-snug font-semibold">
                            <span className="font-normal text-tone-rose-foreground">Happy birthday,</span> {names}
                        </p>
                    </ItemContent>
                </Item>

                {/* Narrower screens: a round button like the bell beside it; the names open on click. */}
                <div className="2xl:hidden">
                    <Popover content={list} open={isListOpen} onOpenChange={setIsListOpen} align="end" className="w-64 gap-3">
                        <IconButton
                            variant={ButtonVariant.OUTLINE}
                            label={`Happy birthday, ${names}`}
                            className="relative text-tone-rose-strong"
                            icon={
                                <>
                                    <Cake />
                                    {people.length > 1 && (
                                        <Badge variant="rose" className="pointer-events-none absolute -top-1.5 -right-1.5 min-w-5 px-1 tabular-nums">
                                            {people.length}
                                        </Badge>
                                    )}
                                </>
                            }
                        />
                    </Popover>
                </div>
                {cardDialog}
            </div>
        );
    }

    if (isDismissed) return null;

    return (
        <div className="px-3 py-2.5">
            <Item role="status" variant="outline" size="sm" className={cn('flex-nowrap shadow-sm', FESTIVE_CLASSES)}>
                <ItemMedia className={CENTERED_MEDIA}>
                    <IconBox icon={<Cake />} tone="rose" size="sm" />
                </ItemMedia>
                <ItemContent className="min-w-0 gap-0">
                    <ItemDescription className="m-0 text-2xs font-semibold tracking-wide text-tone-rose-foreground uppercase">
                        Happy birthday 🎉
                    </ItemDescription>
                    <ItemTitle className="line-clamp-2 font-semibold">{names}</ItemTitle>
                </ItemContent>
                <ItemActions className="gap-1">
                    {isAdmin && people.length === 1 && (
                        <Button size={ButtonSize.XS} variant={ButtonVariant.OUTLINE} onClick={() => setCardFor(people[0])}>
                            Card
                        </Button>
                    )}
                    <IconButton icon={<X />} label="Hide for today" size={ButtonSize.XS} onClick={dismiss} />
                </ItemActions>
            </Item>
            {cardDialog}
        </div>
    );
}
