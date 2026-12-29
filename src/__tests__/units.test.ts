import { describe, expect, it } from 'vitest';
import { formatInr, formatPercent, normalizeUnitLabel, parseFiniteNumber, toInr } from '../normalisation/units';

describe('units normalisation', () => {
  it('recognizes Indian unit variants and rejects unknown labels', () => {
    expect(normalizeUnitLabel('rupees')).toBe('rupees');
    expect(normalizeUnitLabel('INR')).toBe('rupees');
    expect(normalizeUnitLabel('Lakhs')).toBe('lakhs');
    expect(normalizeUnitLabel('lacs')).toBe('lakhs');
    expect(normalizeUnitLabel('crores')).toBe('crores');
    expect(normalizeUnitLabel('Cr')).toBe('crores');
    expect(normalizeUnitLabel('millions')).toBeNull();
    expect(normalizeUnitLabel('')).toBeNull();
  });

  it('converts values accurately to canonical INR', () => {
    expect(toInr(1840000, 'rupees')).toBe(1_840_000);
    expect(toInr(96.4, 'lakhs')).toBe(9_640_000);
    expect(toInr(6.38, 'crores')).toBe(63_800_000);
    expect(toInr(null, 'lakhs')).toBeNull();
    expect(toInr(10, null)).toBeNull();
  });

  it('never renders null as zero', () => {
    expect(formatInr(null, 'lakhs')).toBe('—');
    expect(formatInr(0, 'lakhs')).toBe('₹0.00 L');
    expect(formatInr(-310000, 'lakhs')).toBe('−₹3.10 L');
    expect(formatInr(112460000, 'crores')).toBe('₹11.25 Cr');
    expect(formatInr(112460000, 'lakhs')).toBe('₹1,124.60 L');
  });

  it('parses numbers safely and flags invalid strings', () => {
    expect(parseFiniteNumber('1,234.5')).toEqual({ value: 1234.5, invalid: false });
    expect(parseFiniteNumber('N/A')).toEqual({ value: null, invalid: true });
    expect(parseFiniteNumber(null)).toEqual({ value: null, invalid: false });
    expect(parseFiniteNumber(0)).toEqual({ value: 0, invalid: false });
  });

  it('formats percentages with explicit minus sign', () => {
    expect(formatPercent(-16.8478)).toBe('−16.8%');
    expect(formatPercent(42.5)).toBe('+42.5%');
    expect(formatPercent(null)).toBe('—');
  });
});
