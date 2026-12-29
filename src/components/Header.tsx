import { useEffect, useState } from 'react';
import { Database, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import type { CompanyIntelligence, DisplayUnit, ScenarioMode } from '../types/filings';
import { formatDisplayDate } from '../normalisation/dates';

interface HeaderProps {
  intel: CompanyIntelligence;
  displayUnit: DisplayUnit;
  onDisplayUnitChange: (unit: DisplayUnit) => void;
  scenario: ScenarioMode;
  onScenarioChange: (scenario: ScenarioMode) => void;
  isCustomDataset: boolean;
  onResetDefault: () => void;
  onOpenDatasetModal: () => void;
}

const UNIT_OPTIONS: Array<{ value: DisplayUnit; label: string }> = [
  { value: 'lakhs', label: '₹ L' },
  { value: 'crores', label: '₹ Cr' },
  { value: 'rupees', label: '₹' },
];

export function Header({
  intel,
  displayUnit,
  onDisplayUnitChange,
  scenario,
  onScenarioChange,
  isCustomDataset,
  onResetDefault,
  onOpenDatasetModal,
}: HeaderProps) {
  const headline = intel.headline[scenario];
  const criticalOrHigh = intel.anomalies.filter((a) => a.severity === 'critical' || a.severity === 'high').length;

  const navLinks = [
    { href: '#overview', label: 'Overview', show: true },
    { href: '#charts', label: 'Trends', show: intel.hasAnyAccounts },
    { href: '#timeline', label: 'Timeline', show: intel.years.length > 0 },
    {
      href: '#governance',
      label: 'Capital & Board',
      show: intel.hasAnyDirectors || intel.hasAnyLoans || intel.hasAnyEquity,
    },
    { href: '#insights', label: 'Key Findings', show: intel.insights[scenario].length > 0 },
    { href: '#data-quality', label: `Data Quality (${intel.anomalies.length})`, show: true },
    { href: '#ledger', label: 'Filing Ledger', show: intel.filings.length > 0 || intel.invalidRecords.length > 0 },
  ].filter((l) => l.show);

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeId, setActiveId] = useState<string>('overview');

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setScrollProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const sectionIds = navLinks.map((l) => l.href.slice(1));
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const top = visible[0]?.target.id;
        if (top) setActiveId(top);
      },
      { rootMargin: '-25% 0px -60% 0px', threshold: 0.01 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
    // Re-sync scrollspy only when section count changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navLinks.length]);

  return (
    <header className="sticky top-0 z-30 w-full max-w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 py-3">
          <div className="flex min-w-0 max-w-full items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5 text-teal-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-700">
                  FileSure Intelligence
                </span>
                {isCustomDataset && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                    Custom JSON
                  </span>
                )}
              </div>
              <p className="truncate font-editorial text-lg font-semibold leading-tight text-slate-900 sm:text-xl">
                {intel.companyName}
              </p>
            </div>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Unit Selector */}
            {intel.hasAnyAccounts && (
              <div
                className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-stone-50 p-0.5"
                role="group"
                aria-label="Display currency unit"
              >
                {UNIT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onDisplayUnitChange(opt.value)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs cursor-pointer ${
                      displayUnit === opt.value
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Scenario toggle — only when suspected unit mismatch exists */}
            {intel.hasAnyUnitSuspicions && (
              <div
                className="inline-flex shrink-0 rounded-lg border border-amber-200 bg-amber-50/70 p-0.5"
                role="group"
                aria-label="Data interpretation scenario"
              >
                <button
                  type="button"
                  onClick={() => onScenarioChange('reported')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs cursor-pointer ${
                    scenario === 'reported'
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                      : 'text-amber-800 hover:text-slate-900'
                  }`}
                >
                  <span className="sm:hidden">Reported</span>
                  <span className="hidden sm:inline">Strict Reported</span>
                </button>
                <button
                  type="button"
                  onClick={() => onScenarioChange('adjusted')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors sm:px-2.5 sm:text-xs cursor-pointer ${
                    scenario === 'adjusted'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-800 hover:text-amber-950'
                  }`}
                >
                  <span className="sm:hidden">If Cr</span>
                  <span className="hidden sm:inline">If Crores (Hyp.)</span>
                </button>
              </div>
            )}

            {isCustomDataset && (
              <button
                type="button"
                onClick={onResetDefault}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:px-2.5 cursor-pointer"
                title="Reset to default filings.json dataset"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenDatasetModal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:px-2.5 cursor-pointer"
              aria-label="Load JSON dataset"
            >
              <Upload className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              <span className="hidden sm:inline">Load JSON</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation bar */}
        <nav
          className="no-scrollbar -mb-px flex w-full max-w-full items-center gap-1 overflow-x-auto border-t border-slate-100 py-1.5"
          aria-label="Section navigation"
        >
          {navLinks.map((link) => {
            const isActive = activeId === link.href.slice(1);
            return (
              <a
                key={link.href}
                href={link.href}
                aria-current={isActive ? 'true' : undefined}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200/70'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {link.label}
              </a>
            );
          })}
          <div className="ml-auto hidden items-center gap-3 pl-4 text-[11px] text-slate-500 lg:flex">
            {headline.incorporationDateIso && (
              <span className="inline-flex items-center gap-1">
                <Database className="h-3 w-3" aria-hidden="true" />
                Inc. {formatDisplayDate(headline.incorporationDateIso)}
              </span>
            )}
            {criticalOrHigh > 0 && (
              <a
                href="#data-quality"
                className="inline-flex items-center gap-1.5 font-medium text-rose-700 hover:underline"
              >
                <span className="h-2 w-2 rounded-full bg-rose-600 animate-alert-dot" aria-hidden="true" />
                {criticalOrHigh} high-priority {criticalOrHigh === 1 ? 'flag' : 'flags'}
              </a>
            )}
          </div>
        </nav>
      </div>
      {/* GPU-accelerated reading progress hairline */}
      <div
        className="h-[2px] w-full origin-left bg-gradient-to-r from-teal-700 via-teal-500 to-emerald-500 transition-transform duration-150 ease-out"
        style={{ transform: `scaleX(${scrollProgress})` }}
        aria-hidden="true"
      />
    </header>
  );
}
