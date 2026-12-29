import { AlertTriangle, Building2, Landmark, UserCheck, UserMinus, UserPlus } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit } from '../types/filings';
import { formatDisplayDate } from '../normalisation/dates';
import { formatInr } from '../normalisation/units';
import { Reveal } from './Reveal';

interface CapitalAndGovernanceProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
}

export function CapitalAndGovernance({ intel, displayUnit }: CapitalAndGovernanceProps) {
  if (!intel.hasAnyDirectors && !intel.hasAnyLoans && !intel.hasAnyEquity) {
    return null;
  }

  return (
    <section id="governance" className="space-y-4">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-slate-900">
          Capital, Debt &amp; Governance
        </h2>
        <p className="text-sm text-slate-600">
          Board changes, equity issuances, and registered borrowing records extracted from event filings.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Directors */}
        {intel.hasAnyDirectors && (
          <Reveal delayMs={40} className="h-full">
          <div className="card-lift flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Board &amp; Directors</h3>
            </div>

            <div className="mt-3">
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Current Inferred Board
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {intel.directors.currentDirectors.map((name) => (
                  <span
                    key={name}
                    className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-900 ring-1 ring-teal-200/70"
                  >
                    {name}
                  </span>
                ))}
              </div>
            </div>

            <ul className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs">
              {intel.directors.events.map((ev, idx) => (
                <li key={`${ev.filingId}-${ev.name}-${idx}`} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    {ev.action === 'resigned' ? (
                      <UserMinus className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-hidden="true" />
                    ) : ev.action === 'appointed' ? (
                      <UserPlus className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    )}
                    <span className="font-medium text-slate-900">{ev.name}</span>
                    <span className="text-slate-500">
                      ({ev.action === 'founding' ? 'founder' : ev.action})
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] text-slate-500">
                    {formatDisplayDate(ev.dateIso, ev.rawDate)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          </Reveal>
        )}

        {/* Equity & Shareholders */}
        {intel.hasAnyEquity && (
          <Reveal delayMs={100} className="h-full">
          <div className="card-lift flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Equity &amp; Ownership</h3>
            </div>

            <div className="mt-3 space-y-3">
              {intel.equity.map((eq) => (
                <div key={eq.filingId} className="rounded-xl bg-stone-50 p-3 ring-1 ring-slate-200/60">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">
                      {eq.type === 'incorporation' ? 'Initial Capital' : 'Share Allotment'}
                    </span>
                    <span className="font-mono-id text-[11px] text-slate-500">{eq.filingId}</span>
                  </div>
                  <p className="mt-1 tabular-nums text-base font-semibold text-slate-900">
                    {formatInr(eq.amountInr, displayUnit)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {formatDisplayDate(eq.dateIso, eq.rawDate)}
                    {eq.shares !== null ? ` · ${eq.shares.toLocaleString('en-IN')} shares` : ''}
                    {eq.impliedPricePerShare !== null
                      ? ` · ~₹${eq.impliedPricePerShare.toLocaleString('en-IN', { maximumFractionDigits: 2 })}/sh`
                      : ''}
                  </p>
                </div>
              ))}
            </div>

            {intel.years.some((y) => y.shareholders !== null) && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Reported Shareholders (Annual Returns)
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
                  {intel.years
                    .filter((y) => y.shareholders !== null)
                    .map((y) => (
                      <span
                        key={y.financialYear}
                        className="rounded-md bg-slate-100 px-2 py-1 text-slate-700 tabular-nums"
                      >
                        FY {y.financialYear}: <strong>{y.shareholders}</strong>
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
          </Reveal>
        )}

        {/* Loans / Charges */}
        {intel.hasAnyLoans && (
          <Reveal delayMs={160} className="h-full">
          <div className="card-lift flex h-full flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Landmark className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-slate-900">Borrowings &amp; Charges</h3>
            </div>

            <div className="mt-3 space-y-3">
              {intel.loans.map((loan) => (
                <div
                  key={loan.key}
                  className={`rounded-xl p-3 ring-1 ${
                    loan.status === 'chronology-conflict'
                      ? 'bg-rose-50/70 ring-rose-200'
                      : 'bg-stone-50 ring-slate-200/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{loan.lender}</p>
                      <p className="tabular-nums text-base font-semibold text-slate-900">
                        {formatInr(loan.amountInr, displayUnit)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        loan.status === 'chronology-conflict'
                          ? 'bg-rose-100 text-rose-800'
                          : loan.status === 'repaid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {loan.status === 'chronology-conflict'
                        ? 'Date Conflict'
                        : loan.status === 'repaid'
                          ? 'Repaid'
                          : 'No Repayment'}
                    </span>
                  </div>

                  <dl className="mt-2 space-y-1 text-xs text-slate-700">
                    {loan.registered && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Registered ({loan.registered.id})</dt>
                        <dd className="font-medium tabular-nums">
                          {formatDisplayDate(loan.registered.date.iso, loan.registered.date.raw)}
                        </dd>
                      </div>
                    )}
                    {loan.repaid && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-slate-500">Repaid ({loan.repaid.id})</dt>
                        <dd
                          className={`font-medium tabular-nums ${
                            loan.status === 'chronology-conflict' ? 'text-rose-700' : ''
                          }`}
                        >
                          {formatDisplayDate(loan.repaid.date.iso, loan.repaid.date.raw)}
                        </dd>
                      </div>
                    )}
                  </dl>

                  {loan.status === 'chronology-conflict' && (
                    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-rose-800">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        Repayment date precedes registration by {Math.abs(loan.dayDifference ?? 0)} days.
                        Original dates preserved; verify against MCA Charge Satisfaction (CHG-4).
                      </span>
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
          </Reveal>
        )}
      </div>
    </section>
  );
}
