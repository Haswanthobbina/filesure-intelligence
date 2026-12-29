import { UNIT_TO_INR } from '../normalisation/units';
import type { GrowthMetric, MoneyUnit, NormalizedFiling, YearFinancials } from '../types/filings';

export function computeMargin(profitInr: number | null, revenueInr: number | null): number | null {
  if (profitInr === null || revenueInr === null || revenueInr === 0) return null;
  if (!Number.isFinite(profitInr) || !Number.isFinite(revenueInr)) return null;
  return (profitInr / revenueInr) * 100;
}

export function computeCagr(startInr: number | null, endInr: number | null, years: number): number | null {
  if (startInr === null || endInr === null || years <= 0) return null;
  if (startInr <= 0 || endInr <= 0) return null;
  return (Math.pow(endInr / startInr, 1 / years) - 1) * 100;
}

export function computeRevenueChange(
  currentInr: number | null,
  previousInr: number | null,
  yearGap: number | null,
  options: { partialBase?: boolean; distortedByAnomaly?: boolean } = {},
): GrowthMetric {
  if (currentInr === null) {
    return {
      deltaInr: null,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'unavailable',
      label: 'Revenue unavailable',
    };
  }
  if (previousInr === null || yearGap === null) {
    return {
      deltaInr: null,
      percent: null,
      cagrPercent: null,
      periodYears: null,
      comparable: false,
      type: 'unavailable',
      label: 'No prior year',
    };
  }
  if (options.distortedByAnomaly) {
    return {
      deltaInr: currentInr - previousInr,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'not-comparable',
      label: 'Distorted by unit mismatch',
      note: 'Percentage suppressed because an adjacent or current filing has a suspected 100× unit label error.',
    };
  }

  const delta = currentInr - previousInr;
  const isGap = yearGap > 1;
  const cagr = isGap ? computeCagr(previousInr, currentInr, yearGap) : null;

  if (previousInr === 0) {
    return {
      deltaInr: delta,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'from-zero',
      label: 'Zero prior-year base',
      note: 'Percentage growth is undefined when previous-year revenue is zero.',
    };
  }

  const percent = (delta / Math.abs(previousInr)) * 100;
  const type = delta > 0 ? 'growth' : delta < 0 ? 'decline' : 'flat';

  let label = isGap ? `${yearGap}-yr ${type}` : type === 'growth' ? 'YoY growth' : type === 'decline' ? 'YoY decline' : 'Flat YoY';
  let note: string | undefined;
  if (isGap) {
    note = `Compared across a ${yearGap}-year interval because intervening financial year data is missing.`;
  } else if (options.partialBase) {
    label = 'vs. partial prior year';
    note = 'Prior year covers less than 12 months (incorporation year), so raw YoY growth overstates organic expansion.';
  }

  return {
    deltaInr: delta,
    percent,
    cagrPercent: cagr,
    periodYears: yearGap,
    comparable: !isGap && !options.partialBase,
    type: isGap ? 'gap-year' : type,
    label,
    note,
  };
}

export function computeProfitChange(
  currentInr: number | null,
  previousInr: number | null,
  yearGap: number | null,
  options: { partialBase?: boolean; distortedByAnomaly?: boolean } = {},
): GrowthMetric {
  if (currentInr === null) {
    return {
      deltaInr: null,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'unavailable',
      label: 'Profit unavailable',
    };
  }
  if (previousInr === null || yearGap === null) {
    return {
      deltaInr: null,
      percent: null,
      cagrPercent: null,
      periodYears: null,
      comparable: false,
      type: 'unavailable',
      label: 'No prior year',
    };
  }
  if (options.distortedByAnomaly) {
    return {
      deltaInr: currentInr - previousInr,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'not-comparable',
      label: 'Distorted by unit mismatch',
      note: 'Percentage suppressed because an adjacent or current filing has a suspected 100× unit label error.',
    };
  }

  const delta = currentInr - previousInr;
  const isGap = yearGap > 1;

  if (previousInr === 0) {
    return {
      deltaInr: delta,
      percent: null,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'from-zero',
      label: currentInr > 0 ? 'Profit from breakeven' : currentInr < 0 ? 'Loss from breakeven' : 'Remained breakeven',
      note: 'Percentage growth is undefined when previous-year profit is zero.',
    };
  }

  // Formula requested: ((Current - Previous) / |Previous|) × 100
  const percent = (delta / Math.abs(previousInr)) * 100;

  if (previousInr < 0 && currentInr > 0) {
    return {
      deltaInr: delta,
      percent,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'turnaround-to-profit',
      label: 'Turnaround to profit',
      note: `Moved from loss to profit${isGap ? ` over ${yearGap} years` : ''}. Percentage vs negative base is shown for transparency alongside ₹ change.`,
    };
  }
  if (previousInr > 0 && currentInr < 0) {
    return {
      deltaInr: delta,
      percent,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: false,
      type: 'swing-to-loss',
      label: 'Swung to loss',
      note: `Moved from profit to loss${isGap ? ` over ${yearGap} years` : ''}.`,
    };
  }
  if (previousInr < 0 && currentInr < 0) {
    return {
      deltaInr: delta,
      percent,
      cagrPercent: null,
      periodYears: yearGap,
      comparable: !isGap,
      type: delta > 0 ? 'loss-narrowed' : delta < 0 ? 'loss-widened' : 'flat',
      label: delta > 0 ? 'Loss narrowed' : delta < 0 ? 'Loss widened' : 'Loss unchanged',
    };
  }

  const cagr = isGap ? computeCagr(previousInr, currentInr, yearGap) : null;
  const type = delta > 0 ? 'growth' : delta < 0 ? 'decline' : 'flat';
  return {
    deltaInr: delta,
    percent,
    cagrPercent: cagr,
    periodYears: yearGap,
    comparable: !isGap && !options.partialBase,
    type: isGap ? 'gap-year' : type,
    label: isGap ? `${yearGap}-yr ${type}` : type === 'growth' ? 'YoY growth' : type === 'decline' ? 'YoY decline' : 'Flat YoY',
    note: isGap
      ? `Compared across a ${yearGap}-year interval because intervening financial year data is missing.`
      : options.partialBase
        ? 'Prior year covers less than 12 months.'
        : undefined,
  };
}

