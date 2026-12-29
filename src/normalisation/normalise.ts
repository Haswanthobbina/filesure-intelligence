import { RawFilingObjectSchema } from '../data/schema';
import { parseFilingDate, parseFinancialYear } from './dates';
import { normalizeUnitLabel, parseFiniteNumber, toInr } from './units';
import type { InvalidRecordIssue, NormalizedFiling } from '../types/filings';

export interface NormalisationResult {
  filings: NormalizedFiling[];
  invalidRecords: InvalidRecordIssue[];
  duplicateCount: number;
  supersededCount: number;
}

function normalizeFormKey(form: string): string {
  return form.trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildDuplicateFingerprint(f: NormalizedFiling): string {
  return JSON.stringify({
    id: f.id.trim().toUpperCase(),
    formKey: f.formKey,
    iso: f.date.iso,
    fy: f.financialYear,
    unit: f.unit,
    rev: f.rawRevenue,
    prof: f.rawProfit,
    sh: f.shareholders,
    cap: f.capitalInr,
    shares: f.shares,
    raised: f.raisedInr,
    lender: f.lender?.toLowerCase() ?? null,
    amt: f.amountInr,
    dir: f.directorName?.toLowerCase() ?? null,
    dirs: f.directors ? [...f.directors].sort() : null,
    note: f.note?.toLowerCase() ?? null,
  });
}

function isRevisedNote(note: string | null): boolean {
  if (!note) return false;
  return /\b(revis|amend|restat|correct)/i.test(note);
}

/**
 * Parses, validates, normalizes, deduplicates, and resolves Accounts filing
 * revisions WITHOUT silently deleting any source record.
 */
export function normaliseFilings(rawFilings: unknown[]): NormalisationResult {
  const filings: NormalizedFiling[] = [];
  const invalidRecords: InvalidRecordIssue[] = [];

  for (let i = 0; i < rawFilings.length; i += 1) {
    const entry = rawFilings[i];
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
      invalidRecords.push({
        rowIndex: i + 1,
        id: `Row #${i + 1}`,
        reason: 'Expected a JSON object for this filing record.',
        raw: entry,
      });
      continue;
    }

    const parsed = RawFilingObjectSchema.safeParse(entry);
    if (!parsed.success) {
      const rec = entry as Record<string, unknown>;
      const fallbackId = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : `Row #${i + 1}`;
      const issue = parsed.error.issues[0];
      invalidRecords.push({
        rowIndex: i + 1,
        id: fallbackId,
        reason: issue
          ? `Field "${issue.path.join('.') || 'record'}": ${issue.message}`
          : 'Record is missing required "form" field or has invalid types.',
        raw: entry,
      });
      continue;
    }

    const rec = parsed.data;
    const warnings: string[] = [];
    const id = rec.id !== undefined && String(rec.id).trim() !== '' ? String(rec.id).trim() : `UNASSIGNED-${i + 1}`;
    if (rec.id === undefined || String(rec.id).trim() === '') {
      warnings.push('Filing ID is missing; assigned a synthetic placeholder.');
    }

    const form = rec.form.trim();
    const formKey = normalizeFormKey(form);
    const date = parseFilingDate(rec.filed);
    if (!date.valid && date.error) {
      warnings.push(date.error);
    } else if (date.format === 'dmy-slash' || date.format === 'dmy-dash') {
      warnings.push(`Non-ISO date "${date.raw}" normalized to "${date.iso}".`);
    }

    const fyParsed = parseFinancialYear(rec.financial_year);
    if (rec.financial_year !== null && rec.financial_year !== undefined && String(rec.financial_year).trim() !== '' && !fyParsed) {
      warnings.push(`Unrecognized financial_year value "${String(rec.financial_year)}".`);
    }

    const rawUnit = rec.unit !== null && rec.unit !== undefined && String(rec.unit).trim() !== ''
      ? String(rec.unit).trim()
      : null;
    const unit = normalizeUnitLabel(rawUnit);
    if (rawUnit && !unit) {
      warnings.push(`Unrecognized monetary unit "${rawUnit}". Values retained raw without INR conversion.`);
    }

    const revParsed = parseFiniteNumber(rec.revenue);
    const profParsed = parseFiniteNumber(rec.profit);
    if (revParsed.invalid) warnings.push(`Invalid numeric revenue value "${String(rec.revenue)}".`);
    if (profParsed.invalid) warnings.push(`Invalid numeric profit value "${String(rec.profit)}".`);

    if (formKey === 'accounts' && (revParsed.value !== null || profParsed.value !== null) && !unit) {
      warnings.push('Accounts filing has financial values without a recognized unit; cannot normalize to INR.');
    }

    const shParsed = parseFiniteNumber(rec.shareholders);
    if (shParsed.invalid) warnings.push(`Invalid shareholders value "${String(rec.shareholders)}".`);

    const capParsed = parseFiniteNumber(rec.capital_inr);
    const sharesParsed = parseFiniteNumber(rec.shares);
    const raisedParsed = parseFiniteNumber(rec.raised_inr);
    const amtParsed = parseFiniteNumber(rec.amount_inr);
    if (capParsed.invalid) warnings.push(`Invalid capital_inr value "${String(rec.capital_inr)}".`);
    if (sharesParsed.invalid) warnings.push(`Invalid shares value "${String(rec.shares)}".`);
    if (raisedParsed.invalid) warnings.push(`Invalid raised_inr value "${String(rec.raised_inr)}".`);
    if (amtParsed.invalid) warnings.push(`Invalid amount_inr value "${String(rec.amount_inr)}".`);

    const note = typeof rec.note === 'string' && rec.note.trim() ? rec.note.trim() : null;
    const directors = Array.isArray(rec.directors)
      ? rec.directors.map((d) => d.trim()).filter(Boolean)
      : null;

    filings.push({
      uid: `${id}__row${i + 1}`,
      rowIndex: i + 1,
      id,
      form,
      formKey,
      date,
      financialYear: fyParsed?.label ?? null,
      fyStartYear: fyParsed?.startYear ?? null,
      status: 'active',
      rawUnit,
      unit,
      rawRevenue: revParsed.value,
      rawProfit: profParsed.value,
      revenueInr: toInr(revParsed.value, unit),
      profitInr: toInr(profParsed.value, unit),
      shareholders: shParsed.value !== null ? Math.round(shParsed.value) : null,
      directors,
      directorName: typeof rec.name === 'string' && rec.name.trim() ? rec.name.trim() : null,
      capitalInr: capParsed.value,
      shares: sharesParsed.value,
      raisedInr: raisedParsed.value,
      lender: typeof rec.lender === 'string' && rec.lender.trim() ? rec.lender.trim() : null,
      amountInr: amtParsed.value,
      note,
      warnings,
      suspectedUnitMismatch: null,
      raw: entry as Record<string, unknown>,
    });
  }

  // Step 1: Deduplicate identical filings after date/unit normalization
  let duplicateCount = 0;
  const seen = new Map<string, NormalizedFiling>();
  for (const filing of filings) {
    const fp = buildDuplicateFingerprint(filing);
    const existing = seen.get(fp);
    if (existing) {
      // Prefer keeping the record that originally used ISO date format
      if (existing.date.format !== 'iso' && filing.date.format === 'iso') {
        existing.status = 'duplicate';
        existing.duplicateOfUid = filing.uid;
        existing.statusReason = `Exact duplicate of ${filing.id} (row #${filing.rowIndex}) after normalizing date "${existing.date.raw}" → "${existing.date.iso}".`;
        seen.set(fp, filing);
      } else {
        filing.status = 'duplicate';
        filing.duplicateOfUid = existing.uid;
        filing.statusReason = `Exact duplicate of ${existing.id} (row #${existing.rowIndex}) after date and field normalization.`;
      }
      duplicateCount += 1;
    } else {
      seen.set(fp, filing);
    }
  }

  // Step 2: Resolve multiple active Accounts filings for the same Financial Year
  // Transparent rule: explicit "Revised"/"Amended" note > latest valid filing date > later row
  let supersededCount = 0;
  const accountsByFy = new Map<string, NormalizedFiling[]>();
  for (const filing of filings) {
    if (filing.status !== 'active' || filing.formKey !== 'accounts' || !filing.financialYear) continue;
    const list = accountsByFy.get(filing.financialYear) ?? [];
    list.push(filing);
    accountsByFy.set(filing.financialYear, list);
  }

  for (const [, group] of accountsByFy) {
    if (group.length <= 1) continue;
    const ranked = [...group].sort((a, b) => {
      const revA = isRevisedNote(a.note) ? 1 : 0;
      const revB = isRevisedNote(b.note) ? 1 : 0;
      if (revA !== revB) return revB - revA;

      const dateA = a.date.iso ?? '';
      const dateB = b.date.iso ?? '';
      if (dateA !== dateB) return dateB.localeCompare(dateA);

      return b.rowIndex - a.rowIndex;
    });

    const winner = ranked[0];
    if (!winner) continue;
    for (let i = 1; i < ranked.length; i += 1) {
      const loser = ranked[i];
      if (!loser) continue;
      loser.status = 'superseded';
      loser.supersededByUid = winner.uid;
      loser.supersededById = winner.id;
      const reasonParts: string[] = [];
      if (isRevisedNote(winner.note)) reasonParts.push(`marked "${winner.note}"`);
      if (winner.date.iso && loser.date.iso && winner.date.iso !== loser.date.iso) {
        reasonParts.push(`filed later (${winner.date.iso} vs ${loser.date.iso})`);
      }
      loser.statusReason = `Superseded by ${winner.id}${reasonParts.length ? ` (${reasonParts.join(', ')})` : ''}. Retained for audit transparency.`;
      supersededCount += 1;
    }
  }

  return {
    filings,
    invalidRecords,
    duplicateCount,
    supersededCount,
  };
}
