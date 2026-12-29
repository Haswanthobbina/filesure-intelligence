import { diffDaysIso, formatDisplayDate, formatFyLabel, getFyEndDateIso } from '../normalisation/dates';
import { normaliseFilings } from '../normalisation/normalise';
import { formatInr, formatPercent } from '../normalisation/units';
import { LARGE_DATASET_THRESHOLD } from '../data/loadDataset';
import {
  computeCagr,
  computeMargin,
  computeProfitChange,
  computeRevenueChange,
  detectUnitMismatches,
  emptyYearFinancials,
} from './financials';
import { buildAnomalies } from './anomalies';
import { buildInsights } from './insights';
import type {
  CompanyIntelligence,
  DirectorEvent,
  DirectorSummary,
  EquityEvent,
  HeadlineSummary,
  LoanLifecycle,
  MoneyUnit,
  NormalizedFiling,
  RawDataset,
  ScenarioMode,
  YearSummary,
} from '../types/filings';

function buildLoans(filings: NormalizedFiling[]): LoanLifecycle[] {
  const active = filings.filter((f) => f.status === 'active');
  const registered = active.filter((f) => f.formKey.includes('loan') && f.formKey.includes('register'));
  const repaid = active.filter((f) => f.formKey.includes('loan') && f.formKey.includes('repaid'));

  const usedRepaid = new Set<string>();
  const loans: LoanLifecycle[] = [];

  for (const reg of registered) {
    const lender = reg.lender ?? 'Unknown lender';
    const match = repaid.find(
      (rep) =>
        !usedRepaid.has(rep.uid) &&
        (rep.lender ?? '').toLowerCase() === lender.toLowerCase() &&
        rep.amountInr === reg.amountInr,
    );

    if (match) {
      usedRepaid.add(match.uid);
      const dayDiff = diffDaysIso(reg.date.iso, match.date.iso);
      const isConflict = dayDiff !== null && dayDiff < 0;
      loans.push({
        key: `${reg.id}-${match.id}`,
        lender,
        amountInr: reg.amountInr,
        registered: reg,
        repaid: match,
        status: isConflict ? 'chronology-conflict' : 'repaid',
        dayDifference: dayDiff,
        explanation: isConflict
          ? `Loan repayment (${match.id}, filed ${formatDisplayDate(match.date.iso, match.date.raw)}) is dated ${Math.abs(dayDiff!)} days before the loan registration (${reg.id}, filed ${formatDisplayDate(reg.date.iso, reg.date.raw)}), even though ID ${match.id} appears sequentially after ${reg.id}.`
          : `Registered on ${formatDisplayDate(reg.date.iso, reg.date.raw)} (${reg.id}) and repaid on ${formatDisplayDate(match.date.iso, match.date.raw)} (${match.id})${dayDiff !== null ? ` (${dayDiff} days later)` : ''}.`,
      });
    } else {
      loans.push({
        key: reg.id,
        lender,
        amountInr: reg.amountInr,
        registered: reg,
        repaid: null,
        status: 'active-unrepaid',
        dayDifference: null,
        explanation: `Registered on ${formatDisplayDate(reg.date.iso, reg.date.raw)} (${reg.id}). No matching repayment filing appears in this dataset.`,
      });
    }
  }

  for (const rep of repaid) {
    if (usedRepaid.has(rep.uid)) continue;
    loans.push({
      key: rep.id,
      lender: rep.lender ?? 'Unknown lender',
      amountInr: rep.amountInr,
      registered: null,
      repaid: rep,
      status: 'repayment-without-registration',
      dayDifference: null,
      explanation: `Repayment recorded on ${formatDisplayDate(rep.date.iso, rep.date.raw)} (${rep.id}) with no matching loan registration in this dataset.`,
    });
  }

  return loans;
}

function buildDirectors(filings: NormalizedFiling[]): DirectorSummary {
  const active = filings
    .filter((f) => f.status === 'active')
    .sort((a, b) => (a.date.iso ?? '9999').localeCompare(b.date.iso ?? '9999') || a.rowIndex - b.rowIndex);

  const initialDirectors: string[] = [];
  const currentSet = new Set<string>();
  const events: DirectorEvent[] = [];

  for (const f of active) {
    if (f.formKey === 'incorporation' && f.directors && f.directors.length > 0) {
      for (const name of f.directors) {
        if (!initialDirectors.includes(name)) initialDirectors.push(name);
        currentSet.add(name);
        events.push({
          dateIso: f.date.iso,
          rawDate: f.date.raw,
          action: 'founding',
          name,
          filingId: f.id,
        });
      }
    } else if (f.formKey.includes('director') && (f.formKey.includes('left') || f.formKey.includes('resign')) && f.directorName) {
      currentSet.delete(f.directorName);
      events.push({
        dateIso: f.date.iso,
        rawDate: f.date.raw,
        action: 'resigned',
        name: f.directorName,
        filingId: f.id,
      });
    } else if (f.formKey.includes('director') && (f.formKey.includes('join') || f.formKey.includes('appoint')) && f.directorName) {
      currentSet.add(f.directorName);
      events.push({
        dateIso: f.date.iso,
        rawDate: f.date.raw,
        action: 'appointed',
        name: f.directorName,
        filingId: f.id,
      });
    }
  }

  return {
    initialDirectors,
    currentDirectors: Array.from(currentSet),
    events,
  };
}