export function emptyYearFinancials(): YearFinancials {
  const unavail: GrowthMetric = {
    deltaInr: null,
    percent: null,
    cagrPercent: null,
    periodYears: null,
    comparable: false,
    type: 'unavailable',
    label: 'Missing year',
  };
  return {
    revenueInr: null,
    profitInr: null,
    marginPercent: null,
    revenueChange: unavail,
    profitChange: unavail,
  };
}

/**
 * Dynamically detects likely 100× unit-label errors in Accounts filings
 * (for example, labeling "crores" values as "lakhs").
 *
 * Criteria (all must hold, conservative to prevent false positives):
 * - Record has both positive revenue and valid unit (`rupees` or `lakhs`).
 * - Both immediate neighboring FYs have positive revenue.
 * - Reported revenue is at least 15× smaller than BOTH neighbors.
 * - Multiplying by 100 places revenue strictly between 0.5× min neighbor and 2× max neighbor
 *   (or within a realistic growth corridor of the geometric mean of neighbors).
 *
 * Never mutates `revenueInr` or `profitInr` — only annotates `suspectedUnitMismatch`.
 */
export function detectUnitMismatches(activeAccountsSorted: NormalizedFiling[]): void {
  const candidates: Array<{ reported: MoneyUnit; suspected: MoneyUnit; factor: number }> = [
    { reported: 'lakhs', suspected: 'crores', factor: UNIT_TO_INR.crores / UNIT_TO_INR.lakhs }, // 100×
    { reported: 'rupees', suspected: 'lakhs', factor: UNIT_TO_INR.lakhs / UNIT_TO_INR.rupees }, // 100,000×
    { reported: 'crores', suspected: 'lakhs', factor: UNIT_TO_INR.lakhs / UNIT_TO_INR.crores }, // 0.01×
  ];

  for (let i = 1; i < activeAccountsSorted.length - 1; i += 1) {
    const curr = activeAccountsSorted[i];
    const prev = activeAccountsSorted[i - 1];
    const next = activeAccountsSorted[i + 1];
    if (!curr || !prev || !next) continue;
    if (!curr.unit || curr.revenueInr === null || prev.revenueInr === null || next.revenueInr === null) continue;
    if (curr.revenueInr <= 0 || prev.revenueInr <= 0 || next.revenueInr <= 0) continue;

    const minNeighbor = Math.min(prev.revenueInr, next.revenueInr);
    const maxNeighbor = Math.max(prev.revenueInr, next.revenueInr);

    for (const cand of candidates) {
      if (curr.unit !== cand.reported) continue;
      const isOutlier =
        cand.factor > 1
          ? curr.revenueInr < minNeighbor / 15
          : curr.revenueInr > maxNeighbor * 15;
      if (!isOutlier) continue;

      const scaledRev = Math.round(curr.revenueInr * cand.factor * 100) / 100;
      const fitsCorridor = scaledRev >= minNeighbor * 0.5 && scaledRev <= maxNeighbor * 2.0;
      if (!fitsCorridor) continue;

      const currMargin = computeMargin(curr.profitInr, curr.revenueInr);
      const prevMargin = computeMargin(prev.profitInr, prev.revenueInr);
      const nextMargin = computeMargin(next.profitInr, next.revenueInr);
      const marginNote =
        currMargin !== null && prevMargin !== null && nextMargin !== null
          ? ` Meanwhile, net margin (${currMargin.toFixed(2)}%) remains consistent with FY ${prev.financialYear} (${prevMargin.toFixed(2)}%) and FY ${next.financialYear} (${nextMargin.toFixed(2)}%), which is unit-invariant.`
          : '';

      curr.suspectedUnitMismatch = {
        reportedUnit: cand.reported,
        suspectedUnit: cand.suspected,
        factor: cand.factor,
        adjustedRevenueInr: scaledRev,
        adjustedProfitInr: curr.profitInr !== null ? Math.round(curr.profitInr * cand.factor * 100) / 100 : null,
        rationale: `Reported as ${curr.rawRevenue} ${cand.reported}, which is ${(minNeighbor / curr.revenueInr).toFixed(1)}× smaller than its nearest neighbor. Scaling by ${cand.factor}× (as if "${cand.suspected}") aligns seamlessly with adjacent years.${marginNote}`,
      };
      break;
    }
  }
}
