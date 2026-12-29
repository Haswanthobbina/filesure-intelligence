import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit, ScenarioMode } from '../types/filings';
import { UNIT_SHORT_LABEL, UNIT_TO_INR, formatInr, formatPercent } from '../normalisation/units';

interface FinancialChartsProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
  scenario: ScenarioMode;
}

interface ChartPoint {
  fy: string;
  revenue: number | null;
  profit: number | null;
  margin: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  isMissing: boolean;
  isPartial: boolean;
  hasConflict: boolean;
  hasUnitSuspect: boolean;
  revLabel: string;
  profLabel: string;
}

interface TooltipPayloadItem {
  payload: ChartPoint;
}

function CustomTooltip({
  active,
  payload,
  displayUnit,
  scenario,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  displayUnit: DisplayUnit;
  scenario: ScenarioMode;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="max-w-xs rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-slate-100 pb-1.5">
        <span className="font-semibold text-slate-900">FY {pt.fy}</span>
        {pt.isMissing && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">Missing FY</span>}
        {pt.isPartial && <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">Partial Yr</span>}
        {pt.hasUnitSuspect && (
          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
            {scenario === 'adjusted' ? 'Adjusted Hyp.' : 'Suspect Unit'}
          </span>
        )}
      </div>

      {pt.isMissing ? (
        <p className="text-slate-500">No Accounts filing available. Never plotted as ₹0.</p>
      ) : (
        <dl className="space-y-1">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Revenue</dt>
            <dd className="tabular-nums font-medium text-slate-900">
              {formatInr(pt.revenueInr, displayUnit)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Net Profit</dt>
            <dd
              className={`tabular-nums font-medium ${
                (pt.profitInr ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatInr(pt.profitInr, displayUnit)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Net Margin</dt>
            <dd className="tabular-nums font-medium text-slate-800">
              {formatPercent(pt.margin, { showSign: false })}
            </dd>
          </div>
          {pt.hasConflict && (
            <p className="pt-1 text-[11px] text-amber-800">Using revised filing (superseded retained).</p>
          )}
        </dl>
      )}
    </div>
  );
}

export function FinancialCharts({ intel, displayUnit, scenario }: FinancialChartsProps) {
  if (!intel.hasAnyAccounts) return null;

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animateCharts = !prefersReducedMotion;

  const divisor = UNIT_TO_INR[displayUnit];
  const unitLabel = UNIT_SHORT_LABEL[displayUnit];

  const data: ChartPoint[] = intel.years.map((y) => {
    const fin = y[scenario];
    return {
      fy: y.financialYear,
      revenue: fin.revenueInr !== null ? Number((fin.revenueInr / divisor).toFixed(4)) : null,
      profit: fin.profitInr !== null ? Number((fin.profitInr / divisor).toFixed(4)) : null,
      margin: fin.marginPercent !== null ? Number(fin.marginPercent.toFixed(2)) : null,
      revenueInr: fin.revenueInr,
      profitInr: fin.profitInr,
      isMissing: y.isMissingYear || !y.hasAccounts,
      isPartial: y.isPartialYear,
      hasConflict: y.hasConflict,
      hasUnitSuspect: y.hasSuspectedUnitError,
      revLabel: fin.revenueChange.label,
      profLabel: fin.profitChange.label,
    };
  });

  const axisTickFormat = (val: number) => {
    if (displayUnit === 'rupees') {
      if (Math.abs(val) >= 10_000_000) return `${(val / 10_000_000).toFixed(1)}Cr`;
      if (Math.abs(val) >= 100_000) return `${(val / 100_000).toFixed(0)}L`;
      return String(Math.round(val));
    }
    return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(val);
  };

  return (
    <section id="charts" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-2xl font-semibold text-slate-900">
            Revenue &amp; Profit Trends
          </h2>
          <p className="text-sm text-slate-600">
            All reported figures normalized to{' '}
            <strong className="font-medium text-slate-800">
              {displayUnit === 'lakhs' ? 'Indian Lakhs (₹ L)' : displayUnit === 'crores' ? 'Indian Crores (₹ Cr)' : 'Rupees (₹)'}
            </strong>
            . Missing years appear as empty gaps — never zero.
          </p>
        </div>
        {intel.hasAnyUnitSuspicions && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-900">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {scenario === 'reported'
              ? 'Amber bars indicate suspected unit-label error (strict reported).'
              : 'Amber bars reflect unverified crores assumption.'}
          </div>
        )}
      </div>

      {/* Revenue + Profit Grid — immediate staggered entrance so above-the-fold charts are never invisible */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Revenue Chart */}
        <div
          className="animate-hero-in card-lift min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '220ms' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Annual Revenue</h3>
              <p className="text-xs text-slate-500">Top-line scale ({unitLabel})</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-teal-700" /> Verified
              </span>
              {intel.hasAnyUnitSuspicions && (
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" /> Suspect unit
                </span>
              )}
            </div>
          </div>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fy"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={axisTickFormat}
                />
                <Tooltip content={<CustomTooltip displayUnit={displayUnit} scenario={scenario} />} />
                <Bar
                  dataKey="revenue"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={44}
                  isAnimationActive={animateCharts}
                  animationDuration={560}
                  animationEasing="ease-out"
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.fy}
                      fill={
                        entry.hasUnitSuspect
                          ? '#F59E0B'
                          : entry.isPartial
                            ? '#0284C7'
                            : '#0F766E'
                      }
                      fillOpacity={entry.hasUnitSuspect && scenario === 'adjusted' ? 0.72 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Net Profit / Loss Chart */}
        <div
          className="animate-hero-in card-lift min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
          style={{ animationDelay: '300ms' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Net Profit &amp; Loss</h3>
              <p className="text-xs text-slate-500">Bottom-line earnings ({unitLabel})</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" /> Profit
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-xs bg-rose-600" /> Loss
              </span>
            </div>
          </div>
          <div className="h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fy"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={{ stroke: '#CBD5E1' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={axisTickFormat}
                />
                <ReferenceLine y={0} stroke="#64748B" strokeWidth={1.2} />
                <Tooltip content={<CustomTooltip displayUnit={displayUnit} scenario={scenario} />} />
                <Bar
                  dataKey="profit"
                  radius={[4, 4, 4, 4]}
                  maxBarSize={44}
                  isAnimationActive={animateCharts}
                  animationDuration={600}
                  animationBegin={70}
                  animationEasing="ease-out"
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.fy}
                      fill={
                        entry.hasUnitSuspect
                          ? '#F59E0B'
                          : (entry.profit ?? 0) < 0
                            ? '#E11D48'
                            : '#059669'
                      }
                      fillOpacity={entry.hasUnitSuspect && scenario === 'adjusted' ? 0.72 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Net Margin Trend (Unit-Invariant!) */}
      <div
        className="animate-hero-in card-lift min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5"
        style={{ animationDelay: '360ms' }}
      >
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Net Profit Margin (%)</h3>
            <p className="text-xs text-slate-500">
              Unit-invariant profitability ratio — unaffected even if a filing’s unit label is wrong.
            </p>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Line breaks across missing FYs
          </span>
        </div>
        <div className="h-52 w-full sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="fy"
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                axisLine={{ stroke: '#CBD5E1' }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#475569' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <ReferenceLine y={0} stroke="#64748B" strokeDasharray="4 4" />
              <Tooltip content={<CustomTooltip displayUnit={displayUnit} scenario={scenario} />} />
              <Line
                type="monotone"
                dataKey="margin"
                stroke="#0F172A"
                strokeWidth={2}
                connectNulls={false}
                isAnimationActive={animateCharts}
                animationDuration={720}
                animationEasing="ease-out"
                dot={{ r: 4, fill: '#0F766E', stroke: '#fff', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#0F172A' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
