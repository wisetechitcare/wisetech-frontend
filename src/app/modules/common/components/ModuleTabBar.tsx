import { ChevronLeft, ChevronRight } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';

import IconButton from '@/components/common/button/IconButton';
import { IconSlot, type IconSource } from '@/ds/ui/dynamic-icon';
import { Tabs, TabsList, TabsTrigger } from '@/ds/ui/tabs';
import { Tooltip } from '@/ds/ui/tooltip';

import { ButtonSize } from '@/components/common/button/button-variants';
import { useIsMobile } from '@/ds/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { measureRowNeeded, pickPhoneTabMode, scrollEdges } from '@/lib/utils/common/tab-bar-layout';
import type { RootState } from '@redux/store';
import { isSectionTabHidden } from '@utils/sectionTabs';
import { T } from './ui/tokens';

export type TabItem = {
    title: string;
    label?: string;
    icon?: IconSource | null;
    component: React.ReactNode;
    badge?: number;
    shortTitle?: string;
};

interface ModuleTabBarProps {
    tabItems: TabItem[];
    activeTab?: number;
    onTabChange?: (index: number) => void;
    aboveContent?: React.ReactNode;
    hideScrollButtons?: boolean;
    headerAction?: React.ReactNode;
    accessSection?: string;
}

const PHONE_QUERY = '(max-width: 599.95px)';
const BAR_CLASS = 'sticky z-99 flex items-center max-shell:top-0 shell:top-(--masthead-height)';
const BAR_STYLE = { background: T.color.brandGradientLeftToRight, '--masthead-height': '74px' } as React.CSSProperties;

const scrollSelectedTabIntoStrip = (list: HTMLElement) => {
    const strip = list.getBoundingClientRect();
    const padding = parseFloat(getComputedStyle(list).paddingLeft);
    const tab = list.querySelector('[aria-selected="true"]')?.getBoundingClientRect();
    if (tab && tab.left < strip.left) list.scrollLeft += tab.left - strip.left - padding;
    else if (tab && tab.right > strip.right) list.scrollLeft += tab.right - strip.right + padding;
};

