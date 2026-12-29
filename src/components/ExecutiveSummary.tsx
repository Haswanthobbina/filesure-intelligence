import { AlertTriangle, ArrowDownRight, ArrowUpRight, FileWarning, Info, ShieldAlert, TrendingUp } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit, ScenarioMode } from '../types/filings';
import { formatDisplayDate } from '../normalisation/dates';
import { formatInr, formatPercent } from '../normalisation/units';
import { useAnimatedNumber } from './useAnimatedNumber';

interface ExecutiveSummaryProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
  scenario: ScenarioMode;
  onScenarioChange: (scenario: ScenarioMode) => void;
}

export function ExecutiveSummary({ intel, displayUnit, scenario, onScenarioChange }: ExecutiveSummaryProps) {
  const headline = intel.headline[scenario];
  const latest = headline.latestYear;
  const latestFin = latest ? latest[scenario] : null;
  const criticalCount = intel.anomalies.filter((a) => a.severity === 'critical').length;
  const highCount = intel.anomalies.filter((a) => a.severity === 'high').length;

  // Smooth count-up / unit-switch interpolation for headline metrics
  const animatedRevenue = useAnimatedNumber(latestFin?.revenueInr ?? null, 680);
  const animatedProfit = useAnimatedNumber(latestFin?.profitInr ?? null, 680);
  const animatedMultiple = useAnimatedNumber(headline.revenueMultiple, 640);
  const animatedEquity = useAnimatedNumber(headline.totalEquityRaisedInr, 640);
  const animatedScore = useAnimatedNumber(intel.dataQualityScore, 720);

  return (
    <section id="overview" className="space-y-5">
      {/* Source note & dataset warnings */}
      {(intel.sourceNote || intel.datasetWarning) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
          {intel.sourceNote && (
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <strong className="font-medium text-slate-800">Source note:</strong> {intel.sourceNote}
            </span>
          )}
          {intel.datasetWarning && (
            <span className="inline-flex items-center gap-1.5 text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {intel.datasetWarning}
            </span>
          )}
        </div>
      )}

      {/* Scenario warning banner when viewing adjusted hypothesis */}
      {intel.hasAnyUnitSuspicions && scenario === 'adjusted' && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>
              <strong className="font-semibold">Unverified unit-adjusted scenario active.</strong> FY{' '}
              {intel.years.filter((y) => y.hasSuspectedUnitError).map((y) => y.financialYear).join(', ')} is shown
              multiplied by 100× (as if reported in crores instead of lakhs). Original filing values remain unchanged.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onScenarioChange('reported')}
            className="shrink-0 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
          >
            Back to Strict Reported
          </button>
        </div>
      )}

      {/* Hero Editorial Briefing */}
      <div
        className="animate-hero-in rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-7"
        style={{ animationDelay: '40ms' }}
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800 ring-1 ring-teal-200/70">
                1-Minute Executive Briefing
              </span>
              {headline.incorporationDateIso && (
                <span>Incorporated {formatDisplayDate(headline.incorporationDateIso)}</span>
              )}
              <span className="text-slate-300">•</span>
              <span>
                {intel.validUniqueCount} active / {intel.totalRawRecords} raw filings
              </span>
            </div>
            <h1 className="break-words font-editorial text-2xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              {intel.companyName}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-[15px]">
              {headline.narrative ||
                'Upload or load MCA filings containing Accounts, Annual returns, or corporate events to generate an executive briefing.'}
            </p>
          </div>

          {/* Data Quality Compact Badge */}
          <a
            href="#data-quality"
            className="group flex shrink-0 items-center gap-3.5 rounded-xl border border-slate-200 bg-stone-50 px-4 py-3 transition-colors hover:border-teal-300 hover:bg-teal-50/40"
          >
            <div className="flex flex-col">
              <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                Filing Integrity
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="tabular-nums text-2xl font-semibold text-slate-900">
                  {animatedScore !== null ? Math.round(animatedScore) : intel.dataQualityScore}
                </span>
                <span className="text-xs text-slate-500">/ 100</span>
              </div>
              <span className="text-[11px] text-slate-600 group-hover:text-teal-800">
                {intel.anomalies.length} {intel.anomalies.length === 1 ? 'observation' : 'observations'}
                {criticalCount + highCount > 0 ? ` (${criticalCount + highCount} priority)` : ''}
              </span>
            </div>
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                criticalCount > 0
                  ? 'bg-rose-100 text-rose-700'
                  : highCount > 0
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              <FileWarning className="h-5 w-5" aria-hidden="true" />
            </div>
          </a>
        </div>
      </div>

      {/* Headline KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Latest Revenue */}
        <div
          className="animate-hero-in card-lift rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '100ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Latest Revenue {latest ? `(FY ${latest.financialYear})` : ''}
            </span>
            <TrendingUp className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {formatInr(animatedRevenue, displayUnit)}
          </p>
          <div className="mt-1.5 text-xs text-slate-600">
            {latestFin?.revenueChange.percent !== null && latestFin?.revenueChange.percent !== undefined ? (
              <span
                className={`inline-flex items-center gap-0.5 font-medium ${
                  latestFin.revenueChange.percent >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {latestFin.revenueChange.percent >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                {formatPercent(latestFin.revenueChange.percent)} {latestFin.revenueChange.label}
              </span>
            ) : (
              <span className="text-amber-700">
                {latestFin?.revenueChange.label ?? 'Comparison unavailable'}
              </span>
            )}
          </div>
        </div>

        {/* KPI 2: Latest Profit & Margin */}
        <div
          className="animate-hero-in card-lift rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '160ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Net Profit {latest ? `(FY ${latest.financialYear})` : ''}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                (latestFin?.marginPercent ?? 0) > 0
                  ? 'bg-emerald-50 text-emerald-700'
                  : (latestFin?.marginPercent ?? 0) < 0
                    ? 'bg-rose-50 text-rose-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {latestFin?.marginPercent !== null && latestFin?.marginPercent !== undefined
                ? `${formatPercent(latestFin.marginPercent, { showSign: false })} margin`
                : 'No margin'}
            </span>
          </div>
          <p
            className={`mt-2 tabular-nums text-2xl font-semibold tracking-tight ${
              (latestFin?.profitInr ?? 0) < 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {formatInr(animatedProfit, displayUnit)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {headline.profitableYears} profitable · {headline.lossYears} loss{' '}
            {headline.lossYears === 1 ? 'yr' : 'yrs'}
            {headline.missingYearsCount > 0 ? ` · ${headline.missingYearsCount} missing` : ''}
          </p>
        </div>

        {/* KPI 3: Full-Year Scale & CAGR */}
        <div
          className="animate-hero-in card-lift rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '220ms' }}
        >
          <span className="text-xs font-medium text-slate-500">
            Full-Year Expansion
            {headline.firstFullAccountsYear && latest
              ? ` (${headline.firstFullAccountsYear.financialYear} → ${latest.financialYear})`
              : ''}
          </span>
          <p className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {animatedMultiple !== null ? `${animatedMultiple.toFixed(1)}×` : '—'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {headline.fullYearCagrPercent !== null
              ? `${formatPercent(headline.fullYearCagrPercent, { showSign: false })} CAGR over ${headline.fullYearIntervalCount} yrs`
              : 'Insufficient comparable years'}
          </p>
        </div>

        {/* KPI 4: Governance / Capital Snapshot */}
        <div
          className="animate-hero-in card-lift rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '280ms' }}
        >
          <span className="text-xs font-medium text-slate-500">Capital & Ownership</span>
          <p className="mt-2 tabular-nums text-2xl font-semibold tracking-tight text-slate-900">
            {headline.totalEquityRaisedInr !== null
              ? formatInr(animatedEquity, displayUnit)
              : headline.latestShareholderCount !== null
                ? `${headline.latestShareholderCount} holders`
                : '—'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600">
            {headline.totalEquityRaisedInr !== null && headline.latestShareholderCount !== null
              ? `Allotted · ${headline.latestShareholderCount} shareholders (FY ${headline.latestShareholderYear})`
              : headline.totalEquityRaisedInr !== null
                ? 'Equity raised via share allotment'
                : headline.latestShareholderYear
                  ? `Last reported in FY ${headline.latestShareholderYear}`
                  : 'No allotment or return data'}
          </p>
        </div>
      </div>
    </section>
  );
}
