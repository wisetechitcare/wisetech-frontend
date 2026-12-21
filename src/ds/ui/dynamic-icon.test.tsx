// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Trash2 } from 'lucide-react'
import { iconFor } from '@/ds/lib/icons/registry'
import { DynamicIcon, IconSlot } from './dynamic-icon'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('DynamicIcon', () => {
  it('renders a Lucide svg at the default 18px size', () => {
    const { container } = render(<DynamicIcon name="setting-2" />)
    const svg = container.querySelector('svg.lucide')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('class')).toContain('size-[18px]')
  })

  it('keeps caller classes and adds no default when a size class is present', () => {
    const { container } = render(<DynamicIcon name="bi-trash" className="size-4 text-danger" />)
    const cls = container.querySelector('svg.lucide')?.getAttribute('class') ?? ''
    expect(cls).toContain('size-4')
    expect(cls).toContain('text-danger')
    expect(cls).not.toContain('size-[18px]')
  })

  it.each(['md:size-5', '!size-4'])('treats %s as a size class and adds no default', (className) => {
    const { container } = render(<DynamicIcon name="bi-trash" className={className} />)
    const cls = container.querySelector('svg.lucide')?.getAttribute('class') ?? ''
    expect(cls).toContain(className)
    expect(cls).not.toContain('size-[18px]')
  })

  it('renders nothing and warns once for an unknown name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = render(<DynamicIcon name="no-such-icon" />)
    expect(container.innerHTML).toBe("")
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[DynamicIcon] no icon registered for "no-such-icon"')
  })
})

describe('DynamicIcon saved values', () => {
  const FALLBACK = <span data-testid="fallback" />

  it('resolves kt:<name> through the registry, the same glyph as the bare name', () => {
    const bare = render(<DynamicIcon name="wallet" />).container.innerHTML
    cleanup()
    expect(render(<DynamicIcon name="kt:wallet" />).container.innerHTML).toBe(bare)
  })

  it('draws the fallback for an unknown kt:<name>', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<DynamicIcon name="kt:no-such-icon" fallback={FALLBACK} />)
    expect(screen.getByTestId('fallback')).toBeTruthy()
  })

  it('loads lucide:<name> from Lucide', async () => {
    const { container } = render(<DynamicIcon name="lucide:piggy-bank" className="size-6" />)
    await waitFor(() => expect(container.querySelector('svg.lucide.size-6')).not.toBeNull())
  })

  it('draws the fallback for an unknown lucide:<name>', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<DynamicIcon name="lucide:no-such-icon" fallback={FALLBACK} />)
    expect(await screen.findByTestId('fallback')).toBeTruthy()
  })

  it('draws a URL as an image, and the fallback once it fails to load', () => {
    const url = 'https://api.iconify.design/mdi/car.svg?color=%23181C32'
    const { container } = render(<DynamicIcon name={url} fallback={FALLBACK} />)
    const img = container.querySelector('img')
    expect(img?.getAttribute('src')).toBe(url)
    expect(container.querySelector('svg')).toBeNull()
    fireEvent.error(img!)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByTestId('fallback')).toBeTruthy()
  })
})

describe('DynamicIcon inherited keys', () => {
  it('renders nothing and does not throw for Object.prototype member names', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const name of ['constructor', 'toString', '__proto__']) {
      const { container } = render(<DynamicIcon name={name} />)
      expect(container.innerHTML).toBe('')
      cleanup()
    }
  })
})

describe('IconSlot', () => {
  it('renders a component source with its className', () => {
    const { container } = render(<IconSlot icon={Trash2} className="size-4" />)
    expect(container.querySelector('svg.lucide-trash-2')).not.toBeNull()
  })

  it('resolves a string source through the registry', () => {
    const expected = render(<IconSlot icon={iconFor('bi-trash')!} />).container.querySelector('svg')!.getAttribute('class')!
    const { container } = render(<IconSlot icon="bi-trash" />)
    const glyph = expected.split(/\s+/).find((c) => c.startsWith('lucide-') && c !== 'lucide')!
    expect(container.querySelector(`svg.${glyph}`)).not.toBeNull()
  })

  it('renders nothing for a nullish source', () => {
    const { container } = render(<IconSlot icon={undefined} />)
    expect(container.innerHTML).toBe("")
  })
})
