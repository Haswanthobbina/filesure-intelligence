# FileSure Intelligence — MCA Filing Storyteller

A client-side corporate intelligence web application built for the **FileSure India Private Limited** technical assessment. It transforms a company's raw Ministry of Corporate Affairs (MCA) JSON filing records into a clear, audit-friendly business narrative that a business owner, chartered accountant, or lawyer can understand within one minute.

> **Disclaimer:** The bundled dataset ([filings.json](./filings.json)) contains fictional data for *Tarangini Packaging Private Limited* (`"This company and every figure are made up."`).

---

## Problem Statement

Raw MCA filing exports frequently suffer from mixed units (`rupees` / `lakhs` / `crores`), non-ISO dates (`DD/MM/YYYY`), duplicate submissions, revised filings, missing years, suspected unit-label errors, and chronological contradictions. Displaying those figures naively produces misleading charts and wrong business conclusions.

This application **never silently discards or alters source records**—instead it normalizes safely, flags every inconsistency transparently, explains how each issue was handled, and preserves raw JSON auditability.

---

## Key Features

- **1-Minute Executive Briefing:** Company identity, incorporation date, latest revenue/profit, net margin, full-year expansion multiple & CAGR, and Filing Integrity score.
- **Interactive Unit & Scenario Controls:** Switch seamlessly between `₹ L` (Lakhs), `₹ Cr` (Crores), and `₹` (Rupees). When a suspected unit-label mismatch is detected (e.g., `S1239` FY `2023-24`), toggle transparently between **Strict Reported** and **If Crores (Unverified Hypothesis)** without mutating source data.
- **Financial Trends (Recharts):** Annual Revenue bar chart, diverging Profit/Loss bar chart, and unit-invariant Net Profit Margin line chart that breaks across missing years instead of plotting `₹0`.
- **Year-by-Year Timeline:** Pairs financial accounts with corporate events (incorporation, share allotments, director changes, loans) inside each Indian financial year (Apr–Mar), highlighting gap years, partial first year, and revised filings inline.
- **Capital, Debt & Governance:** Tracks board transitions, equity raises with implied share price, shareholder snapshots (without interpolating missing Annual returns), and loan lifecycle chronology conflicts.
- **Evidence-Based Findings:** Every insight cites exact filing IDs and includes caveats where data is partial or uncertain.
- **Data Quality & Anomaly Report:** Filterable by severity (`critical`, `high`, `medium`, `low`, `info`), detailing *what is wrong*, *why it matters*, *how it was handled*, and whether it affects financial math.
- **Source Filing Ledger:** Searchable, status-filterable, paginated (50 rows/page for large datasets) audit table with expandable raw JSON inspector.
- **Resilient Custom JSON Loader:** Upload/paste any JSON dataset or run one-click edge-case tests (empty input, malformed JSON, corrupt rows + zero base, 650-record bulk dataset).

---

## Technology Stack

- **React 19** + **TypeScript 5.8** (strict mode with `noUncheckedIndexedAccess`)
- **Vite 6** (fast dev server & static bundle)
- **Tailwind CSS v4** (minimal, restrained corporate design system)
- **Recharts** (responsive financial visualizations)
- **Lucide React** (clean iconography)
- **Zod** (runtime envelope & per-record JSON validation)
- **Vitest** (automated unit & edge-case tests)
- **ESLint + TypeScript ESLint** (static quality checks)

No backend server or API keys are required; all parsing, normalization, and analysis execute client-side in the browser.

---

## Architecture

Responsibilities are separated cleanly into four layers with **zero financial calculations inside UI components**:

```text
src/
├── types/filings.ts           # Strict TypeScript domain models
├── data/
│   ├── schema.ts              # Zod schemas (soft per-record validation)
│   └── loadDataset.ts         # Safe JSON parser & default dataset fetcher
├── normalisation/
│   ├── dates.ts               # Explicit ISO + DD/MM/YYYY calendar validator
│   ├── units.ts               # INR normalization (exact rounding) & en-IN formatting
│   └── normalise.ts           # Deduplication & revision precedence logic
├── analysis/
│   ├── financials.ts          # YoY/CAGR, sign transitions, unit-mismatch detector
│   ├── anomalies.ts           # Automated anomaly catalog & integrity score
│   ├── insights.ts            # Evidence-backed narrative generator
│   └── analyzeCompany.ts      # Single entry point -> CompanyIntelligence
├── components/                # Modular presentation components
└── __tests__/                 # Real unit tests covering math, anomalies & edge cases
```

