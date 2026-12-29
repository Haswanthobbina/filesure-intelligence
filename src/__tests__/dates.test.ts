import { describe, expect, it } from 'vitest';
import { diffDaysIso, parseFilingDate, parseFinancialYear } from '../normalisation/dates';

describe('parseFilingDate', () => {
  it('parses ISO YYYY-MM-DD dates', () => {
    expect(parseFilingDate('2019-10-29')).toEqual({
      raw: '2019-10-29',
      iso: '2019-10-29',
      format: 'iso',
      valid: true,
    });
  });

  it('parses Indian DD/MM/YYYY dates into ISO format', () => {
    expect(parseFilingDate('29/10/2019')).toEqual({
      raw: '29/10/2019',
      iso: '2019-10-29',
      format: 'dmy-slash',
      valid: true,
    });
  });

  it('parses Indian DD-MM-YYYY dates into ISO format', () => {
    const res = parseFilingDate('05-03-2021');
    expect(res.valid).toBe(true);
    expect(res.iso).toBe('2021-03-05');
    expect(res.format).toBe('dmy-dash');
  });

  it('rejects impossible calendar dates', () => {
    expect(parseFilingDate('2021-02-29').valid).toBe(false);
    expect(parseFilingDate('31/04/2020').valid).toBe(false);
    expect(parseFilingDate('13/13/2022').valid).toBe(false);
  });

  it('handles missing dates gracefully', () => {
    expect(parseFilingDate(null).format).toBe('missing');
    expect(parseFilingDate('').format).toBe('missing');
  });
});

describe('parseFinancialYear', () => {
  it('normalizes valid Indian FY labels', () => {
    expect(parseFinancialYear('2018-19')).toEqual({ label: '2018-19', startYear: 2018 });
    expect(parseFinancialYear('FY 2023-2024')).toEqual({ label: '2023-24', startYear: 2023 });
  });

  it('rejects malformed or non-consecutive FY ranges', () => {
    expect(parseFinancialYear('2018-20')).toBeNull();
    expect(parseFinancialYear('2021')).toBeNull();
    expect(parseFinancialYear(null)).toBeNull();
  });
});

describe('diffDaysIso', () => {
  it('computes signed day differences accurately', () => {
    expect(diffDaysIso('2020-01-20', '2019-06-30')).toBe(-204);
    expect(diffDaysIso('2022-10-27', '2022-12-15')).toBe(49);
  });
});
