import { describe, expect, it } from 'vitest';

import { amountInWords } from './amount-in-words';

describe('amountInWords', () => {
  it.each([
    [475000, 'Rupees Four Lakh Seventy Five Thousand Only'],
    [0, 'Zero Rupees Only'],
    [19, 'Rupees Nineteen Only'],
    [100, 'Rupees One Hundred Only'],
    [12345678, 'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only'],
    [1e10, 'Rupees One Thousand Crore Only'],
    [1250.5, 'Rupees One Thousand Two Hundred Fifty and Fifty Paise Only'],
    [0.05, 'Rupees Zero and Five Paise Only'],
    [99.999, 'Rupees One Hundred Only'],
  ])('writes %d in rupees', (amount, words) => {
    expect(amountInWords(amount, 'INR')).toBe(words);
  });

  it('uses millions for currencies that are not read in lakh and crore', () => {
    expect(amountInWords(2475000.5, 'AED')).toBe('AED Two Million Four Hundred Seventy Five Thousand and 50/100 Only');
  });

  it('gives nothing for an amount it cannot write exactly', () => {
    expect(amountInWords(1e20, 'INR')).toBe('');
    expect(amountInWords(Number.NaN, 'INR')).toBe('');
  });
});