---

## Data-Handling Principles (Tarangini Packaging Dataset)

| Issue Detected | Affected Record(s) | Treatment |
| :--- | :--- | :--- |
| Suspected 100× unit mismatch (`lakhs` vs likely `crores`) | `S1239` (FY `2023-24`) | Preserved raw (`₹8.91 L`). YoY % suppressed in Strict mode. Optional unverified "If Crores" toggle provided. |
| Mixed reporting units | `S1014`, `S1042`–`S1266` | Normalized to canonical INR with float-safe rounding; raw figure & unit always visible. |
| Conflicting / Revised Accounts | `S1166` vs `S1171` (FY `2021-22`) | Selected `S1171` (`note: "Revised"`, later filing date). `S1166` retained as `Superseded` with exact diff. |
| Loan chronology conflict | `S1102` vs `S1190` | Repayment (`2019-06-30`) precedes registration (`2020-01-20`) by 204 days. Dates preserved untouched; flagged uncertain. |
| Missing financial year | FY `2020-21` | Rendered as gap year (never `₹0`). `2019-20 → 2021-22` labelled as 2-year change + CAGR. |
| Duplicate filing ID | `S1081` (FY `2018-19`) | Deduplicated after date normalization (keeping ISO row); raw duplicate traceable in ledger. |
| Non-ISO date format | `S1081` (`"29/10/2019"`) | Parsed safely via explicit Indian `DD/MM/YYYY` calendar validator. |
| Missing Annual returns | 6 reported FYs | Shareholder counts never interpolated; only observed snapshots shown. |
| Partial startup year & late timing | `S1014` (`2016-17`), `S1129` (`2019-20`) | Annotated neutrally; full-year CAGR begins from FY `2017-18`. |

---

## Local Development

```bash
# 1. Install dependencies (use npm ci in CI environments)
npm install

# 2. Start development server
npm run dev

# 3. TypeScript check
npm run typecheck

# 4. Lint
npm run lint

# 5. Run automated tests
npm test

# 6. Production build
npm run build
```

---

## Continuous Integration (GitHub Actions)

Workflow file: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)

On every push to `main` and every pull request targeting `main`, GitHub Actions automatically runs:
1. `npm ci`
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`

To view results on GitHub: open `https://github.com/Haswanthobbina/filesure-intelligence/actions`.

---

## Documentation Artifacts

- **Professional Project Report:** [`docs/FileSure_Project_Report.pdf`](./docs/FileSure_Project_Report.pdf) (5-page A4 engineering & data-quality report)
- **Walkthrough Presentation Deck:** [`docs/FileSure_Interview_Presentation.pdf`](./docs/FileSure_Interview_Presentation.pdf) (12-slide 16:9 architecture & interview guide)

---

## Known Limitations

- Balance sheet, cash flow, operating profit/EBITDA, tax, and auditor fields are not present in the supplied JSON and are intentionally omitted rather than fabricated.
- The unit-mismatch detector uses conservative magnitude-corridor heuristics; any flagged filing must still be verified against the original signed MCA PDF (AOC-4).
- Director tenure and current board status are inferred from the supplied event filings only.

---

## AI-Assisted Development & Shareable Conversation Link

Actual, verbatim AI conversation transcripts are stored separately inside [`ai-chats/`](./ai-chats/) without rewriting or fabricating prompts or responses:

- **Direct Shareable AI Conversation Link:** https://github.com/Haswanthobbina/filesure-intelligence/blob/main/ai-chats/01-build-session.md
- **AI Chats Folder:** [`ai-chats/README.md`](./ai-chats/README.md)

---

## Deployment

- **Live URL (Vercel Production):** https://filesure-zeta.vercel.app
- **Platform:** Vercel (static Vite build, auto-linked to `Haswanthobbina/filesure-intelligence`)
- **Public Verification:** Confirmed `200 OK` without authentication for both `/` and `/filings.json` (3,164 bytes).
