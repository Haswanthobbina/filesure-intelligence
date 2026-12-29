import { AlertCircle, AlertTriangle, Calendar, Clock, GitCompare, Users } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit, ScenarioMode, YearSummary } from '../types/filings';
import { formatDisplayDate } from '../normalisation/dates';
import { formatInr, formatPercent, formatRawAmount } from '../normalisation/units';
import { Reveal } from './Reveal';

interface CompanyTimelineProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
  scenario: ScenarioMode;
}

function formatEventLine(e: YearSummary['events'][number]): string {
  if (e.formKey === 'incorporation') {
    const dirs = e.directors?.length ? ` · Founders: ${e.directors.join(', ')}` : '';
    const cap = e.capitalInr !== null ? ` · Initial capital ${formatInr(e.capitalInr, 'lakhs')}` : '';
    return `Incorporated${cap}${dirs}`;
  }
  if (e.formKey.includes('allotment')) {
    const sh = e.shares !== null ? `${e.shares.toLocaleString('en-IN')} shares` : 'Shares allotted';
    const amt = e.raisedInr !== null ? ` · Raised ${formatInr(e.raisedInr, 'lakhs')}` : '';
    return `Share allotment: ${sh}${amt}`;
  }
  if (e.formKey.includes('loan') && e.formKey.includes('register')) {
    return `Loan registered: ${e.lender ?? 'Unknown lender'} · ${formatInr(e.amountInr, 'crores')}`;
  }
  if (e.formKey.includes('loan') && e.formKey.includes('repaid')) {
    return `Loan repaid: ${e.lender ?? 'Unknown lender'} · ${formatInr(e.amountInr, 'crores')}`;
  }
  if (e.formKey.includes('director') && (e.formKey.includes('left') || e.formKey.includes('resign'))) {
    return `Director exited: ${e.directorName ?? 'Unknown'}`;
  }
  if (e.formKey.includes('director') && (e.formKey.includes('join') || e.formKey.includes('appoint'))) {
    return `Director joined: ${e.directorName ?? 'Unknown'}`;
  }
  return e.form;
}

