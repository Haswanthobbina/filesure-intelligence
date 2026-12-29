import { useRef, useState } from 'react';
import { FileUp, X } from 'lucide-react';

interface DatasetModalProps {
  open: boolean;
  onClose: () => void;
  onLoadJsonText: (rawText: string, label: string) => void;
}

const SAMPLE_MALFORMED = '{ "company": "Broken Corp", "filings": [ ';
const SAMPLE_MIXED_BAD = JSON.stringify(
  {
    company: 'Resilience Demo Private Limited',
    note: 'Synthetic edge-case sample with malformed rows, zero revenue base, and negative values.',
    filings: [
      'corrupt-row-string',
      { id: 'BAD-2', note: 'missing form field' },
      { id: 'R01', form: 'Accounts', filed: '2022-10-15', financial_year: '2021-22', unit: 'lakhs', revenue: 0, profit: -12.5 },
      { id: 'R02', form: 'Accounts', filed: '2023-10-20', financial_year: '2022-23', unit: 'lakhs', revenue: 85.4, profit: 6.2 },
    ],
  },
  null,
  2,
);

function buildLargeSample(): string {
  const filings = Array.from({ length: 650 }, (_, i) => ({
    id: `BULK-${i + 1}`,
    form: i % 10 === 0 ? 'Share allotment' : 'Director joined',
    filed: '2024-03-15',
    financial_year: null,
    ...(i % 10 === 0 ? { shares: 500, raised_inr: 250000 } : { name: `Sample Director ${i + 1}` }),
  }));
  return JSON.stringify(
    {
      company: 'Large Scale Stress-Test Limited',
      note: 'Generated 650-record payload to verify pagination and memoized analysis.',
      filings,
    },
    null,
    2,
  );
}

export function DatasetModal({ open, onClose, onLoadJsonText }: DatasetModalProps) {
  const [text, setText] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    onLoadJsonText(content, file.name);
    onClose();
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dataset-modal-title"
    >
      <div className="animate-modal-panel w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="dataset-modal-title" className="font-editorial text-xl font-semibold text-slate-900">
              Load Custom MCA Filings JSON
            </h2>
            <p className="text-xs text-slate-500">
              Processed entirely in your browser — nothing is uploaded to any server.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* File upload */}
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-stone-50 p-5 text-center">
            <FileUp className="h-6 w-6 text-teal-700" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-800">Upload a filings JSON file</p>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              Choose .json file
            </button>
          </div>

          {/* Paste JSON */}
          <div>
            <label htmlFor="paste-json" className="mb-1 block text-xs font-medium text-slate-700">
              Or paste JSON directly
            </label>
            <textarea
              id="paste-json"
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='{ "company": "Example Pvt Ltd", "filings": [ ... ] }'
              className="w-full rounded-xl border border-slate-200 p-3 font-mono-id text-xs text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>

          {/* Edge-case presets */}
          <div>
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Quick Edge-Case Tests
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onLoadJsonText('', 'Empty input');
                  onClose();
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Empty input
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadJsonText(SAMPLE_MALFORMED, 'Malformed JSON');
                  onClose();
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Invalid JSON syntax
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadJsonText(SAMPLE_MIXED_BAD, 'Bad rows + zero revenue');
                  onClose();
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Malformed rows + ₹0 base
              </button>
              <button
                type="button"
                onClick={() => {
                  onLoadJsonText(buildLargeSample(), '650-record stress test');
                  onClose();
                }}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Large dataset (650 rows)
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onLoadJsonText(text, 'Pasted JSON');
                onClose();
              }}
              className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Analyze JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
