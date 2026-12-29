import { describe, expect, it } from 'vitest';
import { computeMargin, computeProfitChange, computeRevenueChange } from '../analysis/financials';
import { analyzeCompanyDataset } from '../analysis/analyzeCompany';
import { LARGE_DATASET_THRESHOLD } from '../data/loadDataset';

describe('financial calculation edge cases', () => {
  it('never divides by zero for revenue or profit growth', () => {
    const revFromZero = computeRevenueChange(500_000, 0, 1);
    expect(revFromZero.percent).toBeNull();
    expect(revFromZero.type).toBe('from-zero');

    const profFromZero = computeProfitChange(100_000, 0, 1);
    expect(profFromZero.percent).toBeNull();
    expect(profFromZero.type).toBe('from-zero');

    expect(computeMargin(100, 0)).toBeNull();
  });

  it('handles negative base profit accurately using absolute denominator', () => {
    const turnaround = computeProfitChange(410_000, -310_000, 1);
    expect(turnaround.type).toBe('turnaround-to-profit');
    expect(turnaround.deltaInr).toBe(720_000);
    expect(turnaround.percent).toBeCloseTo(232.26, 1);

    const narrowed = computeProfitChange(-100_000, -300_000, 1);
    expect(narrowed.type).toBe('loss-narrowed');
    expect(narrowed.deltaInr).toBe(200_000);
  });

  it('processes unusually large datasets cleanly and flags them', () => {
    const count = LARGE_DATASET_THRESHOLD + 250;
    const filings = Array.from({ length: count }, (_, i) => ({
      id: `L${i + 1}`,
      form: 'Share allotment',
      filed: '2022-05-10',
      financial_year: null,
      shares: 100,
      raised_inr: 10_000,
    }));

    const intel = analyzeCompanyDataset({ company: 'Large Corp', filings });
    expect(intel.isLargeDataset).toBe(true);
    expect(intel.totalRawRecords).toBe(count);
    expect(intel.anomalies.some((a) => a.code === 'LARGE_DATASET')).toBe(true);
  });
});
