// @vitest-environment jsdom
import { Formik } from 'formik';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { CommercialsGrid } from './CommercialsGrid';

vi.mock('@utils/currency', () => ({
  formatCurrencyDecimal: (n: number) => n.toFixed(2),
  getActiveCurrency: () => 'INR',
  usesIndianGrouping: () => true,
}));

afterEach(cleanup);

it('shows a row cost in words on hover, and the total in words all the time', async () => {
  const words = 'Rupees Four Lakh Seventy Five Thousand Only';
  const areas = [
    { label: 'MEP', projectArea: '6800', costType: '2', cost: '475000' },
    { label: '', projectArea: '7000', costType: '2', cost: '' },
  ];
  render(
    <Formik initialValues={{ projectAreas: areas }} onSubmit={() => undefined}>
      <CommercialsGrid type="lead" />
    </Formik>,
  );
  expect(screen.getAllByText(words)).toHaveLength(1);
  expect(screen.queryByText(/avg/)).toBeNull();

  await userEvent.hover(screen.getByLabelText('Row 1 cost'));
  await waitFor(() => expect(screen.getAllByText(words)).toHaveLength(2));
});
