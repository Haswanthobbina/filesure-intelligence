import { describe, expect, it } from 'vitest';
import { analyzeCompanyDataset } from '../analysis/analyzeCompany';
import { computeProfitChange } from '../analysis/financials';

describe('anomaly detection & software edge-case coverage', () => {
  it('scores a spotless dataset at 100 with zero anomalies', () => {
    const intel = analyzeCompanyDataset({
      company: 'Clean Ledger Pvt Ltd',
      filings: [
        {
          id: 'C1',
          form: 'Accounts',
          filed: '2023-10-20',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 120,
          profit: 15,
        },
        {
          id: 'C2',
          form: 'Annual return',
          filed: '2023-11-20',
          financial_year: '2022-23',
          shareholders: 2,
        },
        {
          id: 'C3',
          form: 'Accounts',
          filed: '2024-10-22',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 150,
          profit: 21,
        },
        {
          id: 'C4',
          form: 'Annual return',
          filed: '2024-11-18',
          financial_year: '2023-24',
          shareholders: 2,
        },
      ],
    });

    expect(intel.anomalies).toHaveLength(0);
    expect(intel.dataQualityScore).toBe(100);
    expect(intel.headline.reported.revenueMultiple).toBeCloseTo(1.25, 2);
  });

  it('flags unknown monetary units and excludes them from INR totals', () => {
    const intel = analyzeCompanyDataset({
      company: 'Unknown Unit Co',
      filings: [
        {
          id: 'U1',
          form: 'Accounts',
          filed: '2024-10-10',
          financial_year: '2023-24',
          unit: 'millions',
          revenue: 5.5,
          profit: 1.2,
        },
      ],
    });

    expect(intel.anomalies.some((a) => a.code === 'UNKNOWN_UNIT')).toBe(true);
    expect(intel.years[0]?.reported.revenueInr).toBeNull();
    expect(intel.years[0]?.accountsFiling?.rawRevenue).toBe(5.5);
  });

  it('flags invalid calendar dates without crashing or dropping the record', () => {
    const intel = analyzeCompanyDataset({
      company: 'Bad Date Co',
      filings: [
        {
          id: 'D1',
          form: 'Share allotment',
          filed: '31/02/2023',
          financial_year: null,
          shares: 100,
          raised_inr: 50000,
        },
      ],
    });

    expect(intel.anomalies.some((a) => a.code === 'INVALID_DATE')).toBe(true);
    expect(intel.validUniqueCount).toBe(1);
    expect(intel.filings[0]?.date.iso).toBeNull();
  });

  it('classifies unrepaid loans and orphan repayments cleanly', () => {
    const intel = analyzeCompanyDataset({
      company: 'Debt States Co',
      filings: [
        {
          id: 'L1',
          form: 'Loan registered',
          filed: '2022-04-10',
          financial_year: null,
          lender: 'Alpha Bank',
          amount_inr: 5000000,
        },
        {
          id: 'L2',
          form: 'Loan repaid',
          filed: '2023-05-01',
          financial_year: null,
          lender: 'Beta Bank',
          amount_inr: 2000000,
        },
      ],
    });

    expect(intel.loans).toHaveLength(2);
    expect(intel.loans.find((l) => l.lender === 'Alpha Bank')?.status).toBe('active-unrepaid');
    expect(intel.loans.find((l) => l.lender === 'Beta Bank')?.status).toBe('repayment-without-registration');
  });

  it('flags delayed Accounts filing timing neutrally', () => {
    const intel = analyzeCompanyDataset({
      company: 'Late Filing Co',
      filings: [
        {
          id: 'LF1',
          form: 'Accounts',
          filed: '2024-01-15',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 50,
          profit: 5,
        },
      ],
    });

    const flag = intel.anomalies.find((a) => a.code === 'LATE_FILING_TIMING');
    expect(flag).toBeDefined();
    expect(flag?.severity).toBe('info');
    expect(flag?.affectsCalculations).toBe(false);
  });

  it('distinguishes loss widened vs loss narrowed', () => {
    const widened = computeProfitChange(-500_000, -200_000, 1);
    expect(widened.type).toBe('loss-widened');
    expect(widened.deltaInr).toBe(-300_000);

    const narrowed = computeProfitChange(-150_000, -400_000, 1);
    expect(narrowed.type).toBe('loss-narrowed');
    expect(narrowed.deltaInr).toBe(250_000);
  });

  it('handles zero-profit breakeven base safely', () => {
    const toProfit = computeProfitChange(100_000, 0, 1);
    expect(toProfit.percent).toBeNull();
    expect(toProfit.label).toBe('Profit from breakeven');

    const toLoss = computeProfitChange(-100_000, 0, 1);
    expect(toLoss.percent).toBeNull();
    expect(toLoss.label).toBe('Loss from breakeven');
  });

  it('generates distinct scenario insights when unit-adjusted mode is toggled', () => {
    const intel = analyzeCompanyDataset({
      company: 'Unit Shift Co',
      filings: [
        { id: 'A1', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'crores', revenue: 6, profit: 0.5 },
        { id: 'A2', form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'lakhs', revenue: 8, profit: 0.7 },
        { id: 'A3', form: 'Accounts', filed: '2025-10-20', financial_year: '2024-25', unit: 'lakhs', revenue: 1000, profit: 90 },
      ],
    });

    const reportedAlert = intel.insights.reported.find((i) => i.category === 'data-integrity');
    const adjustedAlert = intel.insights.adjusted.find((i) => i.category === 'data-integrity');
    expect(reportedAlert?.title).toContain('mislabeled');
    expect(adjustedAlert?.title).toContain('unverified');
  });
});