export function CompanyTimeline({ intel, displayUnit, scenario }: CompanyTimelineProps) {
  if (intel.years.length === 0) return null;

  const conflictLoanIds = new Set(
    intel.loans
      .filter((l) => l.status === 'chronology-conflict')
      .flatMap((l) => [l.registered?.id, l.repaid?.id].filter((x): x is string => Boolean(x))),
  );

  return (
    <section id="timeline" className="space-y-4">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-slate-900">
          Year-by-Year Company History
        </h2>
        <p className="text-sm text-slate-600">
          Financial results paired with corporate events filed during each Indian financial year (Apr–Mar).
        </p>
      </div>

      <div className="relative space-y-3 before:absolute before:bottom-4 before:left-[15px] before:top-4 before:hidden before:w-px before:bg-slate-200 sm:before:block">
        {intel.years.map((y, idx) => {
          const fin = y[scenario];
          const isLoss = (fin.profitInr ?? 0) < 0;
          const borderClass = y.hasSuspectedUnitError
            ? 'border-amber-300 bg-amber-50/30'
            : y.isMissingYear
              ? 'border-dashed border-slate-300 bg-slate-50/80'
              : y.hasConflict
                ? 'border-amber-200 bg-white'
                : 'border-slate-200/90 bg-white';

          const dotClass = y.hasSuspectedUnitError
            ? 'bg-amber-500 ring-amber-100'
            : y.isMissingYear
              ? 'bg-slate-300 ring-slate-100'
              : isLoss
                ? 'bg-rose-500 ring-rose-100'
                : 'bg-teal-700 ring-teal-100';

          return (
            <Reveal key={y.financialYear} delayMs={Math.min(idx * 45, 220)}>
            <div className="relative sm:pl-10">
              <span
                className={`absolute left-[10px] top-6 hidden h-3 w-3 rounded-full ring-4 transition-transform duration-300 sm:block ${dotClass}`}
                aria-hidden="true"
              />
              <article className={`card-lift rounded-2xl border p-4 shadow-xs sm:p-5 ${borderClass}`}>
                {/* Header row */}
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 tabular-nums">
                      FY {y.financialYear}
                    </h3>
                    {y.accountsFiling && (
                      <span className="font-mono-id rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                        {y.accountsFiling.id}
                      </span>
                    )}
                    {y.isMissingYear && (
                      <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        No Accounts / Annual Return
                      </span>
                    )}
                    {y.isPartialYear && (
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                        Partial Year (~{y.partialYearDays} days)
                      </span>
                    )}
                    {y.hasConflict && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                        <GitCompare className="h-3 w-3" aria-hidden="true" />
                        Revised Selected
                      </span>
                    )}
                    {y.hasSuspectedUnitError && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-950">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        {scenario === 'adjusted' ? 'Adjusted Hypothesis (If Crores)' : 'Suspected Unit Error'}
                      </span>
                    )}
                    {y.hasLateFiling && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        Filed {formatDisplayDate(y.accountsFiling?.date.iso ?? null)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    {y.shareholders !== null && (
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {y.shareholders} shareholders
                      </span>
                    )}
                    {y.accountsFiling?.date.iso && !y.hasLateFiling && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {formatDisplayDate(y.accountsFiling.date.iso)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Financials Grid */}
                {y.hasAccounts ? (
                  <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 ring-1 ring-slate-200/60">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Revenue
                      </span>
                      <p className="mt-0.5 tabular-nums text-base font-semibold text-slate-900">
                        {formatInr(fin.revenueInr, displayUnit)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                        {fin.revenueChange.percent !== null
                          ? `${formatPercent(fin.revenueChange.percent)} (${fin.revenueChange.label})`
                          : fin.revenueChange.label}
                        {fin.revenueChange.cagrPercent !== null
                          ? ` · ${formatPercent(fin.revenueChange.cagrPercent, { showSign: false })} CAGR`
                          : ''}
                      </p>
                    </div>

                    <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 ring-1 ring-slate-200/60">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Net Profit / Loss
                      </span>
                      <p
                        className={`mt-0.5 tabular-nums text-base font-semibold ${
                          isLoss ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {formatInr(fin.profitInr, displayUnit)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                        {fin.profitChange.deltaInr !== null
                          ? `${formatInr(fin.profitChange.deltaInr, displayUnit, { showSign: true })} · `
                          : ''}
                        {fin.profitChange.label}
                      </p>
                    </div>

                    <div className="rounded-xl bg-stone-50/90 px-3.5 py-2.5 ring-1 ring-slate-200/60">
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        Net Margin / Source
                      </span>
                      <p className="mt-0.5 tabular-nums text-base font-semibold text-slate-900">
                        {formatPercent(fin.marginPercent, { showSign: false })}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        Raw: {formatRawAmount(y.accountsFiling?.rawRevenue ?? null, y.accountsFiling?.unit ?? null, y.accountsFiling?.rawUnit)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    Financial accounts are absent for FY {y.financialYear}. No revenue or profit figures are assumed.
                  </p>
                )}

                {/* Superseded revision diff */}
                {y.supersededAccounts.length > 0 && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-950">
                    {y.supersededAccounts.map((sup) => (
                      <p key={sup.uid}>
                        <strong className="font-semibold">Superseded filing {sup.id}</strong> (filed{' '}
                        {formatDisplayDate(sup.date.iso, sup.date.raw)}):{' '}
                        <span className="tabular-nums">{formatInr(sup.revenueInr, displayUnit)}</span> revenue,{' '}
                        <span className="tabular-nums">{formatInr(sup.profitInr, displayUnit)}</span> profit.
                        Retained for audit; {y.accountsFiling?.id} ({y.accountsFiling?.note ?? 'later filing'}) used in charts.
                      </p>
                    ))}
                  </div>
                )}

                {/* Suspected unit mismatch explanation */}
                {y.hasSuspectedUnitError && y.accountsFiling?.suspectedUnitMismatch && (
                  <div className="mt-3 rounded-lg border border-amber-300/80 bg-amber-100/60 px-3 py-2 text-xs text-amber-950">
                    <strong className="font-semibold">Unit warning:</strong>{' '}
                    {y.accountsFiling.suspectedUnitMismatch.rationale}
                  </div>
                )}

                {/* Corporate Events inside this FY */}
                {y.events.length > 0 && (
                  <div className="mt-3.5 border-t border-slate-100 pt-3">
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Corporate Events ({y.events.length})
                    </p>
                    <ul className="space-y-1.5">
                      {y.events.map((ev) => {
                        const hasChronoFlag = conflictLoanIds.has(ev.id);
                        return (
                          <li
                            key={ev.uid}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700"
                          >
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono-id text-[11px] text-slate-400">{ev.id}</span>
                              <span>{formatEventLine(ev)}</span>
                              {hasChronoFlag && (
                                <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 ring-1 ring-rose-200">
                                  <AlertCircle className="h-2.5 w-2.5" aria-hidden="true" />
                                  Chronology conflict
                                </span>
                              )}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {formatDisplayDate(ev.date.iso, ev.date.raw)}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </article>
            </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
