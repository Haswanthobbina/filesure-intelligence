import { useState } from 'react';
import { CheckCircle2, ChevronDown, ShieldAlert } from 'lucide-react';
import type { AnomalySeverity, CompanyIntelligence } from '../types/filings';
import { Reveal } from './Reveal';

interface DataQualityReportProps {
  intel: CompanyIntelligence;
}

const SEVERITY_BADGE: Record<AnomalySeverity, string> = {
  critical: 'bg-rose-100 text-rose-800 ring-rose-200',
  high: 'bg-amber-100 text-amber-900 ring-amber-200',
  medium: 'bg-sky-50 text-sky-800 ring-sky-200',
  low: 'bg-slate-100 text-slate-700 ring-slate-200',
  info: 'bg-stone-100 text-slate-600 ring-slate-200',
};

export function DataQualityReport({ intel }: DataQualityReportProps) {
  const [filter, setFilter] = useState<'all' | AnomalySeverity>('all');
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(intel.anomalies.filter((a) => a.severity === 'critical' || a.severity === 'high').map((a) => a.id)),
  );

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const severities: Array<'all' | AnomalySeverity> = ['all', 'critical', 'high', 'medium', 'low', 'info'];
  const visible = filter === 'all' ? intel.anomalies : intel.anomalies.filter((a) => a.severity === filter);

  return (
    <section id="data-quality" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-slate-900">
            Data Quality &amp; Anomaly Report
          </h2>
          <p className="text-sm text-slate-600">
            Every inconsistency detected automatically, why it matters, and how our pipeline handled it without silently deleting source data.
          </p>
        </div>

        {/* Summary pills */}
        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-slate-700">
            Raw: <strong>{intel.totalRawRecords}</strong>
          </span>
          <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-emerald-800">
            Active: <strong>{intel.validUniqueCount}</strong>
          </span>
          {intel.duplicateCount > 0 && (
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-sky-800">
              Dup: <strong>{intel.duplicateCount}</strong>
            </span>
          )}
          {intel.supersededCount > 0 && (
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-800">
              Superseded: <strong>{intel.supersededCount}</strong>
            </span>
          )}
          {intel.invalidCount > 0 && (
            <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-rose-800">
              Quarantined: <strong>{intel.invalidCount}</strong>
            </span>
          )}
        </div>
      </div>

      {intel.anomalies.length === 0 ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 text-sm text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <p>No anomalies, duplicates, missing years, or unit conflicts were detected in this dataset.</p>
        </div>
      ) : (
        <>
          {/* Severity filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {severities.map((sev) => {
              const count = sev === 'all' ? intel.anomalies.length : intel.anomalies.filter((a) => a.severity === sev).length;
              if (sev !== 'all' && count === 0) return null;
              return (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setFilter(sev)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    filter === sev
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {sev} ({count})
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {visible.map((anomaly, idx) => {
              const isOpen = expanded.has(anomaly.id);
              return (
                <Reveal key={anomaly.id} delayMs={Math.min(idx * 35, 180)}>
                <article
                  className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-colors hover:border-slate-300"
                >
                  <button
                    type="button"
                    onClick={() => toggle(anomaly.id)}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-50/70 sm:items-center sm:px-5 cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${SEVERITY_BADGE[anomaly.severity]}`}
                      >
                        {anomaly.severity}
                      </span>
                      <h3 className="text-sm font-semibold text-slate-900">{anomaly.title}</h3>
                      {anomaly.affectsCalculations && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          Affects math
                        </span>
                      )}
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ease-out ${
                        isOpen ? 'rotate-180 text-teal-700' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <div className={`accordion-panel ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
                    <div className="accordion-inner">
                      <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-stone-50/60 px-4 py-4 text-xs sm:px-5 md:grid-cols-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            What is wrong
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-700">{anomaly.whatIsWrong}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Why it matters
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-700">{anomaly.whyItMatters}</p>
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                            How handled
                          </p>
                          <p className="mt-1 leading-relaxed text-slate-800">{anomaly.howHandled}</p>
                        </div>
                        {(anomaly.affectedIds.length > 0 || anomaly.affectedYears.length > 0 || anomaly.details) && (
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-600 md:col-span-3">
                            {anomaly.affectedIds.length > 0 && (
                              <span>
                                <strong className="text-slate-800">Filings:</strong>{' '}
                                <span className="font-mono-id">{anomaly.affectedIds.join(', ')}</span>
                              </span>
                            )}
                            {anomaly.affectedYears.length > 0 && (
                              <span>
                                <strong className="text-slate-800">FY:</strong> {anomaly.affectedYears.join(', ')}
                              </span>
                            )}
                            {anomaly.details && <p className="w-full text-slate-600">{anomaly.details}</p>}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
                </Reveal>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
