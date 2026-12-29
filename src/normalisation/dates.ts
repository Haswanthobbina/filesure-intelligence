import type { NormalizedDate } from '../types/filings';

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1800 || year > 2200) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Explicitly parses ISO (YYYY-MM-DD) and Indian (DD/MM/YYYY, DD-MM-YYYY) dates
 * without relying on locale-dependent `new Date(string)` parsing.
 */
export function parseFilingDate(rawInput: unknown): NormalizedDate {
  if (rawInput === null || rawInput === undefined || String(rawInput).trim() === '') {
    return {
      raw: '',
      iso: null,
      format: 'missing',
      valid: false,
      error: 'Filing date is missing.',
    };
  }

  const raw = String(rawInput).trim();

  // ISO: YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        raw,
        iso: null,
        format: 'invalid',
        valid: false,
        error: `Calendar date "${raw}" does not exist.`,
      };
    }
    return { raw, iso: `${year}-${pad2(month)}-${pad2(day)}`, format: 'iso', valid: true };
  }

  // Indian slash: DD/MM/YYYY
  const dmySlash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
  if (dmySlash) {
    const day = Number(dmySlash[1]);
    const month = Number(dmySlash[2]);
    const year = Number(dmySlash[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        raw,
        iso: null,
        format: 'invalid',
        valid: false,
        error: `Calendar date "${raw}" is invalid (expected DD/MM/YYYY).`,
      };
    }
    return {
      raw,
      iso: `${year}-${pad2(month)}-${pad2(day)}`,
      format: 'dmy-slash',
      valid: true,
    };
  }

  // Indian dash: DD-MM-YYYY
  const dmyDash = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(raw);
  if (dmyDash) {
    const day = Number(dmyDash[1]);
    const month = Number(dmyDash[2]);
    const year = Number(dmyDash[3]);
    if (!isValidCalendarDate(year, month, day)) {
      return {
        raw,
        iso: null,
        format: 'invalid',
        valid: false,
        error: `Calendar date "${raw}" is invalid (expected DD-MM-YYYY).`,
      };
    }
    return {
      raw,
      iso: `${year}-${pad2(month)}-${pad2(day)}`,
      format: 'dmy-dash',
      valid: true,
    };
  }

  return {
    raw,
    iso: null,
    format: 'invalid',
    valid: false,
    error: `Unrecognized date format "${raw}".`,
  };
}

/**
 * Parses an Indian Financial Year label like "2018-19" or "2018-2019".
 * Returns its canonical label ("2018-19") and numeric start year (2018).
 */
export function parseFinancialYear(raw: unknown): { label: string; startYear: number } | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().replace(/^FY\s*/i, '');
  const match = /^(\d{4})-(\d{2}|\d{4})$/.exec(cleaned);
  if (!match) return null;

  const startYear = Number(match[1]);
  const endPart = match[2] ?? '';
  const endYear = endPart.length === 2 ? Math.floor(startYear / 100) * 100 + Number(endPart) : Number(endPart);
  if (endYear !== startYear + 1) return null;

  return {
    label: `${startYear}-${String(endYear).slice(-2)}`,
    startYear,
  };
}

export function formatFyLabel(startYear: number): string {
  return `${startYear}-${String(startYear + 1).slice(-2)}`;
}

/** Returns calendar days from dateA to dateB (positive if B is later than A). */
export function diffDaysIso(isoA: string | null, isoB: string | null): number | null {
  if (!isoA || !isoB) return null;
  const a = Date.parse(`${isoA}T00:00:00Z`);
  const b = Date.parse(`${isoB}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

/** Indian FY runs April 1 (startYear) through March 31 (startYear + 1). */
export function getFyEndDateIso(startYear: number): string {
  return `${startYear + 1}-03-31`;
}

export function getFyStartDateIso(startYear: number): string {
  return `${startYear}-04-01`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDisplayDate(iso: string | null, fallback = 'Unknown date'): string {
  if (!iso) return fallback;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTH_NAMES[monthIdx] ?? '';
  return `${day} ${month} ${year}`;
}
