import { Fragment, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, Search } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit, FilingStatus } from '../types/filings';
import { formatInr, formatRawAmount } from '../normalisation/units';

interface FilingLedgerProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
}

const PAGE_SIZE = 50;

const STATUS_STYLE: Record<FilingStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  duplicate: 'bg-sky-50 text-sky-700 ring-sky-200',
  superseded: 'bg-amber-50 text-amber-800 ring-amber-200',
  invalid: 'bg-rose-50 text-rose-700 ring-rose-200',
};

export function FilingLedger({ intel, displayUnit }: FilingLedgerProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | FilingStatus>('all');
  const [page, setPage] = useState(1);
  const [inspectUid, setInspectUid] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return intel.filings.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.form.toLowerCase().includes(q) ||
        (f.financialYear ?? '').toLowerCase().includes(q) ||
        (f.lender ?? '').toLowerCase().includes(q) ||
        (f.directorName ?? '').toLowerCase().includes(q) ||
        (f.note ?? '').toLowerCase().includes(q)
      );
    });
  }, [intel.filings, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <section id="ledger" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-slate-900">
            Source Filing Ledger
          </h2>
          <p className="text-sm text-slate-600">
            Complete audit trail including active, duplicate, and superseded filings. Inspect any row to view original JSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search ID, form, FY…"
              className="w-44 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600 sm:w-52"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | FilingStatus);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
            aria-label="Filter filings by status"
          >
            <option value="all">All statuses ({intel.filings.length})</option>
            <option value="active">Active ({intel.validUniqueCount})</option>
            <option value="duplicate">Duplicate ({intel.duplicateCount})</option>
            <option value="superseded">Superseded ({intel.supersededCount})</option>
          </select>
        </div>
      </div>

      {/* Table container prevents page-level overflow on mobile */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Form</th>
                <th className="px-4 py-3">Filed Date</th>
                <th className="px-4 py-3">FY</th>
                <th className="px-4 py-3">Normalized Figure</th>
                <th className="px-4 py-3">Raw Source</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">JSON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No filing records match your current search or filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((f) => {
                  const isInspecting = inspectUid === f.uid;
                  return (
                    <Fragment key={f.uid}>
                      <tr className={`transition-colors hover:bg-stone-50/70 ${f.status !== 'active' ? 'bg-slate-50/40' : ''}`}>
                        <td className="px-4 py-3 font-mono-id font-medium text-slate-900">
                          {f.id}
                          <span className="ml-1 text-[10px] font-normal text-slate-400">#{f.rowIndex}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {f.form}
                          {f.note && (
                            <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
                              {f.note}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">
                          {f.date.iso ?? '—'}
                          {f.date.format !== 'iso' && f.date.raw && (
                            <div className="text-[10px] text-amber-700">raw: {f.date.raw}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">
                          {f.financialYear ?? <span className="text-slate-400">Event</span>}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-slate-800">
                          {f.formKey === 'accounts' ? (
                            <div className="space-y-0.5">
                              <div>Rev: {formatInr(f.revenueInr, displayUnit)}</div>
                              <div className={(f.profitInr ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                                P/L: {formatInr(f.profitInr, displayUnit)}
                              </div>
                            </div>
                          ) : f.capitalInr !== null ? (
                            <span>Cap: {formatInr(f.capitalInr, displayUnit)}</span>
                          ) : f.raisedInr !== null ? (
                            <span>Raised: {formatInr(f.raisedInr, displayUnit)}</span>
                          ) : f.amountInr !== null ? (
                            <span>Loan: {formatInr(f.amountInr, displayUnit)}</span>
                          ) : f.shareholders !== null ? (
                            <span>{f.shareholders} shareholders</span>
                          ) : f.directorName ? (
                            <span>{f.directorName}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {f.formKey === 'accounts'
                            ? `${formatRawAmount(f.rawRevenue, f.unit, f.rawUnit)} / ${formatRawAmount(f.rawProfit, f.unit, f.rawUnit)}`
                            : f.rawUnit ?? 'INR'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ring-1 ${STATUS_STYLE[f.status]}`}
                          >
                            {f.status}
                          </span>
                          {f.suspectedUnitMismatch && (
                            <div className="mt-0.5 text-[10px] font-medium text-amber-800">Suspect unit</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectUid(isInspecting ? null : f.uid)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                            aria-expanded={isInspecting}
                          >
                            <Code2 className="h-3 w-3" aria-hidden="true" />
                            {isInspecting ? 'Hide' : 'Raw'}
                          </button>
                        </td>
                      </tr>
                      {isInspecting && (
                        <tr className="bg-slate-900">
                          <td colSpan={8} className="px-4 py-3 animate-drawer-in">
                            {f.statusReason && (
                              <p className="mb-2 text-xs text-amber-300">{f.statusReason}</p>
                            )}
                            {f.warnings.length > 0 && (
                              <p className="mb-2 text-xs text-sky-300">Notes: {f.warnings.join(' · ')}</p>
                            )}
                            <pre className="overflow-x-auto font-mono-id text-[11px] leading-relaxed text-slate-100">
                              {JSON.stringify(f.raw, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-stone-50 px-4 py-2.5 text-xs text-slate-600">
            <span className="tabular-nums">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filtered.length)} of{' '}
              {filtered.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center rounded border border-slate-200 bg-white px-2 py-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums px-1">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center rounded border border-slate-200 bg-white px-2 py-1 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quarantined Malformed Records */}
      {intel.invalidRecords.length > 0 && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
          <h3 className="text-sm font-semibold text-rose-900">
            Quarantined Malformed Records ({intel.invalidRecords.length})
          </h3>
          <div className="mt-2 space-y-2">
            {intel.invalidRecords.slice(0, 20).map((inv) => (
              <div key={`${inv.rowIndex}-${inv.id}`} className="rounded-lg bg-white p-2.5 text-xs ring-1 ring-rose-200">
                <p className="font-medium text-rose-900">
                  Row #{inv.rowIndex} ({inv.id}): {inv.reason}
                </p>
                <pre className="mt-1 overflow-x-auto font-mono-id text-[11px] text-slate-600">
                  {JSON.stringify(inv.raw)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
