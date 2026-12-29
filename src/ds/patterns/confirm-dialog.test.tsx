// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { ConfirmDialog } from './confirm-dialog'

afterEach(cleanup)

const confirmButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Delete' })

it('stays open when the request fails and closes when the retry succeeds', async () => {
  const onOpenChange = vi.fn()
  const onConfirm = vi.fn().mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce(undefined)
  render(<ConfirmDialog open onOpenChange={onOpenChange} variant="delete" title="Revoke?" onConfirm={onConfirm} />)

  fireEvent.click(confirmButton())
  expect(confirmButton().disabled).toBe(true)
  await waitFor(() => expect(confirmButton().disabled).toBe(false))
  expect(onOpenChange).not.toHaveBeenCalled()

  fireEvent.click(confirmButton())
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false))
})
