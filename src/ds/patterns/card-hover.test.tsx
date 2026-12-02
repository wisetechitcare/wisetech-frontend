// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';

import { Card } from '@/ds/ui/card';
import { EntityCard } from './entity-card';
import { ItemCard } from './item-card';
import { SettingsSection } from './settings-section';
import { StatCard } from './stat-card';

afterEach(cleanup);

const card = (container: HTMLElement) => container.firstElementChild!;
const hasAccentBar = (container: HTMLElement) => !!container.querySelector('[data-slot="card-accent"]');
const lifts = (container: HTMLElement) => card(container).classList.contains('motion-safe:hover:-translate-y-0.5');

describe('card hover is opt-in/opt-out', () => {
  it('Card hovers by default and drops every hover reaction when hoverable is false', () => {
    const on = render(<Card interactive />).container;
    expect(card(on).hasAttribute('data-hoverable')).toBe(true);
    expect(card(on).classList.contains('hover:shadow-md')).toBe(true);
    expect(lifts(on)).toBe(true);
    expect(hasAccentBar(on)).toBe(true);
    cleanup();

    const off = render(<Card interactive hoverable={false} />).container;
    expect(card(off).hasAttribute('data-hoverable')).toBe(false);
    expect(card(off).classList.contains('hover:shadow-md')).toBe(false);
    expect(lifts(off)).toBe(false);
    expect(card(off).querySelector('[data-slot="card-glow"]')!.classList.contains('group-hover/card:scale-125')).toBe(false);
    expect(hasAccentBar(off)).toBe(false);
    expect(card(off).classList.contains('cursor-pointer')).toBe(true);
  });

  it('StatCard and SettingsSection pass hoverable through', () => {
    expect(hasAccentBar(render(<StatCard label="Headcount" value="248" />).container)).toBe(true);
    cleanup();
    expect(hasAccentBar(render(<StatCard label="Headcount" value="248" hoverable={false} />).container)).toBe(false);
    cleanup();
    expect(hasAccentBar(render(<StatCard size="sm" label="Headcount" value="248" hoverable={false} />).container)).toBe(false);
    cleanup();
    expect(hasAccentBar(render(<SettingsSection title="Payroll" />).container)).toBe(true);
    cleanup();
    expect(hasAccentBar(render(<SettingsSection title="Payroll" hoverable={false} />).container)).toBe(false);
  });

  it('EntityCard defaults hover to clickability and lets either be overridden', () => {
    const staticCard = render(<EntityCard title="Pune office" />).container;
    expect(card(staticCard).getAttribute('data-variant')).toBe('panel');
    expect(hasAccentBar(staticCard)).toBe(false);
    cleanup();

    const staticHover = render(<EntityCard title="Pune office" hoverable />).container;
    expect(card(staticHover).getAttribute('data-variant')).toBe('tile');
    expect(lifts(staticHover)).toBe(true);
    cleanup();

    const link = render(<EntityCard title="Leave policy" href="/leave" />).container;
    expect(lifts(link)).toBe(true);
    cleanup();

    const linkNoHover = render(<EntityCard title="Leave policy" href="/leave" hoverable={false} />).container;
    expect(card(linkNoHover).getAttribute('data-variant')).toBe('tile');
    expect(card(linkNoHover).hasAttribute('data-interactive')).toBe(true);
    expect(lifts(linkNoHover)).toBe(false);
    expect(hasAccentBar(linkNoHover)).toBe(false);
  });

  it('ItemCard tints on hover only when clickable, unless overridden', () => {
    const tints = (container: HTMLElement) => container.firstElementChild!.classList.contains('hover:bg-muted');
    expect(tints(render(<ItemCard title="Diwali" />).container)).toBe(false);
    cleanup();
    expect(tints(render(<ItemCard title="Diwali" hoverable />).container)).toBe(true);
    cleanup();
    expect(tints(render(<ItemCard title="Policy" href="/p" />).container)).toBe(true);
    cleanup();
    expect(tints(render(<ItemCard title="Policy" href="/p" hoverable={false} />).container)).toBe(false);
  });
});
