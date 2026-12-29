import { formatInr, formatRawAmount } from '../normalisation/units';
import { LARGE_DATASET_THRESHOLD } from '../data/loadDataset';
import type {
  AnomalyItem,
  AnomalySeverity,
  InvalidRecordIssue,
  LoanLifecycle,
  MoneyUnit,
  NormalizedFiling,
  YearSummary,
} from '../types/filings';

const SEVERITY_ORDER: Record<AnomalySeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

const SEVERITY_PENALTY: Record<AnomalySeverity, number> = {
  critical: 22,
  high: 10,
  medium: 5,
  low: 2,
  info: 0,
};

export interface AnomalyBuildInput {
  totalRawRecords: number;
  filings: NormalizedFiling[];
  invalidRecords: InvalidRecordIssue[];
  years: YearSummary[];
  loans: LoanLifecycle[];
  availableUnits: MoneyUnit[];
}

export function buildAnomalies(input: AnomalyBuildInput): {
  anomalies: AnomalyItem[];
  dataQualityScore: number;
} {
  const anomalies: AnomalyItem[] = [];
  const { filings, invalidRecords, years, loans, availableUnits, totalRawRecords } = input;

  // 1. Large dataset informational flag
  if (totalRawRecords > LARGE_DATASET_THRESHOLD) {
    anomalies.push({
      id: 'large-dataset',
      code: 'LARGE_DATASET',
      severity: 'info',
      title: `Large filing dataset (${totalRawRecords.toLocaleString('en-IN')} records)`,
      affectedIds: [],
      affectedYears: [],
      whatIsWrong: `Dataset exceeds the standard ${LARGE_DATASET_THRESHOLD}-record threshold.`,
      whyItMatters: 'Rendering every raw row simultaneously can slow down mobile browsers.',
      howHandled: 'Processing runs with memoized analysis and paginated table rendering (50 rows per page).',
      affectsCalculations: false,
    });
  }

  // 2. Quarantined malformed records
  if (invalidRecords.length > 0) {
    anomalies.push({
      id: 'invalid-records',
      code: 'INVALID_RECORD',
      severity: 'high',
      title: `${invalidRecords.length} malformed filing ${invalidRecords.length === 1 ? 'record' : 'records'} quarantined`,
      affectedIds: invalidRecords.map((r) => r.id),
      affectedYears: [],
      whatIsWrong: invalidRecords.map((r) => `Row #${r.rowIndex} (${r.id}): ${r.reason}`).join(' | '),
      whyItMatters: 'Broken schema entries could crash calculations or distort totals.',
      howHandled: 'Quarantined individually without halting the rest of the company analysis. Visible in the Data Quality panel.',
      affectsCalculations: false,
    });
  }

  // 3. Suspected unit mismatch (e.g., S1239 FY 2023-24)
  for (const f of filings) {
    if (f.status !== 'active' || !f.suspectedUnitMismatch) continue;
    const m = f.suspectedUnitMismatch;
    anomalies.push({
      id: `unit-mismatch-${f.id}`,
      code: 'SUSPECTED_UNIT_ERROR',
      severity: 'critical',
      title: `Suspected ${m.factor}× unit label error in FY ${f.financialYear} (${f.id})`,
      affectedIds: [f.id],
      affectedYears: f.financialYear ? [f.financialYear] : [],
      whatIsWrong: `Filed as ${formatRawAmount(f.rawRevenue, f.unit, f.rawUnit)} revenue and ${formatRawAmount(f.rawProfit, f.unit, f.rawUnit)} profit — labelled "${m.reportedUnit}" instead of likely "${m.suspectedUnit}".`,
      whyItMatters: `Treated literally, this creates an artificial crash and rebound in YoY growth charts and corrupts headline comparisons.`,
      howHandled: `Source values are preserved untouched. Headline YoY percentages involving FY ${f.financialYear} are suppressed. An optional "Unit-Adjusted Scenario (If ${m.suspectedUnit})" toggle lets reviewers inspect ${formatInr(m.adjustedRevenueInr, 'lakhs')} rev / ${formatInr(m.adjustedProfitInr, 'lakhs')} profit transparently.`,
      affectsCalculations: true,
      details: m.rationale,
    });
  }

  // 4. Unknown unit labels
  const unknownUnitFilings = filings.filter((f) => f.rawUnit && !f.unit);
  if (unknownUnitFilings.length > 0) {
    anomalies.push({
      id: 'unknown-units',
      code: 'UNKNOWN_UNIT',
      severity: 'high',
      title: `Unrecognized unit in ${unknownUnitFilings.map((f) => f.id).join(', ')}`,
      affectedIds: unknownUnitFilings.map((f) => f.id),
      affectedYears: unknownUnitFilings.map((f) => f.financialYear).filter((y): y is string => Boolean(y)),
      whatIsWrong: unknownUnitFilings.map((f) => `${f.id}: "${f.rawUnit}"`).join(', '),
      whyItMatters: 'Unknown units cannot be converted safely to INR.',
      howHandled: 'Values are retained as raw numbers and excluded from normalized INR charts rather than guessing.',
      affectsCalculations: true,
    });
  }

  // 5. Mixed units across Accounts filings
  if (availableUnits.length > 1) {
    const unitYears = new Map<MoneyUnit, string[]>();
    for (const y of years) {
      const u = y.accountsFiling?.unit;
      if (!u) continue;
      const list = unitYears.get(u) ?? [];
      list.push(y.financialYear);
      unitYears.set(u, list);
    }
    const breakdown = Array.from(unitYears.entries())
      .map(([u, fys]) => `${u} (${fys.join(', ')})`)
      .join('; ');
    anomalies.push({
      id: 'mixed-units',
      code: 'MIXED_UNITS',
      severity: 'high',
      title: `Inconsistent monetary units across Accounts filings (${availableUnits.join(', ')})`,
      affectedIds: years.filter((y) => y.accountsFiling).map((y) => y.accountsFiling!.id),
      affectedYears: years.filter((y) => y.accountsFiling).map((y) => y.financialYear),
      whatIsWrong: `Accounts filings switch reporting units across years: ${breakdown}.`,
      whyItMatters: 'Comparing raw reported numbers directly mixes scales by 100× to 1,00,00,000×.',
      howHandled: 'All valid figures are converted to canonical INR before analysis and formatted in a single consistent unit across charts and tables. Original raw values and units remain visible in the ledger.',
      affectsCalculations: true,
    });
  }

  // 6. Conflicting / Revised Accounts filings
  for (const y of years) {
    if (!y.hasConflict || !y.accountsFiling) continue;
    const winner = y.accountsFiling;
    for (const sup of y.supersededAccounts) {
      const revDiff =
        winner.revenueInr !== null && sup.revenueInr !== null
          ? formatInr(winner.revenueInr - sup.revenueInr, 'lakhs', { showSign: true })
          : '—';
      const profDiff =
        winner.profitInr !== null && sup.profitInr !== null
          ? formatInr(winner.profitInr - sup.profitInr, 'lakhs', { showSign: true })
          : '—';
      anomalies.push({
        id: `conflict-${y.financialYear}-${sup.id}`,
        code: 'CONFLICTING_ACCOUNTS',
        severity: 'high',
        title: `Revised Accounts filing for FY ${y.financialYear} (${sup.id} vs ${winner.id})`,
        affectedIds: [sup.id, winner.id],
        affectedYears: [y.financialYear],
        whatIsWrong: `Two Accounts filings exist for FY ${y.financialYear}: original ${sup.id} (${sup.date.iso ?? sup.date.raw}: ${formatInr(sup.revenueInr, 'lakhs')} rev / ${formatInr(sup.profitInr, 'lakhs')} profit) and ${winner.id} (${winner.date.iso ?? winner.date.raw}${winner.note ? `, note: "${winner.note}"` : ''}: ${formatInr(winner.revenueInr, 'lakhs')} rev / ${formatInr(winner.profitInr, 'lakhs')} profit).`,
        whyItMatters: 'Summing or randomly choosing between filings would distort financial trends.',
        howHandled: `Selected ${winner.id} under a transparent rule (explicit "Revised" note, then later filing date). ${sup.id} is retained as Superseded with exact delta (${revDiff} revenue, ${profDiff} profit).`,
        affectsCalculations: true,
      });
    }
  }

  // 7. Loan chronology anomalies
  for (const loan of loans) {
    if (loan.status === 'chronology-conflict') {
      anomalies.push({
        id: `loan-chrono-${loan.key}`,
        code: 'LOAN_CHRONOLOGY_CONFLICT',
        severity: 'high',
        title: `Loan repayment dated before registration (${loan.lender})`,
        affectedIds: [loan.registered?.id, loan.repaid?.id].filter((x): x is string => Boolean(x)),
        affectedYears: [],
        whatIsWrong: loan.explanation,
        whyItMatters: 'Prevents confirming whether the debt obligation is currently closed or active, and indicates a likely date-entry error in the source filing.',
        howHandled: 'Original filing dates are preserved untouched — never rewritten. The loan is marked "Chronology Conflict (Uncertain)" in the Capital & Debt section.',
        affectsCalculations: false,
      });
    }
  }

  // 8. Missing financial years (gap years)
  const missingYears = years.filter((y) => y.isMissingYear);
  if (missingYears.length > 0) {
    anomalies.push({
      id: 'missing-fys',
      code: 'MISSING_FINANCIAL_YEAR',
      severity: 'high',
      title: `Missing financial ${missingYears.length === 1 ? 'year' : 'years'}: ${missingYears.map((y) => y.financialYear).join(', ')}`,
      affectedIds: [],
      affectedYears: missingYears.map((y) => y.financialYear),
      whatIsWrong: `No Accounts or Annual return filings exist in the dataset for ${missingYears.map((y) => `FY ${y.financialYear}`).join(', ')}.`,
      whyItMatters: 'Treating missing years as zero would show fake crashes; ignoring the gap would mislabel a 2-year jump as 1-year YoY growth.',
      howHandled: 'Rendered explicitly as missing/gap years (never ₹0). Comparisons across missing intervals are labelled as multi-year changes with CAGR rather than YoY growth.',
      affectsCalculations: true,
    });
  }

  // 9. Duplicate filings
  const duplicates = filings.filter((f) => f.status === 'duplicate');
  if (duplicates.length > 0) {
    anomalies.push({
      id: 'duplicates',
      code: 'DUPLICATE_FILING',
      severity: 'medium',
      title: `${duplicates.length} duplicate ${duplicates.length === 1 ? 'filing' : 'filings'} deduplicated (${duplicates.map((d) => d.id).join(', ')})`,
      affectedIds: duplicates.map((d) => d.id),
      affectedYears: Array.from(new Set(duplicates.map((d) => d.financialYear).filter((y): y is string => Boolean(y)))),
      whatIsWrong: duplicates.map((d) => d.statusReason ?? `Duplicate entry ${d.id} at row #${d.rowIndex}`).join(' '),
      whyItMatters: 'Counting duplicate filings twice inflates filing counts and can distort timeline clarity.',
      howHandled: 'Collapsed to one canonical active record after date normalization; original duplicate row remains traceable in the Filing Ledger.',
      affectsCalculations: false,
    });
  }

  // 10. Missing Annual returns across observed FYs
  const yearsWithMissingAR = years.filter((y) => !y.hasAnnualReturn && !y.isMissingYear);
  if (yearsWithMissingAR.length > 0 && years.some((y) => y.hasAnnualReturn)) {
    anomalies.push({
      id: 'missing-annual-returns',
      code: 'MISSING_ANNUAL_RETURNS',
      severity: 'medium',
      title: `Annual return absent for ${yearsWithMissingAR.length} reported financial ${yearsWithMissingAR.length === 1 ? 'year' : 'years'}`,
      affectedIds: [],
      affectedYears: yearsWithMissingAR.map((y) => y.financialYear),
      whatIsWrong: `Shareholder counts are missing for ${yearsWithMissingAR.map((y) => `FY ${y.financialYear}`).join(', ')}.`,
      whyItMatters: 'Prevents pinpointing the exact year when ownership structure changed.',
      howHandled: 'Shareholder counts are never interpolated or carried forward as verified facts. Only explicitly reported snapshots are displayed.',
      affectsCalculations: false,
    });
  }

  // 11. Non-ISO date formatting
  const nonIsoFilings = filings.filter((f) => f.date.format === 'dmy-slash' || f.date.format === 'dmy-dash');
  if (nonIsoFilings.length > 0) {
    anomalies.push({
      id: 'non-iso-dates',
      code: 'NON_ISO_DATE',
      severity: 'low',
      title: `Non-ISO date format normalized in ${nonIsoFilings.map((f) => f.id).join(', ')}`,
      affectedIds: nonIsoFilings.map((f) => f.id),
      affectedYears: Array.from(new Set(nonIsoFilings.map((f) => f.financialYear).filter((y): y is string => Boolean(y)))),
      whatIsWrong: nonIsoFilings.map((f) => `${f.id} uses "${f.date.raw}" instead of ISO YYYY-MM-DD`).join('; '),
      whyItMatters: 'Standard JavaScript Date parsing fails or swaps month/day on DD/MM/YYYY strings.',
      howHandled: 'Parsed via explicit ISO & Indian DD/MM/YYYY calendar validator; both raw and normalized dates are preserved.',
      affectsCalculations: false,
    });
  }

  // 12. Invalid dates
  const invalidDateFilings = filings.filter((f) => f.date.format === 'invalid' || f.date.format === 'missing');
  if (invalidDateFilings.length > 0) {
    anomalies.push({
      id: 'invalid-dates',
      code: 'INVALID_DATE',
      severity: 'medium',
      title: `${invalidDateFilings.length} filing ${invalidDateFilings.length === 1 ? 'record has' : 'records have'} invalid or missing dates`,
      affectedIds: invalidDateFilings.map((f) => f.id),
      affectedYears: Array.from(new Set(invalidDateFilings.map((f) => f.financialYear).filter((y): y is string => Boolean(y)))),
      whatIsWrong: invalidDateFilings.map((f) => `${f.id}: ${f.date.error ?? 'Missing date'}`).join('; '),
      whyItMatters: 'Chronological ordering and filing-delay checks cannot be computed for undated records.',
      howHandled: 'Retained in the ledger with "Unknown date" warning instead of guessing.',
      affectsCalculations: false,
    });
  }

  // 13. Late filing timing shifts (informational)
  for (const y of years) {
    if (!y.hasLateFiling || !y.accountsFiling) continue;
    anomalies.push({
      id: `late-filing-${y.accountsFiling.id}`,
      code: 'LATE_FILING_TIMING',
      severity: 'info',
      title: `Delayed Accounts filing timing for FY ${y.financialYear} (${y.accountsFiling.id})`,
      affectedIds: [y.accountsFiling.id],
      affectedYears: [y.financialYear],
      whatIsWrong: `Filed on ${y.accountsFiling.date.iso}, significantly later than the typical late-October MCA Accounts window.`,
      whyItMatters: 'May reflect statutory extensions (such as pandemic relief periods) or late preparation — worth reviewing without assuming non-compliance.',
      howHandled: 'Flagged neutrally as an informational observation; no penalty or default is inferred from the date alone.',
      affectsCalculations: false,
    });
  }

  // 14. Partial first year
  for (const y of years) {
    if (!y.isPartialYear || !y.accountsFiling) continue;
    anomalies.push({
      id: `partial-year-${y.financialYear}`,
      code: 'PARTIAL_FIRST_YEAR',
      severity: 'info',
      title: `Partial operating period in FY ${y.financialYear} (~${y.partialYearDays ?? '—'} days)`,
      affectedIds: [y.accountsFiling.id],
      affectedYears: [y.financialYear],
      whatIsWrong: `Company was incorporated mid-year, so FY ${y.financialYear} reflects less than a full 12-month operating period.`,
      whyItMatters: 'Comparing the next full financial year against a partial startup base inflates YoY growth percentages.',
      howHandled: 'Next-year YoY comparison is annotated "vs. partial prior year" and full-year CAGR calculations start from the first full FY.',
      affectsCalculations: true,
    });
  }

  anomalies.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  const totalPenalty = anomalies.reduce((sum, a) => sum + SEVERITY_PENALTY[a.severity], 0);
  const dataQualityScore = Math.max(0, Math.min(100, 100 - totalPenalty));

  return { anomalies, dataQualityScore };
}