function buildEquity(filings: NormalizedFiling[]): EquityEvent[] {
  return filings
    .filter((f) => f.status === 'active')
    .filter((f) => f.formKey === 'incorporation' || f.formKey.includes('allotment'))
    .sort((a, b) => (a.date.iso ?? '9999').localeCompare(b.date.iso ?? '9999'))
    .map((f): EquityEvent => {
      if (f.formKey === 'incorporation') {
        return {
          filingId: f.id,
          dateIso: f.date.iso,
          rawDate: f.date.raw,
          type: 'incorporation',
          amountInr: f.capitalInr,
          shares: null,
          impliedPricePerShare: null,
          directors: f.directors,
        };
      }
      const implied =
        f.raisedInr !== null && f.shares !== null && f.shares > 0
          ? f.raisedInr / f.shares
          : null;
      return {
        filingId: f.id,
        dateIso: f.date.iso,
        rawDate: f.date.raw,
        type: 'share-allotment',
        amountInr: f.raisedInr,
        shares: f.shares,
        impliedPricePerShare: implied,
      };
    });
}

function buildHeadline(
  years: YearSummary[],
  equity: EquityEvent[],
  incorporationDateIso: string | null,
  companyName: string,
  scenario: ScenarioMode,
): HeadlineSummary {
  const accountsYears = years.filter((y) => y.hasAccounts);
  const earliestAccountsYear = accountsYears[0] ?? null;
  const firstFullAccountsYear = accountsYears.find((y) => !y.isPartialYear) ?? earliestAccountsYear;
  const latestYear = accountsYears[accountsYears.length - 1] ?? null;

  let revenueMultiple: number | null = null;
  let fullYearCagrPercent: number | null = null;
  let fullYearIntervalCount: number | null = null;

  if (firstFullAccountsYear && latestYear && latestYear.startYear > firstFullAccountsYear.startYear) {
    const startRev = firstFullAccountsYear[scenario].revenueInr;
    const endRev = latestYear[scenario].revenueInr;
    fullYearIntervalCount = latestYear.startYear - firstFullAccountsYear.startYear;
    if (startRev !== null && endRev !== null && startRev > 0) {
      revenueMultiple = endRev / startRev;
      fullYearCagrPercent = computeCagr(startRev, endRev, fullYearIntervalCount);
    }
  }

  const profitableYears = accountsYears.filter((y) => (y[scenario].profitInr ?? -1) > 0).length;
  const lossYears = accountsYears.filter((y) => (y[scenario].profitInr ?? 0) < 0).length;
  const missingYearsCount = years.filter((y) => y.isMissingYear).length;

  const allotments = equity.filter((e) => e.type === 'share-allotment' && e.amountInr !== null);
  const totalEquityRaisedInr =
    allotments.length > 0 ? allotments.reduce((sum, e) => sum + (e.amountInr ?? 0), 0) : null;

  const shYears = years.filter((y) => y.shareholders !== null);
  const latestSh = shYears[shYears.length - 1] ?? null;
  const prevSh = shYears.length >= 2 ? shYears[shYears.length - 2] ?? null : null;

  // Build crisp 1-minute executive narrative
  const parts: string[] = [];
  if (incorporationDateIso) {
    parts.push(`${companyName} was incorporated on ${formatDisplayDate(incorporationDateIso)}.`);
  }
  if (earliestAccountsYear && latestYear) {
    const latestRev = latestYear[scenario].revenueInr;
    const latestProf = latestYear[scenario].profitInr;
    parts.push(
      `By FY ${latestYear.financialYear}, reported revenue reached ${formatInr(latestRev, 'crores')} (${formatInr(latestRev, 'lakhs')}) with net profit of ${formatInr(latestProf, 'lakhs')} (${formatPercent(latestYear[scenario].marginPercent, { showSign: false })} margin).`,
    );
  }
  if (revenueMultiple !== null && fullYearIntervalCount && firstFullAccountsYear) {
    parts.push(
      `Between full years FY ${firstFullAccountsYear.financialYear} and FY ${latestYear?.financialYear}, revenue expanded ${revenueMultiple.toFixed(1)}×${fullYearCagrPercent !== null ? ` (${formatPercent(fullYearCagrPercent, { showSign: false })} CAGR)` : ''}.`,
    );
  }
  if (missingYearsCount > 0 || years.some((y) => y.hasSuspectedUnitError)) {
    const flags: string[] = [];
    if (missingYearsCount > 0) flags.push(`${missingYearsCount} missing financial year`);
    if (years.some((y) => y.hasSuspectedUnitError)) flags.push('a suspected unit-label error in FY ' + years.filter((y) => y.hasSuspectedUnitError).map((y) => y.financialYear).join(', '));
    parts.push(`Reviewers should note ${flags.join(' and ')} flagged in the Data Quality Report.`);
  }

  return {
    latestYear,
    earliestAccountsYear,
    firstFullAccountsYear,
    revenueMultiple,
    fullYearCagrPercent,
    fullYearIntervalCount,
    profitableYears,
    lossYears,
    missingYearsCount,
    totalEquityRaisedInr,
    incorporationDateIso,
    latestShareholderCount: latestSh?.shareholders ?? null,
    latestShareholderYear: latestSh?.financialYear ?? null,
    previousShareholderCount: prevSh?.shareholders ?? null,
    previousShareholderYear: prevSh?.financialYear ?? null,
    narrative: parts.join(' '),
  };
}

