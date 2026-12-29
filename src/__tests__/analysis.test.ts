import { describe, expect, it } from 'vitest';
import rawJson from '../../filings.json?raw';
import { parseDatasetJson } from '../data/loadDataset';
import { analyzeCompanyDataset } from '../analysis/analyzeCompany';

describe('Tarangini Packaging filings.json verification', () => {
  const parsed = parseDatasetJson(rawJson);
  if (!parsed.ok) throw new Error('Expected filings.json to parse cleanly');
  const intel = analyzeCompanyDataset(parsed.dataset, parsed.warning);

  it('preserves raw count and deduplicates S1081 accurately', () => {
    expect(intel.companyName).toBe('Tarangini Packaging Private Limited');
    expect(intel.totalRawRecords).toBe(19);
    expect(intel.duplicateCount).toBe(1);
    expect(intel.supersededCount).toBe(1);
    expect(intel.invalidCount).toBe(0);
    expect(intel.validUniqueCount).toBe(17); // 19 raw - 1 dup (S1081) - 1 superseded (S1166)
    expect(intel.anomalies.some((a) => a.code === 'DUPLICATE_FILING')).toBe(true);
    expect(intel.anomalies.some((a) => a.code === 'NON_ISO_DATE')).toBe(true);
  });

  it('normalizes mixed units (rupees, lakhs, crores) accurately to INR', () => {
    const byFy = new Map(intel.years.map((y) => [y.financialYear, y]));
    expect(byFy.get('2016-17')?.reported.revenueInr).toBe(1_840_000);
    expect(byFy.get('2016-17')?.reported.profitInr).toBe(-310_000);
    expect(byFy.get('2017-18')?.reported.revenueInr).toBe(9_640_000);
    expect(byFy.get('2018-19')?.reported.revenueInr).toBe(21_470_000);
    expect(byFy.get('2019-20')?.reported.revenueInr).toBe(19_830_000);
    expect(byFy.get('2019-20')?.reported.profitInr).toBe(-2_260_000);
    expect(byFy.get('2022-23')?.reported.revenueInr).toBe(63_800_000);
    expect(byFy.get('2022-23')?.reported.profitInr).toBe(5_400_000);
    expect(byFy.get('2024-25')?.reported.revenueInr).toBe(112_460_000);
    expect(byFy.get('2024-25')?.reported.profitInr).toBe(10_230_000);
  });

  it('resolves FY 2021-22 revision transparently (S1171 selected, S1166 retained)', () => {
    const fy2122 = intel.years.find((y) => y.financialYear === '2021-22');
    expect(fy2122?.hasConflict).toBe(true);
    expect(fy2122?.accountsFiling?.id).toBe('S1171');
    expect(fy2122?.supersededAccounts.map((s) => s.id)).toEqual(['S1166']);
    expect(fy2122?.reported.revenueInr).toBe(41_290_000);
    expect(fy2122?.reported.profitInr).toBe(2_980_000);
  });

  it('handles FY 2020-21 gap year as missing (never zero) and labels 2-year jump', () => {
    const fy2021 = intel.years.find((y) => y.financialYear === '2020-21');
    expect(fy2021?.isMissingYear).toBe(true);
    expect(fy2021?.reported.revenueInr).toBeNull();
    expect(fy2021?.events.map((e) => e.id)).toEqual(['S1130', 'S1131']);

    const fy2122 = intel.years.find((y) => y.financialYear === '2021-22');
    expect(fy2122?.reported.revenueChange.type).toBe('gap-year');
    expect(fy2122?.reported.revenueChange.periodYears).toBe(2);
    expect(fy2122?.reported.revenueChange.cagrPercent).toBeCloseTo(44.3, 1);
  });

  it('flags S1239 FY 2023-24 as suspected 100x unit mismatch without mutating raw value', () => {
    const fy2324 = intel.years.find((y) => y.financialYear === '2023-24');
    expect(fy2324?.hasSuspectedUnitError).toBe(true);
    // Strict reported remains untouched
    expect(fy2324?.reported.revenueInr).toBe(891_000);
    expect(fy2324?.reported.profitInr).toBe(77_000);
    expect(fy2324?.reported.revenueChange.percent).toBeNull();
    // Adjusted hypothesis treats as crores
    expect(fy2324?.adjusted.revenueInr).toBe(89_100_000);
    expect(fy2324?.adjusted.profitInr).toBe(7_700_000);
    expect(fy2324?.adjusted.revenueChange.percent).toBeCloseTo(39.66, 1);
    expect(fy2324?.reported.marginPercent).toBeCloseTo(fy2324?.adjusted.marginPercent ?? 0, 4);

    // Next year raw YoY is also suppressed in reported mode
    const fy2425 = intel.years.find((y) => y.financialYear === '2024-25');
    expect(fy2425?.reported.revenueChange.percent).toBeNull();
    expect(fy2425?.adjusted.revenueChange.percent).toBeCloseTo(26.22, 1);
  });

  it('detects loan repayment chronology conflict (S1190 before S1102)', () => {
    expect(intel.loans).toHaveLength(1);
    expect(intel.loans[0]?.status).toBe('chronology-conflict');
    expect(intel.loans[0]?.dayDifference).toBe(-204);
  });

  it('tracks director changes accurately', () => {
    expect(intel.directors.initialDirectors).toEqual(['Meera Joshi', 'Arvind Rao']);
    expect(intel.directors.currentDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
  });

  it('computes accurate YoY growth and sign transitions', () => {
    const byFy = new Map(intel.years.map((y) => [y.financialYear, y]));
    expect(byFy.get('2016-17')?.isPartialYear).toBe(true);
    expect(byFy.get('2017-18')?.reported.profitChange.type).toBe('turnaround-to-profit');
    expect(byFy.get('2018-19')?.reported.revenueChange.percent).toBeCloseTo(122.72, 1);
    expect(byFy.get('2019-20')?.reported.revenueChange.percent).toBeCloseTo(-7.64, 1);
    expect(byFy.get('2019-20')?.reported.profitChange.type).toBe('swing-to-loss');
    expect(byFy.get('2022-23')?.reported.revenueChange.percent).toBeCloseTo(54.52, 1);
    expect(byFy.get('2022-23')?.reported.profitChange.percent).toBeCloseTo(81.21, 1);
  });
});
