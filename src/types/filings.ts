export type MoneyUnit = 'rupees' | 'lakhs' | 'crores';
export type DisplayUnit = 'lakhs' | 'crores' | 'rupees';
export type ScenarioMode = 'reported' | 'adjusted';

export type AnomalySeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type FilingStatus = 'active' | 'duplicate' | 'superseded' | 'invalid';

export interface RawDataset {
  note?: string;
  company?: string;
  filings: unknown[];
  [key: string]: unknown;
}

export interface RawFilingRecord {
  id?: unknown;
  form?: unknown;
  filed?: unknown;
  financial_year?: unknown;
  unit?: unknown;
  revenue?: unknown;
  profit?: unknown;
  shareholders?: unknown;
  directors?: unknown;
  name?: unknown;
  capital_inr?: unknown;
  shares?: unknown;
  raised_inr?: unknown;
  lender?: unknown;
  amount_inr?: unknown;
  note?: unknown;
  [key: string]: unknown;
}

export interface NormalizedDate {
  raw: string;
  iso: string | null;
  format: 'iso' | 'dmy-slash' | 'dmy-dash' | 'invalid' | 'missing';
  valid: boolean;
  error?: string;
}

export interface InvalidRecordIssue {
  rowIndex: number;
  id: string;
  reason: string;
  raw: unknown;
}

export interface NormalizedFiling {
  uid: string;
  rowIndex: number;
  id: string;
  form: string;
  formKey: string;
  date: NormalizedDate;
  financialYear: string | null;
  fyStartYear: number | null;
  status: FilingStatus;
  statusReason?: string;
  supersededByUid?: string;
  supersededById?: string;
  duplicateOfUid?: string;
  rawUnit: string | null;
  unit: MoneyUnit | null;
  rawRevenue: number | null;
  rawProfit: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  shareholders: number | null;
  directors: string[] | null;
  directorName: string | null;
  capitalInr: number | null;
  shares: number | null;
  raisedInr: number | null;
  lender: string | null;
  amountInr: number | null;
  note: string | null;
  warnings: string[];
  suspectedUnitMismatch: {
    reportedUnit: MoneyUnit;
    suspectedUnit: MoneyUnit;
    factor: number;
    adjustedRevenueInr: number | null;
    adjustedProfitInr: number | null;
    rationale: string;
  } | null;
  raw: Record<string, unknown>;
}

export type TransitionType =
  | 'growth'
  | 'decline'
  | 'flat'
  | 'turnaround-to-profit'
  | 'swing-to-loss'
  | 'loss-narrowed'
  | 'loss-widened'
  | 'from-zero'
  | 'gap-year'
  | 'not-comparable'
  | 'unavailable';

export interface GrowthMetric {
  deltaInr: number | null;
  percent: number | null;
  cagrPercent: number | null;
  periodYears: number | null;
  comparable: boolean;
  type: TransitionType;
  label: string;
  note?: string;
}

export interface YearFinancials {
  revenueInr: number | null;
  profitInr: number | null;
  marginPercent: number | null;
  revenueChange: GrowthMetric;
  profitChange: GrowthMetric;
}

export interface YearSummary {
  financialYear: string;
  startYear: number;
  isMissingYear: boolean;
  isPartialYear: boolean;
  partialYearDays: number | null;
  hasAccounts: boolean;
  hasAnnualReturn: boolean;
  hasConflict: boolean;
  hasSuspectedUnitError: boolean;
  hasLateFiling: boolean;
  accountsFiling: NormalizedFiling | null;
  supersededAccounts: NormalizedFiling[];
  annualReturnFiling: NormalizedFiling | null;
  events: NormalizedFiling[];
  shareholders: number | null;
  reported: YearFinancials;
  adjusted: YearFinancials;
  flags: string[];
}

export interface LoanLifecycle {
  key: string;
  lender: string;
  amountInr: number | null;
  registered: NormalizedFiling | null;
  repaid: NormalizedFiling | null;
  status: 'active-unrepaid' | 'repaid' | 'chronology-conflict' | 'repayment-without-registration';
  dayDifference: number | null;
  explanation: string;
}

export interface DirectorEvent {
  dateIso: string | null;
  rawDate: string;
  action: 'appointed' | 'resigned' | 'founding';
  name: string;
  filingId: string;
}

export interface DirectorSummary {
  initialDirectors: string[];
  currentDirectors: string[];
  events: DirectorEvent[];
}

export interface EquityEvent {
  filingId: string;
  dateIso: string | null;
  rawDate: string;
  type: 'incorporation' | 'share-allotment';
  amountInr: number | null;
  shares: number | null;
  impliedPricePerShare: number | null;
  directors?: string[] | null;
}

export interface AnomalyItem {
  id: string;
  code:
    | 'SUSPECTED_UNIT_ERROR'
    | 'MIXED_UNITS'
    | 'CONFLICTING_ACCOUNTS'
    | 'LOAN_CHRONOLOGY_CONFLICT'
    | 'MISSING_FINANCIAL_YEAR'
    | 'DUPLICATE_FILING'
    | 'MISSING_ANNUAL_RETURNS'
    | 'NON_ISO_DATE'
    | 'INVALID_DATE'
    | 'INVALID_RECORD'
    | 'LATE_FILING_TIMING'
    | 'PARTIAL_FIRST_YEAR'
    | 'UNKNOWN_UNIT'
    | 'LARGE_DATASET';
  severity: AnomalySeverity;
  title: string;
  affectedIds: string[];
  affectedYears: string[];
  whatIsWrong: string;
  whyItMatters: string;
  howHandled: string;
  affectsCalculations: boolean;
  details?: string;
}

export interface InsightItem {
  id: string;
  category: 'growth' | 'profitability' | 'capital' | 'governance' | 'debt' | 'data-integrity';
  tone: 'positive' | 'caution' | 'neutral' | 'alert';
  title: string;
  summary: string;
  evidence: string;
  caveat?: string;
}

export interface HeadlineSummary {
  latestYear: YearSummary | null;
  earliestAccountsYear: YearSummary | null;
  firstFullAccountsYear: YearSummary | null;
  revenueMultiple: number | null;
  fullYearCagrPercent: number | null;
  fullYearIntervalCount: number | null;
  profitableYears: number;
  lossYears: number;
  missingYearsCount: number;
  totalEquityRaisedInr: number | null;
  incorporationDateIso: string | null;
  latestShareholderCount: number | null;
  latestShareholderYear: string | null;
  previousShareholderCount: number | null;
  previousShareholderYear: string | null;
  narrative: string;
}

export interface CompanyIntelligence {
  companyName: string;
  sourceNote: string | null;
  totalRawRecords: number;
  validUniqueCount: number;
  duplicateCount: number;
  supersededCount: number;
  invalidCount: number;
  isLargeDataset: boolean;
  hasAnyAccounts: boolean;
  hasAnyUnitSuspicions: boolean;
  hasAnyEvents: boolean;
  hasAnyLoans: boolean;
  hasAnyDirectors: boolean;
  hasAnyEquity: boolean;
  filings: NormalizedFiling[];
  invalidRecords: InvalidRecordIssue[];
  years: YearSummary[];
  loans: LoanLifecycle[];
  directors: DirectorSummary;
  equity: EquityEvent[];
  anomalies: AnomalyItem[];
  insights: {
    reported: InsightItem[];
    adjusted: InsightItem[];
  };
  headline: {
    reported: HeadlineSummary;
    adjusted: HeadlineSummary;
  };
  dataQualityScore: number;
  availableUnits: MoneyUnit[];
  datasetWarning?: string;
}
