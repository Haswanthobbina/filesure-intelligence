import { describe, expect, it } from 'vitest';
import { parseDatasetJson } from '../data/loadDataset';
import { analyzeCompanyDataset } from '../analysis/analyzeCompany';

describe('JSON validation & malformed input handling', () => {
  it('rejects empty input clearly', () => {
    const res = parseDatasetJson('   ');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('EMPTY');
  });

  it('rejects invalid JSON syntax clearly', () => {
    const res = parseDatasetJson('{ broken json');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('INVALID_JSON');
  });

  it('rejects arrays and primitives at root', () => {
    const res = parseDatasetJson('[1, 2, 3]');
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('INVALID_STRUCTURE');
  });

  it('quarantines malformed records without crashing valid records', () => {
    const res = parseDatasetJson(
      JSON.stringify({
        company: 'Test Co',
        filings: [
          'not-an-object',
          { id: 'BAD-1' }, // missing form
          {
            id: 'OK-1',
            form: 'Accounts',
            filed: '2024-10-20',
            financial_year: '2023-24',
            unit: 'lakhs',
            revenue: 100,
            profit: 12,
          },
        ],
      }),
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const intel = analyzeCompanyDataset(res.dataset, res.warning);
    expect(intel.invalidCount).toBe(2);
    expect(intel.validUniqueCount).toBe(1);
    expect(intel.hasAnyAccounts).toBe(true);
    expect(intel.anomalies.some((a) => a.code === 'INVALID_RECORD')).toBe(true);
  });

  it('warns when company name is missing instead of crashing', () => {
    const res = parseDatasetJson(JSON.stringify({ filings: [] }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.warning).toBeTruthy();
    const intel = analyzeCompanyDataset(res.dataset, res.warning);
    expect(intel.companyName).toBe('Unnamed Company');
    expect(intel.hasAnyAccounts).toBe(false);
  });
});
