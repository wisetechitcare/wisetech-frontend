// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ConfirmDialog, ConfirmDialogKind, type ConfirmDialogProps } from './ConfirmDialog';

afterEach(cleanup);

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const backdrop = () => document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!;

function renderDialog(props: Partial<ConfirmDialogProps> = {}) {
  const handlers = { onClose: vi.fn(), onConfirm: vi.fn(), onDismiss: vi.fn() };
  render(<ConfirmDialog open title="Session expiring" message="You will be signed out." {...handlers} {...props} />);
  return handlers;
}

describe('ConfirmDialog', () => {
  it.each([
    ['cancel', () => fireEvent.click(button('Cancel'))],
    ['close', () => fireEvent.click(button('Close'))],
    ['esc', () => fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })],
  ])('reports %s to onDismiss instead of onClose', (reason, dismiss) => {
    const { onClose, onDismiss } = renderDialog();
    dismiss();
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith(reason);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays open on a click outside', () => {
    const { onClose, onDismiss } = renderDialog();
    fireEvent.pointerDown(backdrop());
    fireEvent.mouseDown(backdrop());
    fireEvent.click(backdrop());
    expect(onDismiss).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores the second click of the double-click that opened it', () => {
    const later = vi.fn();
    const { onConfirm, onDismiss } = renderDialog({ secondaryAction: { label: 'Later', onClick: later } });
    ['Cancel', 'Later', 'Confirm'].forEach((name) => fireEvent.click(button(name), { detail: 2 }));
    [onDismiss, later, onConfirm].forEach((action) => expect(action).not.toHaveBeenCalled());

    fireEvent.click(button('Confirm'), { detail: 1 });
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when there is no onDismiss', () => {
    const { onClose } = renderDialog({ onDismiss: undefined });
    fireEvent.click(button('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('locks every way out while loading and shows loadingLabel', () => {
    const { onDismiss } = renderDialog({ loading: true, loadingLabel: 'Saving…', secondaryAction: { label: 'Later', onClick: vi.fn() } });
    ['Close', 'Cancel', 'Later', 'Saving…'].forEach((name) => expect(button(name).disabled).toBe(true));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(backdrop());
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it.each([
    [ConfirmDialogKind.CONFIRM, 'Confirm', 'Confirm'],
    [ConfirmDialogKind.DELETE, 'Confirm Deletion', 'Delete'],
    [ConfirmDialogKind.DISCARD, 'Discard unsaved changes?', 'Discard'],
    [ConfirmDialogKind.SUCCESS, 'Done', 'OK'],
    [ConfirmDialogKind.ERROR, "That Didn't Work", 'Close'],
    [ConfirmDialogKind.INFO, 'Notice', 'OK'],
    [ConfirmDialogKind.WARNING, 'Warning', 'OK'],
  ])('%s keeps its default title and button', (variant, title, confirmLabel) => {
    const { onConfirm } = renderDialog({ variant, title: undefined, showCancel: false });
    expect(screen.getByRole('dialog', { name: title })).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: confirmLabel }).at(-1)!);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('asks for a reason, keeps it locked while loading, and does not submit a form around it', async () => {
    const onConfirm = vi.fn();
    const onOuterSubmit = vi.fn();
    const dialog = (loading: boolean) => (
      <form onSubmit={onOuterSubmit}>
        <ConfirmDialog open requireReason loading={loading} variant="delete" message="Sure?" onClose={vi.fn()} onConfirm={onConfirm} />
      </form>
    );
    const { rerender } = render(dialog(false));
    const reason = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: /reason/i });
    expect(reason().maxLength).toBe(250);

    fireEvent.change(reason(), { target: { value: '   ' } });
    fireEvent.click(button('Delete'));
    expect(await screen.findByText('Enter a reason.')).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.change(reason(), { target: { value: 'x'.repeat(251) } });
    expect(await screen.findByText('Keep the reason within 250 characters.')).toBeTruthy();

    fireEvent.change(reason(), { target: { value: ' Wrong dates ' } });
    fireEvent.click(button('Delete'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Wrong dates'));
    expect(onOuterSubmit).not.toHaveBeenCalled();

    rerender(dialog(true));
    expect(reason().disabled).toBe(true);
    rerender(dialog(false));
    expect(reason().value).toBe(' Wrong dates ');
  });

  it('starts with an empty reason each time it opens', async () => {
    const dialog = (open: boolean) => <ConfirmDialog open={open} requireReason message="Sure?" onClose={vi.fn()} onConfirm={vi.fn()} />;
    const { rerender } = render(dialog(true));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Old reason' } });
    rerender(dialog(false));
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    rerender(dialog(true));
    expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('');
  });

  it('raises the whole dialog, backdrop included, to zIndex', () => {
    renderDialog({ zIndex: 2000 });
    const raised = document.querySelector<HTMLElement>('[style*="--z-modal: 2000"]')!;
    expect(raised.contains(screen.getByRole('dialog'))).toBe(true);
    expect(raised.contains(backdrop())).toBe(true);
  });

  it('keeps focus inside when loading disables the clicked button', () => {
    const { rerender } = render(<ConfirmDialog open message="Sure?" onClose={vi.fn()} onConfirm={vi.fn()} />);
    screen.getAllByRole('button', { name: 'Confirm' }).at(-1)!.focus();
    rerender(<ConfirmDialog open loading message="Sure?" onClose={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.matches(':disabled')).toBe(false);
  });
});
