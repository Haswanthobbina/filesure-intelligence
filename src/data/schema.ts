import { z } from 'zod';

/**
 * Top-level envelope schema for MCA filing datasets.
 * Individual entries inside `filings` are validated softly so a single bad
 * record is quarantined rather than crashing the entire dashboard.
 */
export const DatasetEnvelopeSchema = z
  .object({
    company: z.string().trim().min(1).optional(),
    note: z.string().optional(),
    filings: z.array(z.unknown()),
  })
  .passthrough();

export const RawFilingObjectSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    form: z.string().trim().min(1),
    filed: z.union([z.string(), z.null()]).optional(),
    financial_year: z.union([z.string(), z.null()]).optional(),
    unit: z.union([z.string(), z.null()]).optional(),
    revenue: z.union([z.number(), z.string(), z.null()]).optional(),
    profit: z.union([z.number(), z.string(), z.null()]).optional(),
    shareholders: z.union([z.number(), z.string(), z.null()]).optional(),
    directors: z.array(z.string()).optional(),
    name: z.string().optional(),
    capital_inr: z.union([z.number(), z.string(), z.null()]).optional(),
    shares: z.union([z.number(), z.string(), z.null()]).optional(),
    raised_inr: z.union([z.number(), z.string(), z.null()]).optional(),
    lender: z.string().optional(),
    amount_inr: z.union([z.number(), z.string(), z.null()]).optional(),
    note: z.union([z.string(), z.null()]).optional(),
  })
  .passthrough();

export type ValidatedEnvelope = z.infer<typeof DatasetEnvelopeSchema>;
