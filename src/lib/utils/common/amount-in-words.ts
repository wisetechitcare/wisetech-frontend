import { getActiveCurrency, usesIndianGrouping } from '@utils/currency';

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

type Scale = readonly (readonly [size: number, name: string])[];

const INDIAN_SCALE: Scale = [[1e7, 'Crore'], [1e5, 'Lakh'], [1e3, 'Thousand'], [100, 'Hundred']];
const WESTERN_SCALE: Scale = [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand'], [100, 'Hundred']];

const inWords = (n: number, scale: Scale): string => {
  if (n < 20) return ONES[n];
  if (n < 100) return [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ');
  const [size, name] = scale.find(([s]) => n >= s)!;
  return [inWords(Math.floor(n / size), scale), name, inWords(n % size, scale)].filter(Boolean).join(' ');
};

/**
 * An amount as written on a bill: 475000 → "Rupees Four Lakh Seventy Five Thousand Only". Lakh and crore
 * for the currencies read that way, million and billion for the rest. The sign is dropped, and an amount
 * too large to hold exactly gives "".
 */
export const amountInWords = (amount: number, currencyCode: string = getActiveCurrency()): string => {
  const hundredths = Math.round(Math.abs(amount) * 100);
  if (!Number.isSafeInteger(hundredths)) return '';
  const whole = Math.floor(hundredths / 100);
  const part = hundredths % 100;
  const scale = usesIndianGrouping(currencyCode) ? INDIAN_SCALE : WESTERN_SCALE;
  const isRupees = currencyCode === 'INR';

  if (!hundredths) return isRupees ? 'Zero Rupees Only' : `${currencyCode} Zero Only`;
  const wholeWords = inWords(whole, scale) || 'Zero';
  const partWords = part ? (isRupees ? ` and ${inWords(part, scale)} Paise` : ` and ${String(part).padStart(2, '0')}/100`) : '';
  return `${isRupees ? 'Rupees' : currencyCode} ${wholeWords}${partWords} Only`;
};
