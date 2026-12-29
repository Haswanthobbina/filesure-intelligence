import { DatasetEnvelopeSchema } from './schema';
import type { RawDataset } from '../types/filings';

export type DatasetParseResult =
  | { ok: true; dataset: RawDataset; warning?: string }
  | { ok: false; code: 'EMPTY' | 'INVALID_JSON' | 'INVALID_STRUCTURE'; message: string; details?: string };

export const LARGE_DATASET_THRESHOLD = 500;

/**
 * Safely parses a JSON string into a validated envelope.
 * Never throws; returns structured user-friendly errors for empty, malformed,
 * or structurally unexpected input.
 */
export function parseDatasetJson(rawText: string): DatasetParseResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      code: 'EMPTY',
      message: 'The input file is empty.',
      details: 'Provide a valid JSON object containing a "company" name and a "filings" array.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_JSON',
      message: 'The input is not valid JSON.',
      details: err instanceof Error ? err.message : 'Syntax error while parsing JSON.',
    };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      code: 'INVALID_STRUCTURE',
      message: 'Expected a JSON object at the top level.',
      details: 'Top-level value must be an object with a "filings" array (for example: { "company": "...", "filings": [...] }).',
    };
  }

  const envelopeCheck = DatasetEnvelopeSchema.safeParse(parsed);
  if (!envelopeCheck.success) {
    const issue = envelopeCheck.error.issues[0];
    return {
      ok: false,
      code: 'INVALID_STRUCTURE',
      message: 'Dataset structure does not match expected MCA filings format.',
      details: issue
        ? `Field "${issue.path.join('.') || 'root'}": ${issue.message}`
        : 'Expected a "filings" array.',
    };
  }

  const data = envelopeCheck.data;
  const warning = !data.company
    ? 'Company name is missing in the dataset metadata. Displaying as "Unnamed Company".'
    : undefined;

  return {
    ok: true,
    dataset: {
      ...data,
      company: data.company,
      note: data.note,
      filings: data.filings,
    },
    warning,
  };
}

export async function fetchDefaultDataset(url = './filings.json'): Promise<DatasetParseResult> {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      return {
        ok: false,
        code: 'INVALID_STRUCTURE',
        message: `Could not load filing dataset (HTTP ${response.status}).`,
        details: `Requested ${url}. Verify that filings.json is served from the public directory.`,
      };
    }
    const text = await response.text();
    return parseDatasetJson(text);
  } catch (err) {
    return {
      ok: false,
      code: 'INVALID_STRUCTURE',
      message: 'Network error while loading the filing dataset.',
      details: err instanceof Error ? err.message : 'Unable to fetch filings.json.',
    };
  }
}
