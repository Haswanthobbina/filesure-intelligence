import { formatDisplayDate } from '../normalisation/dates';
import { formatInr, formatPercent } from '../normalisation/units';
import type {
  DirectorSummary,
  EquityEvent,
  HeadlineSummary,
  InsightItem,
  LoanLifecycle,
  ScenarioMode,
  YearSummary,
} from '../types/filings';

export function buildInsights(
  years: YearSummary[],
  loans: LoanLifecycle[],
  directors: DirectorSummary,
  equity: EquityEvent[],
  headline: HeadlineSummary,
  scenario: ScenarioMode,
): InsightItem[] {
  const insights: InsightItem[] = [];
  const accountsYears = years.filter((y) => y.hasAccounts);

  // 1. Long-term revenue expansion
  if (headline.firstFullAccountsYear && headline.latestYear && headline.fullYearIntervalCount && headline.fullYearIntervalCount > 0) {
    const startVal = headline.firstFullAccountsYear[scenario].revenueInr;
    const endVal = headline.latestYear[scenario].revenueInr;
    if (startVal !== null && endVal !== null && startVal > 0) {
      const mult = endVal / startVal;
      insights.push({
        id: 'growth-arc',
        category: 'growth',
        tone: mult >= 1.5 ? 'positive' : 'neutral',
        title: `Revenue scaled ${mult.toFixed(1)}× across ${headline.fullYearIntervalCount} full financial years`,
        summary: `From ${formatInr(startVal, 'lakhs')} in FY ${headline.firstFullAccountsYear.financialYear} to ${formatInr(endVal, 'lakhs')} in FY ${headline.latestYear.financialYear}${headline.fullYearCagrPercent !== null ? ` (${formatPercent(headline.fullYearCagrPercent, { showSign: false })} CAGR)` : ''}.`,
        evidence: `Accounts filings ${headline.firstFullAccountsYear.accountsFiling?.id} & ${headline.latestYear.accountsFiling?.id}`,
        caveat:
          headline.earliestAccountsYear?.isPartialYear
            ? `Starts from first full year (FY ${headline.firstFullAccountsYear.financialYear}) because FY ${headline.earliestAccountsYear.financialYear} was a partial startup period.`
            : undefined,
      });
    }
  }

  // 2. Loss years & turnarounds
  const lossYears = accountsYears.filter((y) => (y[scenario].profitInr ?? 0) < 0);
  if (lossYears.length > 0) {
    const details = lossYears
      .map((y) => `FY ${y.financialYear} (${formatInr(y[scenario].profitInr, 'lakhs')}, margin ${formatPercent(y[scenario].marginPercent)})`)
      .join(' and ');
    const latestProfit = headline.latestYear?.[scenario].profitInr ?? null;
    insights.push({
      id: 'loss-periods',
      category: 'profitability',
      tone: latestProfit !== null && latestProfit > 0 ? 'caution' : 'alert',
      title: `Recorded net ${lossYears.length === 1 ? 'loss' : 'losses'} in ${lossYears.map((y) => `FY ${y.financialYear}`).join(', ')}`,
      summary: `Bottom-line losses occurred in ${details}.${latestProfit !== null && latestProfit > 0 ? ` Profitability subsequently recovered, reaching ${formatInr(latestProfit, 'lakhs')} in FY ${headline.latestYear?.financialYear}.` : ''}`,
      evidence: lossYears.map((y) => y.accountsFiling?.id).filter(Boolean).join(', '),
      caveat: lossYears.some((y) => y.isPartialYear)
        ? 'An early-stage loss during a partial incorporation year is common during initial setup.'
        : undefined,
    });
  }

  // 3. Peak profitability margin
  const validMargins = accountsYears.filter((y) => y[scenario].marginPercent !== null);
  if (validMargins.length >= 2) {
    const best = [...validMargins].sort((a, b) => (b[scenario].marginPercent ?? -Infinity) - (a[scenario].marginPercent ?? -Infinity))[0];
    if (best) {
      insights.push({
        id: 'peak-margin',
        category: 'profitability',
        tone: 'positive',
        title: `Strongest net margin in FY ${best.financialYear} at ${formatPercent(best[scenario].marginPercent, { showSign: false })}`,
        summary: `Net profit margin reached ${formatPercent(best[scenario].marginPercent, { showSign: false })} on revenue of ${formatInr(best[scenario].revenueInr, 'lakhs')} (profit: ${formatInr(best[scenario].profitInr, 'lakhs')}).`,
        evidence: `Filing ${best.accountsFiling?.id}`,
        caveat: best.hasSuspectedUnitError && scenario === 'reported'
          ? 'Note: margin ratio is unaffected by unit scaling, even though the absolute rupee figure is flagged as a suspected unit mismatch.'
          : undefined,
      });
    }
  }

  // 4. Unit anomaly alert (critical insight)
  const unitSuspects = accountsYears.filter((y) => y.hasSuspectedUnitError);
  for (const y of unitSuspects) {
    const m = y.accountsFiling?.suspectedUnitMismatch;
    if (!m) continue;
    insights.push({
      id: `unit-alert-${y.financialYear}`,
      category: 'data-integrity',
      tone: 'alert',
      title:
        scenario === 'reported'
          ? `FY ${y.financialYear} appears mislabeled in "${m.reportedUnit}" instead of "${m.suspectedUnit}"`
          : `Viewing unit-adjusted hypothesis for FY ${y.financialYear} (unverified)`,
      summary:
        scenario === 'reported'
          ? `Reported revenue of ${formatInr(y.reported.revenueInr, 'lakhs')} sits sharply below adjacent years, while its net margin (${formatPercent(y.reported.marginPercent, { showSign: false })}) aligns with surrounding years.`
          : `Under the unverified assumption that ${y.accountsFiling?.id} meant "${m.suspectedUnit}", revenue becomes ${formatInr(y.adjusted.revenueInr, 'lakhs')} and profit becomes ${formatInr(y.adjusted.profitInr, 'lakhs')}. Verify against original signed MCA PDF before relying on this.`,
      evidence: `Filing ${y.accountsFiling?.id} (raw: ${y.accountsFiling?.rawRevenue} ${m.reportedUnit} rev, ${y.accountsFiling?.rawProfit} ${m.reportedUnit} profit)`,
    });
  }

  // 5. Equity raise
  const allotments = equity.filter((e) => e.type === 'share-allotment');
  if (allotments.length > 0) {
    const totalRaised = allotments.reduce((sum, e) => sum + (e.amountInr ?? 0), 0);
    const first = allotments[0];
    insights.push({
      id: 'equity-raise',
      category: 'capital',
      tone: 'neutral',
      title: `Raised ${formatInr(totalRaised, 'lakhs')} in external or additional equity`,
      summary: allotments
        .map((e) => `${formatInr(e.amountInr, 'lakhs')} via ${e.shares?.toLocaleString('en-IN') ?? '—'} shares on ${formatDisplayDate(e.dateIso, e.rawDate)}${e.impliedPricePerShare !== null ? ` (implied ₹${e.impliedPricePerShare.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/share)` : ''}`)
        .join('; ') + '.',
      evidence: allotments.map((e) => e.filingId).join(', '),
      caveat: first && headline.incorporationDateIso ? 'Implied price per share assumes equal allotment price across issued shares; face value vs. premium split is not reported in the JSON.' : undefined,
    });
  }

  // 6. Shareholder expansion (honest about missing intermediate returns)
  if (
    headline.previousShareholderCount !== null &&
    headline.latestShareholderCount !== null &&
    headline.latestShareholderCount !== headline.previousShareholderCount
  ) {
    insights.push({
      id: 'shareholder-shift',
      category: 'governance',
      tone: 'neutral',
      title: `Shareholder base expanded from ${headline.previousShareholderCount} to ${headline.latestShareholderCount}`,
      summary: `Last reported at ${headline.previousShareholderCount} shareholders in FY ${headline.previousShareholderYear} and at ${headline.latestShareholderCount} in FY ${headline.latestShareholderYear}.`,
      evidence: 'Annual return filings',
      caveat: 'Intermediate Annual returns are absent, so the exact year new shareholders joined cannot be verified from this file alone.',
    });
  }

  // 7. Board transition
  const transitions = directors.events.filter((e) => e.action !== 'founding');
  if (transitions.length > 0) {
    const resigned = transitions.filter((e) => e.action === 'resigned');
    const appointed = transitions.filter((e) => e.action === 'appointed');
    insights.push({
      id: 'board-transition',
      category: 'governance',
      tone: 'neutral',
      title: `Leadership transition: ${resigned.length} exit, ${appointed.length} appointment`,
      summary: `${resigned.map((e) => `${e.name} exited (${formatDisplayDate(e.dateIso, e.rawDate)})`).join(', ')}${resigned.length && appointed.length ? '; ' : ''}${appointed.map((e) => `${e.name} joined (${formatDisplayDate(e.dateIso, e.rawDate)})`).join(', ')}. Current inferred board: ${directors.currentDirectors.join(', ') || 'Unknown'}.`,
      evidence: transitions.map((e) => e.filingId).join(', '),
    });
  }

  // 8. Loan lifecycle
  for (const loan of loans) {
    if (loan.status === 'chronology-conflict') {
      insights.push({
        id: `loan-${loan.key}`,
        category: 'debt',
        tone: 'caution',
        title: `${formatInr(loan.amountInr, 'crores')} ${loan.lender} loan status is uncertain`,
        summary: loan.explanation,
        evidence: [loan.registered?.id, loan.repaid?.id].filter(Boolean).join(', '),
        caveat: 'Confirm the actual satisfaction date against the MCA Index of Charges (CHG-4) before assessing current leverage.',
      });
    } else if (loan.status === 'active-unrepaid') {
      insights.push({
        id: `loan-${loan.key}`,
        category: 'debt',
        tone: 'neutral',
        title: `${formatInr(loan.amountInr, 'crores')} loan from ${loan.lender} has no repayment filing`,
        summary: loan.explanation,
        evidence: loan.registered?.id ?? 'Loan filing',
      });
    }
  }

  return insights;
}