export function analyzeCompanyDataset(dataset: RawDataset, datasetWarning?: string): CompanyIntelligence {
  const companyName = dataset.company?.trim() || 'Unnamed Company';
  const sourceNote = typeof dataset.note === 'string' && dataset.note.trim() ? dataset.note.trim() : null;

  const { filings, invalidRecords, duplicateCount, supersededCount } = normaliseFilings(dataset.filings);
  const activeFilings = filings.filter((f) => f.status === 'active');

  // Identify incorporation date (if present)
  const incFiling = activeFilings.find((f) => f.formKey === 'incorporation' && f.date.iso);
  const incorporationDateIso = incFiling?.date.iso ?? null;

  // Detect unit mismatches on active Accounts sorted chronologically by FY
  const activeAccountsSorted = activeFilings
    .filter((f) => f.formKey === 'accounts' && f.fyStartYear !== null)
    .sort((a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0));
  detectUnitMismatches(activeAccountsSorted);

  // Determine complete FY range (including missing gap years!)
  const fyStartYears = activeFilings
    .map((f) => f.fyStartYear)
    .filter((y): y is number => y !== null);

  const years: YearSummary[] = [];
  if (fyStartYears.length > 0) {
    const minYear = Math.min(...fyStartYears);
    const maxYear = Math.max(...fyStartYears);

    for (let yr = minYear; yr <= maxYear; yr += 1) {
      const fyLabel = formatFyLabel(yr);
      const fyStart = `${yr}-04-01`;
      const fyEnd = getFyEndDateIso(yr);

      const accountsFiling =
        activeFilings.find((f) => f.formKey === 'accounts' && f.fyStartYear === yr) ?? null;
      const supersededAccounts = filings.filter(
        (f) => f.status === 'superseded' && f.formKey === 'accounts' && f.fyStartYear === yr,
      );
      const annualReturnFiling =
        activeFilings.find((f) => f.formKey === 'annual return' && f.fyStartYear === yr) ?? null;

      // Associate non-FY corporate events (incorporation, allotments, loans, director changes)
      // to the Indian FY window (Apr 1 startYear -> Mar 31 startYear+1) based on filing date.
      const events = activeFilings
        .filter((f) => f.fyStartYear === null && f.date.iso !== null && f.date.iso >= fyStart && f.date.iso <= fyEnd)
        .sort((a, b) => (a.date.iso ?? '').localeCompare(b.date.iso ?? ''));

      const isMissingYear = !accountsFiling && !annualReturnFiling;

      // Partial year check if incorporated inside this FY
      let isPartialYear = false;
      let partialYearDays: number | null = null;
      if (incorporationDateIso && incorporationDateIso > fyStart && incorporationDateIso <= fyEnd) {
        isPartialYear = true;
        partialYearDays = diffDaysIso(incorporationDateIso, fyEnd);
      }

      // Late filing timing check: >30 days after Oct 30 of (yr + 1)
      let hasLateFiling = false;
      if (accountsFiling?.date.iso) {
        const expectedOct30 = `${yr + 1}-10-30`;
        const delay = diffDaysIso(expectedOct30, accountsFiling.date.iso);
        if (delay !== null && delay > 30) {
          hasLateFiling = true;
        }
      }

      const flags: string[] = [];
      if (isMissingYear) flags.push('Missing year');
      if (isPartialYear) flags.push('Partial year');
      if (supersededAccounts.length > 0) flags.push('Revised filing');
      if (accountsFiling?.suspectedUnitMismatch) flags.push('Suspected unit error');
      if (hasLateFiling) flags.push('Late filing timing');
      if (!annualReturnFiling && !isMissingYear) flags.push('No annual return');

      years.push({
        financialYear: fyLabel,
        startYear: yr,
        isMissingYear,
        isPartialYear,
        partialYearDays,
        hasAccounts: Boolean(accountsFiling),
        hasAnnualReturn: Boolean(annualReturnFiling),
        hasConflict: supersededAccounts.length > 0,
        hasSuspectedUnitError: Boolean(accountsFiling?.suspectedUnitMismatch),
        hasLateFiling,
        accountsFiling,
        supersededAccounts,
        annualReturnFiling,
        events,
        shareholders: annualReturnFiling?.shareholders ?? null,
        reported: emptyYearFinancials(),
        adjusted: emptyYearFinancials(),
        flags,
      });
    }

    // Populate financials & YoY/gap comparisons for both scenarios
    let prevAccounts: YearSummary | null = null;
    for (const y of years) {
      if (!y.hasAccounts || !y.accountsFiling) continue;
      const f = y.accountsFiling;

      const repRev = f.revenueInr;
      const repProf = f.profitInr;
      const adjRev = f.suspectedUnitMismatch ? f.suspectedUnitMismatch.adjustedRevenueInr : repRev;
      const adjProf = f.suspectedUnitMismatch ? f.suspectedUnitMismatch.adjustedProfitInr : repProf;

      const yearGap = prevAccounts ? y.startYear - prevAccounts.startYear : null;
      const partialBase = Boolean(prevAccounts?.isPartialYear);
      const repDistorted = Boolean(y.hasSuspectedUnitError || prevAccounts?.hasSuspectedUnitError);

      y.reported = {
        revenueInr: repRev,
        profitInr: repProf,
        marginPercent: computeMargin(repProf, repRev),
        revenueChange: computeRevenueChange(repRev, prevAccounts?.reported.revenueInr ?? null, yearGap, {
          partialBase,
          distortedByAnomaly: repDistorted,
        }),
        profitChange: computeProfitChange(repProf, prevAccounts?.reported.profitInr ?? null, yearGap, {
          partialBase,
          distortedByAnomaly: repDistorted,
        }),
      };

      y.adjusted = {
        revenueInr: adjRev,
        profitInr: adjProf,
        marginPercent: computeMargin(adjProf, adjRev),
        revenueChange: computeRevenueChange(adjRev, prevAccounts?.adjusted.revenueInr ?? null, yearGap, {
          partialBase,
          distortedByAnomaly: false,
        }),
        profitChange: computeProfitChange(adjProf, prevAccounts?.adjusted.profitInr ?? null, yearGap, {
          partialBase,
          distortedByAnomaly: false,
        }),
      };

      prevAccounts = y;
    }
  }

  const loans = buildLoans(filings);
  const directors = buildDirectors(filings);
  const equity = buildEquity(filings);

  const unitSet = new Set<MoneyUnit>();
  for (const y of years) {
    if (y.accountsFiling?.unit) unitSet.add(y.accountsFiling.unit);
  }
  const availableUnits = Array.from(unitSet);

  const { anomalies, dataQualityScore } = buildAnomalies({
    totalRawRecords: dataset.filings.length,
    filings,
    invalidRecords,
    years,
    loans,
    availableUnits,
  });

  const reportedHeadline = buildHeadline(years, equity, incorporationDateIso, companyName, 'reported');
  const adjustedHeadline = buildHeadline(years, equity, incorporationDateIso, companyName, 'adjusted');

  const reportedInsights = buildInsights(years, loans, directors, equity, reportedHeadline, 'reported');
  const adjustedInsights = buildInsights(years, loans, directors, equity, adjustedHeadline, 'adjusted');

  return {
    companyName,
    sourceNote,
    totalRawRecords: dataset.filings.length,
    validUniqueCount: activeFilings.length,
    duplicateCount,
    supersededCount,
    invalidCount: invalidRecords.length,
    isLargeDataset: dataset.filings.length > LARGE_DATASET_THRESHOLD,
    hasAnyAccounts: years.some((y) => y.hasAccounts),
    hasAnyUnitSuspicions: years.some((y) => y.hasSuspectedUnitError),
    hasAnyEvents: activeFilings.some((f) => f.fyStartYear === null),
    hasAnyLoans: loans.length > 0,
    hasAnyDirectors: directors.events.length > 0,
    hasAnyEquity: equity.length > 0,
    filings,
    invalidRecords,
    years,
    loans,
    directors,
    equity,
    anomalies,
    insights: {
      reported: reportedInsights,
      adjusted: adjustedInsights,
    },
    headline: {
      reported: reportedHeadline,
      adjusted: adjustedHeadline,
    },
    dataQualityScore,
    availableUnits,
    datasetWarning,
  };
}
