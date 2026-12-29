import type { DisplayUnit, MoneyUnit } from '../types/filings';

export const UNIT_TO_INR: Record<MoneyUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

export const UNIT_SHORT_LABEL: Record<DisplayUnit, string> = {
  rupees: '₹',
  lakhs: 'L',
  crores: 'Cr',
};

export const UNIT_FULL_LABEL: Record<DisplayUnit, string> = {
  rupees: 'Rupees (₹)',
  lakhs: 'Lakhs (₹ L)',
  crores: 'Crores (₹ Cr)',
};

/**
 * Normalizes unit strings from MCA filings into canonical keys.
 * Returns null if missing or unrecognized (never defaults silently).
 */
export function normalizeUnitLabel(raw: unknown): MoneyUnit | null {
  if (raw === null || raw === undefined) return null;
  const cleaned = String(raw).trim().toLowerCase();
  if (!cleaned) return null;
  if (cleaned === 'rupee' || cleaned === 'rupees' || cleaned === 'inr' || cleaned === 'rs') {
    return 'rupees';
  }
  if (cleaned === 'lakh' || cleaned === 'lakhs' || cleaned === 'lac' || cleaned === 'lacs' || cleaned === 'l') {
    return 'lakhs';
  }
  if (cleaned === 'crore' || cleaned === 'crores' || cleaned === 'cr') {
    return 'crores';
  }
  return null;
}

export function toInr(value: number | null, unit: MoneyUnit | null): number | null {
  if (value === null || !Number.isFinite(value) || unit === null) return null;
  // Eliminate IEEE-754 drift (e.g. 1124.6 * 100000 === 112459999.99999999) while preserving paise.
  return Math.round(value * UNIT_TO_INR[unit] * 100) / 100;
}

export function fromInr(valueInr: number | null, displayUnit: DisplayUnit): number | null {
  if (valueInr === null || !Number.isFinite(valueInr)) return null;
  return valueInr / UNIT_TO_INR[displayUnit];
}

export function parseFiniteNumber(raw: unknown): { value: number | null; invalid: boolean } {
  if (raw === null || raw === undefined || raw === '') {
    return { value: null, invalid: false };
  }
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? { value: raw, invalid: false } : { value: null, invalid: true };
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/,/g, '').trim();
    if (!cleaned) return { value: null, invalid: false };
    const n = Number(cleaned);
    return Number.isFinite(n) ? { value: n, invalid: false } : { value: null, invalid: true };
  }
  return { value: null, invalid: true };
}

/**
 * Formats an INR value in the chosen Indian unit using `en-IN` grouping.
 * Strictly renders `—` for null/missing (never converts missing to zero!).
 */
export function formatInr(
  valueInr: number | null,
  displayUnit: DisplayUnit,
  options: { showSign?: boolean; decimals?: number; includeUnit?: boolean } = {},
): string {
  if (valueInr === null || !Number.isFinite(valueInr)) return '—';

  const { showSign = false, includeUnit = true } = options;
  const isNeg = valueInr < 0;
  const absScaled = Math.abs(valueInr) / UNIT_TO_INR[displayUnit];

  const decimals =
    options.decimals !== undefined
      ? options.decimals
      : displayUnit === 'rupees'
        ? 0
        : displayUnit === 'crores'
          ? 2
          : absScaled > 0 && absScaled < 1
            ? 2
            : 2;

  const formattedNum = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absScaled);

  const sign = isNeg ? '−' : showSign && valueInr > 0 ? '+' : '';
  if (!includeUnit) return `${sign}₹${formattedNum}`;
  if (displayUnit === 'rupees') return `${sign}₹${formattedNum}`;
  return `${sign}₹${formattedNum} ${UNIT_SHORT_LABEL[displayUnit]}`;
}

export function formatRawAmount(value: number | null, unit: MoneyUnit | null, rawUnit?: string | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: unit === 'rupees' ? 0 : 2,
  }).format(abs);
  const label = unit ?? rawUnit ?? '';
  return label ? `${sign}${formatted} ${label}` : `${sign}${formatted}`;
}

export function formatPercent(value: number | null, options: { showSign?: boolean; decimals?: number } = {}): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const { showSign = true, decimals = 1 } = options;
  const sign = value < 0 ? '−' : showSign && value > 0 ? '+' : '';
  return `${sign}${Math.abs(value).toFixed(decimals)}%`;
}
