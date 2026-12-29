import { useEffect, useMemo, useState } from 'react';
import { fetchDefaultDataset, parseDatasetJson } from './data/loadDataset';
import { analyzeCompanyDataset } from './analysis/analyzeCompany';
import type { DisplayUnit, RawDataset, ScenarioMode } from './types/filings';
import { Header } from './components/Header';
import { ExecutiveSummary } from './components/ExecutiveSummary';
import { FinancialCharts } from './components/FinancialCharts';
import { CompanyTimeline } from './components/CompanyTimeline';
import { CapitalAndGovernance } from './components/CapitalAndGovernance';
import { InsightsPanel } from './components/InsightsPanel';
import { DataQualityReport } from './components/DataQualityReport';
import { FilingLedger } from './components/FilingLedger';
import { DatasetModal } from './components/DatasetModal';
import { EmptyDatasetNotice, ErrorState, LoadingState } from './components/StateViews';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string; details?: string }
  | { status: 'ready'; dataset: RawDataset; warning?: string; isCustom: boolean };

export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [displayUnit, setDisplayUnit] = useState<DisplayUnit>('lakhs');
  const [scenario, setScenario] = useState<ScenarioMode>('reported');
  const [modalOpen, setModalOpen] = useState(false);

  const loadDefault = async () => {
    setState({ status: 'loading' });
    setScenario('reported');
    const result = await fetchDefaultDataset('./filings.json');
    if (result.ok) {
      setState({ status: 'ready', dataset: result.dataset, warning: result.warning, isCustom: false });
    } else {
      setState({ status: 'error', message: result.message, details: result.details });
    }
  };

  useEffect(() => {
    void loadDefault();
  }, []);

  const handleLoadCustom = (rawText: string) => {
    setScenario('reported');
    const result = parseDatasetJson(rawText);
    if (result.ok) {
      setState({ status: 'ready', dataset: result.dataset, warning: result.warning, isCustom: true });
    } else {
      setState({ status: 'error', message: result.message, details: result.details });
    }
  };

  const intel = useMemo(() => {
    if (state.status !== 'ready') return null;
    return analyzeCompanyDataset(state.dataset, state.warning);
  }, [state]);

  if (state.status === 'loading') {
    return (
      <div className="min-h-screen bg-stone-50">
        <LoadingState />
      </div>
    );
  }

  if (state.status === 'error' || !intel) {
    return (
      <div className="min-h-screen bg-stone-50 px-4 py-8">
        <ErrorState
          title={state.status === 'error' ? state.message : 'Unable to analyze dataset.'}
          details={state.status === 'error' ? state.details : undefined}
          onReset={() => void loadDefault()}
          onUpload={() => setModalOpen(true)}
        />
        <DatasetModal open={modalOpen} onClose={() => setModalOpen(false)} onLoadJsonText={handleLoadCustom} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <Header
        intel={intel}
        displayUnit={displayUnit}
        onDisplayUnitChange={setDisplayUnit}
        scenario={scenario}
        onScenarioChange={setScenario}
        isCustomDataset={state.isCustom}
        onResetDefault={() => void loadDefault()}
        onOpenDatasetModal={() => setModalOpen(true)}
      />

      <main className="mx-auto w-full max-w-7xl space-y-10 overflow-x-clip px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <ExecutiveSummary
          intel={intel}
          displayUnit={displayUnit}
          scenario={scenario}
          onScenarioChange={setScenario}
        />

        {intel.validUniqueCount === 0 && intel.invalidCount === 0 ? (
          <EmptyDatasetNotice onUpload={() => setModalOpen(true)} />
        ) : (
          <>
            <FinancialCharts intel={intel} displayUnit={displayUnit} scenario={scenario} />
            <CompanyTimeline intel={intel} displayUnit={displayUnit} scenario={scenario} />
            <CapitalAndGovernance intel={intel} displayUnit={displayUnit} />
            <InsightsPanel intel={intel} scenario={scenario} />
          </>
        )}

        <DataQualityReport intel={intel} />
        <FilingLedger intel={intel} displayUnit={displayUnit} />
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            <strong className="font-semibold text-slate-800">FileSure Intelligence</strong> · Client-side MCA filing analyzer built with React, TypeScript &amp; Recharts.
          </p>
          <p>No data leaves your browser. Missing values are never converted to zero.</p>
        </div>
      </footer>

      <DatasetModal open={modalOpen} onClose={() => setModalOpen(false)} onLoadJsonText={handleLoadCustom} />
    </div>
  );
}
