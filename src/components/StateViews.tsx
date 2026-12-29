import { AlertTriangle, FileX2, Loader2, RotateCcw, Upload } from 'lucide-react';

export function LoadingState() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-teal-700" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-800">Analyzing MCA filing records…</p>
      <p className="text-xs text-slate-500">Validating schema, normalizing units, and scanning anomalies.</p>
    </div>
  );
}

export function ErrorState({
  title,
  details,
  onReset,
  onUpload,
}: {
  title: string;
  details?: string;
  onReset: () => void;
  onUpload: () => void;
}) {
  return (
    <div className="mx-auto my-12 max-w-xl rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <h1 className="mt-4 font-editorial text-2xl font-semibold text-slate-900">{title}</h1>
      {details && (
        <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 font-mono-id text-xs text-slate-600 ring-1 ring-slate-200">
          {details}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Load Default Dataset
        </button>
        <button
          type="button"
          onClick={onUpload}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Try Another JSON
        </button>
      </div>
    </div>
  );
}

export function EmptyDatasetNotice({ onUpload }: { onUpload: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <FileX2 className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
      <h2 className="mt-3 text-base font-semibold text-slate-900">No usable filing records found</h2>
      <p className="mt-1 text-xs text-slate-600">
        The JSON parsed cleanly, but its <code className="font-mono-id">filings</code> array contained no valid records.
      </p>
      <button
        type="button"
        onClick={onUpload}
        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
      >
        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
        Load Another File
      </button>
    </div>
  );
}
