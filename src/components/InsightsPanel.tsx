import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import type { CompanyIntelligence, InsightItem, ScenarioMode } from '../types/filings';
import { Reveal } from './Reveal';

interface InsightsPanelProps {
  intel: CompanyIntelligence;
  scenario: ScenarioMode;
}

const TONE_STYLE: Record<InsightItem['tone'], { bg: string; icon: typeof Info; iconColor: string }> = {
  positive: { bg: 'border-emerald-200/80 bg-emerald-50/30', icon: CheckCircle2, iconColor: 'text-emerald-700' },
  caution: { bg: 'border-amber-200/80 bg-amber-50/40', icon: AlertCircle, iconColor: 'text-amber-700' },
  alert: { bg: 'border-rose-200/80 bg-rose-50/40', icon: ShieldAlert, iconColor: 'text-rose-700' },
  neutral: { bg: 'border-slate-200/90 bg-white', icon: Info, iconColor: 'text-teal-700' },
};

export function InsightsPanel({ intel, scenario }: InsightsPanelProps) {
  const items = intel.insights[scenario];
  if (items.length === 0) return null;

  return (
    <section id="insights" className="space-y-4">
      <div>
        <h2 className="font-editorial text-2xl font-semibold text-slate-900">
          Key Business Developments &amp; Findings
        </h2>
        <p className="text-sm text-slate-600">
          Every statement below is derived directly from verified source records and cites its filing references.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {items.map((item, idx) => {
          const style = TONE_STYLE[item.tone];
          const Icon = style.icon;
          return (
            <Reveal key={item.id} delayMs={Math.min(idx * 45, 220)} className="h-full">
            <article className={`card-lift h-full rounded-2xl border p-4 shadow-xs sm:p-5 ${style.bg}`}>
              <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} aria-hidden="true" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {item.category.replace('-', ' ')}
                    </span>
                    <span className="font-mono-id text-[11px] text-slate-500">{item.evidence}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-700">{item.summary}</p>
                  {item.caveat && (
                    <p className="rounded-lg bg-white/80 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-600 ring-1 ring-slate-200/70">
                      <strong className="font-medium text-slate-800">Caveat:</strong> {item.caveat}
                    </p>
                  )}
                </div>
              </div>
            </article>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
