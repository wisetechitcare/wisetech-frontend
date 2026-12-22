// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import ItemMasterPage from './ItemMasterPage';

afterEach(cleanup);

describe('ItemMasterPage', () => {
  it('opens the Add Item wizard', async () => {
    render(<ItemMasterPage />);
    expect(screen.queryByLabelText(/Item Name/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Add Item' }));
    expect(await screen.findByLabelText(/Item Name/)).toBeTruthy();
  });
});
