import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { calculateOverallExperience, calculateTotalExperience } from './employeeStatus';

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-06-15T12:00:00')); });
afterEach(() => { vi.useRealTimers(); });

const joined = { dateOfJoining: '2025-06-01T00:00:00' };
const overall = (...jobs: Array<{ fromDate?: string | null; toDate?: string | null }>) =>
  calculateOverallExperience({ ...joined, EmployeePreviousExperience: jobs });

it('adds previous jobs to the time here, leaving tenure alone', () => {
  expect(calculateTotalExperience(joined)).toBe('1 Year');
  expect(overall()).toBe('1 Year');
  expect(overall(
    { fromDate: '2020-01-01T00:00:00', toDate: '2020-12-31T00:00:00' },
    { fromDate: '2022-01-01T00:00:00', toDate: '2022-06-30T00:00:00' },
  )).toBe('2 Years 6 Months');
});

it('counts overlapping jobs once', () => {
  expect(overall(
    { fromDate: '2020-01-01T00:00:00', toDate: '2021-12-31T00:00:00' },
    { fromDate: '2021-01-01T00:00:00', toDate: '2021-12-31T00:00:00' },
  )).toBe('3 Years');
});

it('ends an open job at the joining date and skips unusable rows', () => {
  expect(overall({ fromDate: '2024-06-01T00:00:00', toDate: null })).toBe('2 Years');
  expect(overall({ fromDate: null, toDate: '2020-01-01' }, { fromDate: '2021-01-01', toDate: '2020-01-01' })).toBe('1 Year');
});

it('works without a joining date', () => {
  expect(calculateOverallExperience({ EmployeePreviousExperience: [] })).toBe('-');
  expect(calculateOverallExperience({
    EmployeePreviousExperience: [{ fromDate: '2020-01-01T00:00:00', toDate: '2020-12-31T00:00:00' }],
  })).toBe('1 Year');
});
