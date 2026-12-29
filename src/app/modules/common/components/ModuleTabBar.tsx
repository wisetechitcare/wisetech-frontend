import { ChevronLeft, ChevronRight } from "lucide-react";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";

import IconButton from "@/components/common/button/IconButton";
import { IconSlot, type IconSource } from "@/ds/ui/dynamic-icon";
import { Tabs, TabsList, TabsTrigger } from "@/ds/ui/tabs";

import { ButtonSize } from "@/components/common/button/button-variants";
import { cn } from "@/lib/utils";
import type { RootState } from "@redux/store";
import { isSectionTabHidden } from "@utils/sectionTabs";
import { T } from "./ui/tokens";

export type TabItem = {
  title: string;
  label?: string;
  icon?: IconSource | null;
  component: React.ReactNode;
  badge?: number;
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

const BAR_CLASS =
  "sticky z-99 flex items-center max-shell:top-0 shell:top-(--masthead-height)";
const BAR_STYLE = {
  background: T.color.brandGradientLeftToRight,
  "--masthead-height": "74px",
} as React.CSSProperties;

const ModuleTabBar = ({
  tabItems,
  onTabChange,
  activeTab,
  aboveContent,
  hideScrollButtons,
  headerAction,
  accessSection,
}: ModuleTabBarProps) => {
  const [value, setValue] = useState<number>(activeTab ?? 0);
  useEffect(() => {
    if (typeof activeTab === "number") {
      setValue(activeTab);
    }
  }, [activeTab]);

  useSelector((state: RootState) => state.authz?.deniedTabs);
  useSelector((state: RootState) => state.authz?.access);
  const shown = (item: TabItem) =>
    !accessSection || !isSectionTabHidden(accessSection, item.title);
  const shownCount = tabItems.filter(shown).length;
  const firstShown = tabItems.findIndex(shown);
  const selectedIsHidden = !!tabItems[value] && !shown(tabItems[value]);
  useEffect(() => {
    if (!selectedIsHidden || firstShown < 0) return;
    setValue(firstShown);
    onTabChange?.(firstShown);
  }, [selectedIsHidden, firstShown, onTabChange]);

  const tablistRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);

  const measureScroll = () => {
    const list = tablistRef.current;
    if (!list) return;
    setCanScrollLeft(list.scrollLeft > 1);
    setCanScrollRight(
      list.scrollLeft + list.clientWidth < list.scrollWidth - 1,
    );
  };
  useLayoutEffect(() => {
    const list = tablistRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => {
      list.querySelector('[aria-selected="true"]')?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "instant",
      });
      measureScroll();
    });
    [list, ...list.children].forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [value, shownCount]);
  const scrollTabs = (direction: -1 | 1) => {
    const list = tablistRef.current;
    list?.scrollBy({ left: direction * list.clientWidth * 0.8 });
  };
  const scrollArrow = (direction: -1 | 1) =>
    !hideScrollButtons &&
    (canScrollLeft || canScrollRight) && (
      <IconButton
        icon={direction === -1 ? <ChevronLeft /> : <ChevronRight />}
        label={direction === -1 ? "Scroll tabs left" : "Scroll tabs right"}
        size={ButtonSize.SM}
        tabIndex={-1}
        disabled={direction === -1 ? !canScrollLeft : !canScrollRight}
        onClick={() => scrollTabs(direction)}
        className="text-white max-sm:hidden hover:bg-white/8 hover:text-white disabled:opacity-30 dark:hover:bg-white/8"
      />
    );

  const handleChange = (newValue: number) => {
    setValue(newValue);
    window.scrollTo({ top: 0, behavior: "smooth" });
    onTabChange?.(newValue);
  };

  return (
    <>
      <div className={BAR_CLASS} style={BAR_STYLE}>
        {scrollArrow(-1)}
        <Tabs
          value={value}
          onValueChange={handleChange}
          className="min-w-0 flex-1"
        >
          <TabsList
            ref={tablistRef}
            variant="blue"
            aria-label="Sections"
            onScroll={measureScroll}
            className="scroll-px-3 motion-safe:scroll-smooth max-sm:h-auto! max-sm:px-1.5 max-sm:py-2"
          >
            {tabItems.map(
              (item, index) =>
                shown(item) && (
                  <TabsTrigger
                    key={`${item.title}-${index}`}
                    value={index}
                    className="transition-colors max-sm:h-auto! max-sm:min-h-9 max-sm:flex-auto! max-sm:flex-wrap max-sm:content-center max-sm:gap-x-1.5! max-sm:gap-y-0.5! max-sm:rounded-xl! max-sm:px-1.5 max-sm:text-xs max-sm:leading-tight max-sm:whitespace-normal"
                  >
                    <span className="relative sm:contents">
                      <IconSlot icon={item.icon} className="size-5 sm:size-5.75" />
                      {!!item.badge && item.badge > 0 && (
                        <span
                          className={cn(
                            "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-bold leading-none tabular-nums max-sm:absolute max-sm:-top-1.5 max-sm:left-3.5 max-sm:h-5 max-sm:min-w-5 max-sm:px-1 max-sm:text-2xs sm:order-1",
                            value === index
                              ? "bg-white text-brand-500"
                              : "bg-white/25 text-white max-sm:bg-white max-sm:text-brand-500",
                          )}
                        >
                          {item.badge > 99 ? "99+" : item.badge}
                        </span>
                      )}
                    </span>
                    {item.label ?? item.title}
                  </TabsTrigger>
                ),
            )}
          </TabsList>
        </Tabs>
        {scrollArrow(1)}
        {headerAction && (
          <div className="flex shrink-0 items-center gap-2 pl-2.5 pr-6 max-sm:my-2 max-sm:self-stretch max-sm:border-l max-sm:border-white/18 max-sm:px-2">
            {headerAction}
          </div>
        )}
      </div>

      {aboveContent ? (
        <div className="px-3 py-4 sm:px-5 sm:py-5 lg:px-9">{aboveContent}</div>
      ) : (
        <div className="mt-3 sm:mt-7" />
      )}

      {tabItems.map((tabItem, index) => {
        return (
          <div
            key={`${tabItem.title}-panel-${index}`}
            className="px-3 py-0 sm:px-5 lg:px-9"
          >
            {value === index && shown(tabItem) && tabItem.component}
          </div>
        );
      })}
    </>
  );
};

export default ModuleTabBar;
