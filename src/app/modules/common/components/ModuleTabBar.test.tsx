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

const mockPhone = () => {
  const phone = { matches: true, addEventListener: () => {}, removeEventListener: () => {} } as unknown as MediaQueryList
  vi.spyOn(window, 'matchMedia').mockReturnValue(phone)
}

const box = (left: number, width: number) => ({ left, right: left + width, width }) as DOMRect

describe('ModuleTabBar icon', () => {
  const drawIcon = (icon: TabItem['icon']) =>
    drawBar({ tabItems: [{ title: 'One', icon, component: null }] }).container.querySelector('[role="tab"] svg')!

  it.each([['a Lucide component', Tag], ['a bi- string', 'bi-tag']])('draws %s at 23px, and at 21px on a phone', (_, icon) => {
    expect(drawIcon(icon).getAttribute('class')).toContain('size-5.75')
    cleanup()
    mockPhone()
    expect(drawIcon(icon).getAttribute('class')).toContain('size-5.25')
  })
})

describe('ModuleTabBar desktop bar', () => {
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
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Overview', 'Waiting99+', 'Finished', 'Configure'])
  })

  it('keeps the action beside the tabs, outside the tab list', () => {
    drawBar({ activeTab: 0, headerAction: <button>New</button> })
    expect(screen.getByRole('button', { name: 'New' }).closest('[role="tablist"]')).toBeNull()
  })
})

describe('ModuleTabBar phone bar', () => {
  it('selects a tab, caps the count, and leaves out a tab turned off for the person', () => {
    window.scrollTo = vi.fn()
    mockPhone()
    const onTabChange = vi.fn()
    drawBar({ activeTab: 1, onTabChange, accessSection: 'any' })
    expect(screen.getAllByRole('tab').map((tab) => tab.getAttribute('aria-label'))).toEqual(['Waiting', 'Finished', 'Configure'])
    expect(screen.getByRole('tab', { name: 'Waiting' }).textContent).toContain('99+')
    fireEvent.click(screen.getByRole('tab', { name: 'Configure' }))
    expect(onTabChange).toHaveBeenCalledExactlyOnceWith(3)
    expect(screen.getByText('configure content')).toBeTruthy()
  })

  it('names every tab when the ones still open fit, not counting those turned off', () => {
    mockPhone()
    access.hiddenTitles = ['Overview', 'Waiting']
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(box(0, 140))
    drawBar({ activeTab: 2, accessSection: 'any' })
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Finished', 'Configure'])
  })
})

describe('ModuleTabBar overflow', () => {
  const drawOverflowing = () => {
    vi.stubGlobal('ResizeObserver', class {
      constructor(private readonly onResize: ResizeObserverCallback) {}
      observe(target: Element) { this.onResize([{ target, contentRect: box(0, 200) } as ResizeObserverEntry], this) }
      unobserve() {}
      disconnect() {}
    })
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(400)
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(200)
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const list = this.closest('[role="tablist"]')
      if (this === list || !list) return box(0, 200)
      return box([...list.querySelectorAll('[role="tab"]')].indexOf(this) * 100 - list.scrollLeft, 100)
    })
    drawBar({ activeTab: 3 })
  }

  it('scrolls to a selected tab past the edge, and offers the arrow that leads back', () => {
    drawOverflowing()
    expect(screen.getByRole('tablist').scrollLeft).toBe(200)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Scroll tabs left' }).disabled).toBe(false)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Scroll tabs right' }).disabled).toBe(true)
  })

  it('scrolls to it on a phone too', () => {
    mockPhone()
    drawOverflowing()
    expect(screen.getByRole('tablist').scrollLeft).toBe(200)
  })
})
