// @vitest-environment jsdom
import { configureStore } from '@reduxjs/toolkit'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Tag } from 'lucide-react'
import { Provider } from 'react-redux'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ModuleTabBar, { type TabItem } from './ModuleTabBar'

const access = vi.hoisted(() => ({ hiddenTitles: ['Overview'] }))
vi.mock('@utils/sectionTabs', () => ({ isSectionTabHidden: (_section: string, title: string) => access.hiddenTitles.includes(title) }))

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  access.hiddenTitles = ['Overview']
})

const tabItems: TabItem[] = [
  { title: 'Overview', component: <p>overview content</p> },
  { title: 'Waiting', badge: 120, component: <p>waiting content</p> },
  { title: 'Finished', badge: 0, component: <p>finished content</p> },
  { title: 'Configure', component: <p>configure content</p> },
]

const drawBar = (props: Partial<React.ComponentProps<typeof ModuleTabBar>> = {}, store = configureStore({ reducer: () => ({}) })) =>
  render(
    <Provider store={store}>
      <ModuleTabBar tabItems={tabItems} {...props} />
    </Provider>,
  )

describe('ModuleTabBar icon', () => {
  const drawIcon = (icon: TabItem['icon']) =>
    drawBar({ tabItems: [{ title: 'One', icon, component: null }] }).container.querySelector('[role="tab"] svg')!

  it.each([['a Lucide component', Tag], ['a bi- string', 'bi-tag']])('draws %s at 23px', (_, icon) => {
    expect(drawIcon(icon).getAttribute('class')).toContain('size-5.75')
  })
})

describe('ModuleTabBar tabs', () => {
  it('selects a tab, reports its index, and mounts only that tab\'s content', () => {
    window.scrollTo = vi.fn()
    const onTabChange = vi.fn()
    drawBar({ activeTab: 0, onTabChange })
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getByRole('tab', { name: 'Finished' }))
    expect(onTabChange).toHaveBeenCalledExactlyOnceWith(2)
    expect(screen.getByRole('tab', { name: 'Finished' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('finished content')).toBeTruthy()
    expect(screen.queryByText('overview content')).toBeNull()
  })

  it('leaves out a tab turned off for the person, and moves off it to the first one still open', () => {
    const onTabChange = vi.fn()
    drawBar({ activeTab: 0, onTabChange, accessSection: 'any' })
    expect(screen.queryByRole('tab', { name: 'Overview' })).toBeNull()
    expect(onTabChange).toHaveBeenCalledExactlyOnceWith(1)
    expect(screen.queryByText('overview content')).toBeNull()
  })

  it('drops a tab as soon as access changes', () => {
    const store = configureStore({ reducer: (_state: unknown, { type }: { type: string }) => ({ authz: { deniedTabs: [type] } }) })
    drawBar({ activeTab: 1, accessSection: 'any' }, store)
    expect(screen.getByRole('tab', { name: 'Configure' })).toBeTruthy()
    access.hiddenTitles = ['Configure']
    act(() => { store.dispatch({ type: 'access changed' }) })
    expect(screen.queryByRole('tab', { name: 'Configure' })).toBeNull()
  })

  it('caps a count at 99+ and hides a zero', () => {
    drawBar({ activeTab: 0 })
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Overview', '99+Waiting', 'Finished', 'Configure'])
  })

  it('keeps the action beside the tabs, outside the tab list', () => {
    drawBar({ activeTab: 0, headerAction: <button>New</button> })
    expect(screen.getByRole('button', { name: 'New' }).closest('[role="tablist"]')).toBeNull()
  })
})

describe('ModuleTabBar overflow', () => {
  const scrolledInto: Element[] = []
  const drawWithTabsWidth = (tabsWidth: number) => {
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly onResize: ResizeObserverCallback) {}
      observe(target: Element) { this.onResize([{ target } as ResizeObserverEntry], this) }
      unobserve() {}
      disconnect() {}
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(tabsWidth)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
    HTMLElement.prototype.scrollIntoView = function () { scrolledInto.push(this) }
    drawBar({ activeTab: 3 })
  }
  const arrow = (side: 'left' | 'right') => screen.getByRole<HTMLButtonElement>('button', { name: `Scroll tabs ${side}` })

  it('brings the selected tab into view', () => {
    drawWithTabsWidth(400)
    expect(scrolledInto).toContain(screen.getByRole('tab', { name: 'Configure' }))
  })

  it('offers only the arrow that leads somewhere, at each end', () => {
    drawWithTabsWidth(400)
    expect([arrow('left').disabled, arrow('right').disabled]).toEqual([true, false])
    fireEvent.scroll(screen.getByRole('tablist'), { target: { scrollLeft: 200 } })
    expect([arrow('left').disabled, arrow('right').disabled]).toEqual([false, true])
  })

  it('shows no arrows while every tab fits', () => {
    drawWithTabsWidth(200)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