const ModuleTabBar = ({ tabItems, onTabChange, activeTab, aboveContent, hideScrollButtons, headerAction, accessSection }: ModuleTabBarProps) => {
    const isPhone = useIsMobile(PHONE_QUERY);

    const [value, setValue] = useState<number>(activeTab ?? 0);
    useEffect(() => {
        if (typeof activeTab === 'number') {
            setValue(activeTab);
        }
    }, [activeTab]);

    useSelector((state: RootState) => state.authz?.deniedTabs);
    useSelector((state: RootState) => state.authz?.access);
    const shown = (item: TabItem) => !accessSection || !isSectionTabHidden(accessSection, item.title);
    const shownTabs = tabItems.filter(shown);
    const firstShown = tabItems.findIndex(shown);
    const selectedIsHidden = !!tabItems[value] && !shown(tabItems[value]);
    useEffect(() => {
        if (!selectedIsHidden || firstShown < 0) return;
        setValue(firstShown);
        onTabChange?.(firstShown);
    }, [selectedIsHidden, firstShown, onTabChange]);

    const tablistRef = useRef<HTMLDivElement | null>(null);
    const [tablistWidth, setTablistWidth] = useState<number>(0);
    useLayoutEffect(() => {
        const list = tablistRef.current;
        if (!isPhone || !list) return;
        setTablistWidth(list.getBoundingClientRect().width);
        const observer = new ResizeObserver(([entry]) => setTablistWidth(entry.contentRect.width));
        observer.observe(list);
        return () => observer.disconnect();
    }, [isPhone]);
    const phoneNames = shownTabs.map((item) => item.shortTitle ?? item.label ?? item.title).join('|');
    const rowNeeded = useMemo(() => measureRowNeeded(phoneNames.split('|')), [phoneNames]);
    const phoneMode = pickPhoneTabMode(tablistWidth, shownTabs.length, rowNeeded);

    const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
    const [canScrollRight, setCanScrollRight] = useState<boolean>(false);
    const measureScroll = () => {
        const list = tablistRef.current;
        if (!list) return;
        const { atStart, atEnd } = scrollEdges(list.scrollLeft, list.scrollWidth, list.clientWidth);
        setCanScrollLeft(!atStart);
        setCanScrollRight(!atEnd);
    };
    useLayoutEffect(() => {
        const list = tablistRef.current;
        if (!list) return;
        const observer = new ResizeObserver(() => {
            scrollSelectedTabIntoStrip(list);
            measureScroll();
        });
        [list, ...list.children].forEach((element) => observer.observe(element));
        return () => observer.disconnect();
    }, [isPhone, value, shownTabs.length]);
    const scrollTabs = (direction: -1 | 1) => {
        const list = tablistRef.current;
        if (!list) return;
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        list.scrollBy({ left: direction * list.clientWidth * 0.8, behavior: reducedMotion ? 'auto' : 'smooth' });
    };
    const scrollArrow = (direction: -1 | 1) => !hideScrollButtons && (canScrollLeft || canScrollRight) && (
        <IconButton
            icon={direction === -1 ? <ChevronLeft /> : <ChevronRight />}
            label={direction === -1 ? 'Scroll tabs left' : 'Scroll tabs right'}
            size={ButtonSize.SM}
            tabIndex={-1}
            disabled={direction === -1 ? !canScrollLeft : !canScrollRight}
            onClick={() => scrollTabs(direction)}
            className="text-white hover:bg-white/8 hover:text-white disabled:opacity-30 dark:hover:bg-white/8"
        />
    );

    const handleChange = (newValue: number) => {
        setValue(newValue);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (onTabChange) {
            onTabChange(newValue);
        }
    };

    const desktopBar = (
        <div className={BAR_CLASS} style={BAR_STYLE}>
            {scrollArrow(-1)}
            <Tabs value={value} onValueChange={handleChange} className="min-w-0 flex-1">
                <TabsList ref={tablistRef} variant="blue" aria-label="Sections" onScroll={measureScroll} className="bg-transparent bg-none">
                    {tabItems.map((tabItem, index) => shown(tabItem) && (
                        <TabsTrigger key={`${tabItem.title}-${index}`} value={index}>
                            <IconSlot icon={tabItem.icon} className="size-5.75" />
                            {tabItem.label ?? tabItem.title}
                            {!!tabItem.badge && tabItem.badge > 0 && (
                                <span
                                    className={cn(
                                        'inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1.25 text-xs font-bold leading-none',
                                        value === index ? 'bg-white text-(--brand)' : 'bg-white/25 text-white',
                                    )}
                                >
                                    {tabItem.badge > 99 ? '99+' : tabItem.badge}
                                </span>
                            )}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </Tabs>
            {scrollArrow(1)}
            {headerAction && <div className="flex shrink-0 items-center gap-2 pl-2.5 pr-6">{headerAction}</div>}
        </div>
    );

    const phoneBar = (
        <div
            data-slot="module-tab-bar"
            className={cn(BAR_CLASS, 'w-full min-w-0 gap-1.25 overflow-hidden px-1.25 py-2')}
            style={BAR_STYLE}
        >
            <div
                ref={tablistRef}
                role="tablist"
                aria-label="Sections"
                className={cn(
                    'flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-none',
                    (phoneMode === 'icons' || phoneMode === 'bare') && 'justify-between',
                )}
            >
                {tabItems.map((item, index) => {
                    if (!shown(item)) return null;
                    const selected = index === value;
                    const row = phoneMode === 'row';
                    const nav = phoneMode === 'nav';
                    const named = selected && phoneMode === 'icons';
                    return (
                        <Tooltip key={`${item.title}-phone-${index}`} content={item.label ?? item.title}>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={selected}
                                aria-label={item.label ?? item.title}
                                onClick={() => handleChange(index)}
                                className={cn(
                                    'flex min-h-9 cursor-pointer items-center justify-center rounded-lg transition-colors active:bg-white/24 motion-reduce:transition-none',
                                    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white/80',
                                    selected ? 'bg-white/18 text-white' : 'text-white/78',
                                    row && !selected ? 'font-semibold' : 'font-bold',
                                    nav && 'min-w-0 flex-1 flex-col gap-0.75 px-1 py-1.5',
                                    row && 'h-9 min-w-0 flex-auto gap-1.5 px-2.5',
                                    named && 'h-9 min-w-0 gap-2 px-3',
                                    !nav && !row && !named && 'size-9 shrink-0',
                                )}
                                style={{ fontSize: row ? 12.5 : 13 }}
                            >
                                <span className="relative inline-flex shrink-0 leading-none">
                                    <IconSlot icon={item.icon} className="size-5.25" />
                                    {!!item.badge && item.badge > 0 && (
                                        <span
                                            className="absolute -top-1.5 left-full -ml-1.75 inline-flex h-3 min-w-3 items-center justify-center rounded-full bg-white px-0.75 font-bold text-(--brand)"
                                            style={{ fontSize: 10 }}
                                        >
                                            {item.badge > 99 ? '99+' : item.badge}
                                        </span>
                                    )}
                                </span>
                                {nav && (
                                    <span
                                        className={cn('line-clamp-2 max-w-full text-center leading-3', !selected && 'font-semibold')}
                                        style={{ fontSize: 10.5 }}
                                    >
                                        {item.shortTitle ?? item.label ?? item.title}
                                    </span>
                                )}
                                {(named || row) && <span className="min-w-0 truncate">{item.shortTitle ?? item.label ?? item.title}</span>}
                            </button>
                        </Tooltip>
                    );
                })}
            </div>

            {headerAction && (
                <div className="ml-0.5 flex shrink-0 items-center self-stretch border-l border-white/18 pr-1 pl-2 *:h-9 [&_button]:size-9 [&_button]:min-h-9 [&_button]:min-w-9 [&_button]:rounded-lg [&_button]:p-0">
                    {headerAction}
                </div>
            )}
        </div>
    );

    return (
        <>
            {isPhone ? phoneBar : desktopBar}

            {aboveContent
                ? <div className="px-3 py-4 sm:px-5 sm:py-5 lg:px-9">{aboveContent}</div>
                : <div className="mt-3 sm:mt-7" />
            }

            {tabItems.map((tabItem, index) => {
                return (
                    <div key={`${tabItem.title}-panel-${index}`} className="px-3 py-0 sm:px-5 lg:px-9">
                        {value === index && shown(tabItem) && tabItem.component}
                    </div>
                )
            })}
        </>
    );
}

export default ModuleTabBar;
