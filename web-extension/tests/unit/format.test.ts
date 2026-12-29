import { expect, it } from 'vitest';
import { formatCountdown } from '@/lib/format';

it.each([
  [5, '0:05'],
  [65, '1:05'],
  [2520, '42:00'],
])('formatCountdown: %i → %s', (seconds, text) => {
  expect(formatCountdown(seconds)).toBe(text);
});
