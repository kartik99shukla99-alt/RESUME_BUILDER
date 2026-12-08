# Resume Shapeshifter — Architecture

**Product:** JD-to-resume tailoring engine  
**One-line description:** Resume Shapeshifter turns any job description into a truthful, targeted resume rewrite with match scoring, gap analysis, and a side-by-side PDF proof artifact.

This document is the system architecture for the MVP defined in the problem statement. It describes how the product is structured, how data moves through the pipeline, which contracts each service must honor, and how truthfulness is enforced.

---

## 1. Architectural Goals

The architecture must make these product questions answerable, inspectable, and exportable:

1. How well does this resume match the job?
2. What should change to improve the match?
3. Which bullets can be rewritten truthfully?
4. What gaps remain after tailoring?
5. What do original vs tailored versions look like side by side?

### Design principles

| Principle | Implication |
|---|---|
| Vertical slice first | One paste-in flow to scored, rewritten, exportable output before extra inputs or persistence. |
| Structured contracts over free text | Every LLM stage returns JSON validated against Zod schemas. |
| Truth over optimization | Rewrites may only use resume evidence. Gaps are suggestions, never invented facts. |
| Explainability | Scores, rewrites, and gaps carry evidence, reasons, and confidence. |
| Separation of concerns | Parsing, scoring, tailoring, gap analysis, and PDF rendering are independent stages. |
| User review before export | The user is the last gate. Export includes a truthfulness disclaimer. |

### Explicit non-goals (MVP)

- Auto-apply to jobs
- Job-board scraping at scale
- Fabricating work history, education, certifications, or metrics
- Guaranteeing ATS ranking
- Replacing career coaching
- Perfect multi-column resume layout reconstruction
- Cover letters

---

## 2. High-Level System Context

```text
┌──────────────┐     resume text / PDF / DOCX      ┌─────────────────────────────────┐
│              │     JD text                       │                                 │
│  Job seeker  │ ────────────────────────────────► │  Resume Shapeshifter (Web App)  │
│  Coach /     │                                   │                                 │
│  Career ctr  │ ◄──────────────────────────────── │  scores, diffs, PDFs, gaps      │
└──────────────┘     tailored resume + proof PDF   └─────────────────────────────────┘
                                                                  │
                                                                  │ structured prompts
                                                                  ▼
                                                       ┌─────────────────────┐
                                                       │  Groq Cloud       │
                                                       │  (JSON mode/schema)│
                                                       └─────────────────────┘
```

Users interact only with the web app. The LLM is an internal worker, never a user-facing chat surface. Persistence is optional in MVP; a tailoring run can live in memory / session until export.

---

## 3. Recommended Tech Stack

Chosen for a Cursor-friendly TypeScript codebase with a working vertical slice.

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui | Fast UI, colocation with API routes, good PDF preview pages |
| Backend | Next.js Route Handlers | One deployable for MVP; Python FastAPI only if PDF/parsing later needs it |
| Validation | Zod | Shared runtime + TypeScript types for every domain object |
| LLM | Groq Chat Completions API via the official `groq-sdk` | Zod-validated JSON per stage; model-configurable structured output |
| Document parsing | `pdf-parse` for PDF, `mammoth` for DOCX | Text extraction before LLM cleanup |
| PDF export | `@react-pdf/renderer` in the Node.js Route Handler | Tailored resume + comparison proof from the validated run |
| Storage (MVP) | In-memory / session / local JSON | No auth required for demo |
| Storage (optional) | SQLite or Supabase Postgres | Persist users and runs later |

If parsing quality or PDF fidelity becomes a bottleneck, extract those two services into a Python FastAPI sidecar. Scoring, tailoring, and UI remain in Next.js.

---

## 4. Logical Architecture

The system is a staged pipeline, not a single prompt.

```text
                    ┌─────────────┐
                    │  UI Layer   │
                    │  App Router │
                    └──────┬──────┘
                           │ HTTP JSON
                    ┌──────▼──────┐
                    │  API Layer  │
                    │ /api/parse  │
                    │ /api/analyze│
                    │ /api/tailor │
                    │ /api/export │
                    └──────┬──────┘
                           │
         ┌─────────────────┼─────────────────┐
         ▼                 ▼                 ▼
┌────────────────┐ ┌──────────────┐ ┌─────────────────┐
│ Ingestion      │ │ Intelligence │ │ Artifact        │
│                │ │              │ │                 │
│ Resume parser  │ │ Match engine │ │ Resume PDF      │
│ JD parser      │ │ Tailor engine│ │ Comparison PDF  │
│ File extractors│ │ Gap engine   │ │ Diff highlighter│
│ Schema cleanup │ │ Guardrails   │ │ Disclaimer      │
└────────────────┘ └──────────────┘ └─────────────────┘
```

### Layer responsibilities

**UI layer**  
Collects resume + JD, shows analysis, hosts the side-by-side editor, and triggers export. No prompt logic lives in components.

**API layer**  
Owns orchestration. Each route is a thin coordinator: validate input → call one or more services → validate output → return typed JSON.

**Ingestion**  
Turns messy human documents into `ResumeProfile` and `JobDescriptionProfile`.

**Intelligence**  
Scores, rewrites, and finds gaps. This is the only layer allowed to call the LLM for reasoning.

**Artifact**  
Renders user-reviewed structured data into PDFs. It does not call the LLM.

---

## 5. Target Repository Layout

```text
RESUME_BUILDER_PROJECT/
├── architecture.md
├── app/
│   ├── page.tsx                          # landing
│   ├── tailor/page.tsx                   # input + pipeline UI
│   └── api/
│       ├── parse/route.ts
│       ├── analyze/route.ts
│       ├── tailor/route.ts
│       └── export/route.ts
├── components/
│   ├── ResumeInput.tsx
│   ├── JDInput.tsx
│   ├── ScoreCard.tsx
│   ├── GapAnalysis.tsx
│   ├── SideBySideDiff.tsx
│   ├── BulletChangeCard.tsx
│   └── PDFExportButton.tsx
├── lib/
│   ├── schemas.ts                        # Zod + inferred types
│   ├── scoring.ts                        # deterministic score helpers
│   ├── prompts.ts                        # prompt loader
│   ├── llm.ts                            # provider client + JSON parse
│   ├── guardrails.ts                     # post-LLM claim checks
│   ├── pdf.ts                            # PDF document builders
│   └── parsers/
│       ├── pdf.ts
│       └── docx.ts
├── prompts/
│   ├── jd-extraction.ts
│   ├── resume-parser.ts
│   ├── match-scoring.ts
│   ├── bullet-rewriter.ts
│   ├── gap-analysis.ts
│   └── resume-assembly.ts
└── types/                                # optional re-exports from schemas
```

Keep prompts in dedicated files. Keep rendering components away from business logic.

---

## 6. Domain Model

All major objects are Zod schemas. TypeScript types are inferred from those schemas. Nothing downstream of the LLM may trust unvalidated JSON.

### 6.1 ResumeProfile

Structured resume after parse/cleanup.

```ts
ResumeProfile {
  contact: {
    name?: string
    email?: string
    phone?: string
    location?: string
    links?: string[]
  }
  summary: string
  skills: string[]
  experience: Array<{
    company: string
    title: string
    startDate: string
    endDate: string
    bullets: string[]
  }>
  projects: Array<{
    name: string
    bullets: string[]
    technologies?: string[]
  }>
  education: Array<{
    school: string
    credential: string
    endDate?: string
  }>
  certifications: Array<{
    name: string
    issuer?: string
  }>
}
```

The parser must preserve these logical sections even if the source resume uses non-standard headings.

### 6.2 JobDescriptionProfile

```ts
JobDescriptionProfile {
  jobTitle: string
  company: string
  requiredSkills: string[]
  preferredSkills: string[]
  responsibilities: string[]
  qualifications: string[]
  tools: string[]
  keywords: string[]
  seniorityLevel: string
  domainSignals: string[]
  rawText: string
}
```

### 6.3 MatchScore

Explainable 0–100 score. Never a naked number.

```ts
MatchScore {
  overallScore: number            // 0–100
  skillCoverageScore: number
  responsibilityAlignmentScore: number
  keywordScore: number
  seniorityScore: number
  criticalMissingRequirements: string[]
  explanation: string
}
```

A tailoring run stores **two** scores: `originalMatch` and `tailoredMatch`.

### 6.4 TailoredResume

```ts
TailoredBullet {
  original: string
  tailored: string
  changeReason: string
  keywordsAddressed: string[]
  confidence: "high" | "medium" | "low"
  riskFlag: string                // empty if none
}

TailoredResume {
  tailoredSummary: string
  tailoredSkills: string[]
  tailoredExperience: Array<{
    company: string
    title: string
    bullets: TailoredBullet[]
  }>
  tailoredProjects?: Array<{
    name: string
    bullets: TailoredBullet[]
  }>
}
```

### 6.5 ResumeGap

```ts
ResumeGap {
  name: string
  importance: "high" | "medium" | "low"
  jdEvidence: string
  resumeEvidence: string          // empty if not mentioned
  suggestedAction: string
  canSafelyAdd: boolean
}
```

Suggested actions are constrained to:

- Add if you have this experience
- Leave out if not true
- Mention in skills section if familiar
- Add a project bullet if applicable
- Prepare to address this in interview

### 6.6 TailoringRun

Aggregate object for UI, session, and PDF.

```ts
TailoringRun {
  id: string
  createdAt: string
  resumeOriginal: ResumeProfile
  resumeRawText: string
  job: JobDescriptionProfile
  originalMatch: MatchScore
  tailoredResume?: TailoredResume
  tailoredMatch?: MatchScore
  gaps: ResumeGap[]
  status: "parsed" | "analyzed" | "tailored" | "exported"
  userConfirmed: boolean
}
```

Optional persistence entities if storage is added later: `User`, `Resume`, `JobDescription`, `TailoringRun`, `MatchScore`, `GapAnalysis`, `ExportedDocument`.

---

## 7. End-to-End Pipeline

MVP user flow maps 1:1 onto pipeline stages.

```text
[1 Upload/Paste Resume] → [2 Paste JD] → [3 Analyze] → [4 Tailor] → [5 Review] → [6 Export]
```

### Stage 1 — Ingest resume

1. Accept pasted text (required for vertical slice).
2. Optionally accept PDF (`pdf-parse`) or DOCX (`mammoth`) and extract text.
3. Run resume-parser prompt to produce `ResumeProfile`.
4. Validate with Zod. On failure, retry once with a repair prompt, then surface an error.

**Failure modes:** multi-column PDFs, broken reading order, non-standard section names. Mitigation: always keep `resumeRawText` so later stages can fall back to original wording.

### Stage 2 — Ingest job description

1. Accept pasted JD text (MVP). URL extraction is a later enhancement.
2. Run JD-extraction prompt.
3. Validate `JobDescriptionProfile`.
4. Persist raw JD text on the run for evidence quotes.

### Stage 3 — Analyze (no rewrite yet)

1. Match engine scores original resume vs JD → `originalMatch`.
2. Gap engine produces initial gaps.
3. UI shows JD summary, extracted requirements, original score, and gaps.

This stage is independently callable so the user can decide whether tailoring is worth it.

### Stage 4 — Tailor

1. Bullet rewriter rewrites relevant experience and project bullets.
2. Optionally rewrite summary and reorder skills (never invent skills).
3. Guardrails scan each rewrite for unsupported claims.
4. Match engine scores the tailored resume → `tailoredMatch`.
5. Gap engine re-runs against the tailored resume so remaining gaps stay honest.

### Stage 5 — Review

UI renders:

- Score cards (before / after + explanations)
- Side-by-side original vs tailored bullets
- Per-bullet reason, keywords, confidence, risk flag
- Gap list with importance and suggested action

Low-confidence or risk-flagged bullets require visual emphasis. Export is disabled until the user acknowledges review (`userConfirmed = true`) in later polish; MVP can warn instead of hard-block.

### Stage 6 — Export

Artifact layer generates:

1. Tailored resume PDF
2. Side-by-side comparison PDF (primary proof artifact)
3. Optional markdown / DOCX later

PDFs are generated from structured `TailoringRun` data, not from a second LLM pass.

---

## 8. API Design

All routes accept and return JSON. File uploads use `multipart/form-data` only on parse.

### `POST /api/parse`

**Input:** `{ resumeText?: string }` or uploaded file + `{ jdText: string }`  
**Output:** `{ runId, resume: ResumeProfile, job: JobDescriptionProfile }`

Splits into two internal services so resume parse and JD parse can be retried independently.

### `POST /api/analyze`

**Input:** `{ resume: ResumeProfile, job: JobDescriptionProfile }`  
**Output:** `{ originalMatch: MatchScore, gaps: ResumeGap[] }`

No rewriting. Cheap enough to re-run after the user edits pasted text.

### `POST /api/tailor`

**Input:** `{ resume, job, originalMatch }`  
**Output:** `{ tailoredResume, tailoredMatch, gaps, rejectedRewrites[] }`

`rejectedRewrites` are bullets the guardrail stripped or reverted to original.

### `POST /api/export`

**Input:** `{ run: TailoringRun, format: "resume-pdf" | "comparison-pdf" }`  
**Output:** PDF bytes (`application/pdf`) with an attachment filename. The route bounds JSON input to 1 MB, validates a tailored/exported `TailoringRun` with both scores, recomputes weighted overall scores, and returns a user-safe `EXPORT` error if rendering fails. The Node-only `@react-pdf/renderer` builders consume the run directly; this layer never calls the LLM.

The comparison PDF is the definition-of-done artifact.

### Error contract

```ts
{
  error: {
    code: "VALIDATION" | "PARSE" | "LLM" | "GUARDRAIL" | "EXPORT"
    message: string
    stage: string
  }
}
```

Never return unvalidated LLM text as if it were a domain object.

---

## 9. Intelligence Services

### 9.1 Resume parsing service

- Extract text from paste / PDF / DOCX.
- LLM cleanup maps noisy text into `ResumeProfile`.
- Deterministic post-processing: trim bullets, drop empty sections, normalize dates if possible.

### 9.2 JD parsing service

Extracts title, company, required vs preferred skills, tools, responsibilities, qualifications, seniority, domain keywords, and soft-skill signals.

Required vs preferred must stay distinct; scoring weights them differently.

### 9.3 Match engine

Produces an explainable 0–100 overall score from:

| Signal | Intent |
|---|---|
| Required skill coverage | Share of required skills evidenced in resume |
| Preferred skill coverage | Weaker weight than required |
| Experience / responsibility alignment | Overlap of JD responsibilities with bullets |
| Keyword alignment | Domain terms and tools, penalize stuffing later in quality review |
| Seniority alignment | Resume scope vs JD seniority |
| Critical missing requirements | Explicit deductions with named gaps |

**Scoring policy:** LLM may propose component scores and an explanation, but the API must clamp ranges, recompute `overallScore` from weighted components in `lib/scoring.ts`, and keep the formula documented in the UI explanation. This prevents a precise-looking but opaque number.

Suggested MVP weights (tunable):

- Required skills: 35%
- Responsibilities: 25%
- Keywords / tools: 15%
- Preferred skills: 10%
- Seniority: 15%
- Then subtract a critical-miss penalty (capped)

Both original and tailored scores use the same function.

### 9.4 Tailoring engine

Operates bullet-by-bullet, then assembles the resume.

For each relevant bullet:

- Preserve meaning and facts
- Improve JD alignment
- Prefer stronger action verbs
- Use JD terminology only where truthful
- Keep or improve metrics only if they already exist
- Stay resume-length; no keyword stuffing
- Preserve original career level

Metadata is mandatory: original, tailored, change reason, keywords addressed, confidence, risk flag.

The engine may also:

- Rewrite the summary from existing evidence
- Reorder skills (present skills first if they match the JD)
- Re-emphasize projects that match the JD

It must not add employers, degrees, certifications, technologies absent from the resume, invented metrics, or unsupported leadership scope.

### 9.5 Gap engine

Flags:

- Missing required skills
- Weakly represented required skills
- Missing tools / technologies
- Missing domain experience
- Missing seniority indicators
- Unsupported JD requirements that must not be invented

Each gap includes name, importance, JD evidence, resume evidence, suggested action, and `canSafelyAdd`.

`canSafelyAdd = true` only when the resume already contains close evidence (synonym, related tool, implied adjacent skill). Otherwise the UI treats it as a user-confirmation suggestion.

### 9.6 PDF generation service

Two documents, no LLM:

1. **Tailored resume PDF** — ATS-friendly single-column layout: contact, summary, skills, experience, projects, education, certifications.
2. **Comparison PDF** — the proof artifact:
   - Header: job title and company
   - Original score vs tailored score
   - JD requirements summary
   - Left: original bullets / sections
   - Right: tailored bullets / sections
   - Highlighted changed bullets
   - Gap analysis summary
   - Disclaimer: user must verify all content before use

MVP does not attempt perfect reconstruction of complex multi-column originals.

---

## 10. LLM Prompt Architecture

Six separate prompts, never one mega-prompt:

| File | Purpose |
|---|---|
| `prompts/jd-extraction.ts` | JD → `JobDescriptionProfile` |
| `prompts/resume-parser.ts` | Raw resume text → `ResumeProfile` |
| `prompts/match-scoring.ts` | Resume + JD → component scores + explanation |
| `prompts/bullet-rewriter.ts` | Resume + JD → `TailoredResume` |
| `prompts/gap-analysis.ts` | Resume + JD → `ResumeGap[]` |
| `prompts/resume-assembly.ts` | Merge accepted bullets into final structured resume |

### Shared prompt rules

Every intelligence prompt must instruct the model to:

- Never invent experience
- Use only evidence from the resume
- Mark uncertain suggestions clearly
- Keep bullets resume-appropriate in length
- Prefer concrete impact and measurable outcomes already present
- Avoid keyword stuffing
- Preserve the user's original career level
- Explain every meaningful rewrite
- Return strict JSON matching the schema

### Groq client (`lib/llm.ts`)

1. Use the official server-side `groq-sdk` client with `GROQ_API_KEY`; select a Groq-hosted model using `GROQ_MODEL`. Never expose the key to client code.
2. Request Groq Structured Outputs (`json_schema`) when the configured model supports it. If Groq rejects generated output with `json_validate_failed`, retry that request once in JSON Object Mode. Otherwise use JSON Object Mode directly; Zod validation and the repair retry still apply.
3. Parse the JSON response and validate it against the stage's Zod schema.
4. On parse/schema failure, make one repair request containing validation issues.
5. Retry one 429 only when `Retry-After` is between 1 and 30 seconds. Map other provider failures to user-safe `LLM` errors and never log prompts, completions, authorization headers, or provider response bodies.
6. If the repaired output is still invalid, fail the stage with `error.code = "LLM"`.

Use low temperature (~0.2) for parse/score/gap and modestly higher temperature (~0.4) for rewriting. Model availability and capabilities can change. See the official [Groq Quickstart](https://console.groq.com/docs/quickstart), [Structured Outputs](https://console.groq.com/docs/structured-outputs), and [model list](https://console.groq.com/docs/models).

---

## 11. Truthfulness Guardrails

Guardrails are a dedicated post-processor (`lib/guardrails.ts`), not only prompt text.

### Hard bans

The system must not add:

- Employers not in the original resume
- Degrees or certifications not in the original resume
- Technologies not present unless marked as a gap suggestion (`canSafelyAdd` still requires user confirmation)
- Metrics that were not provided
- Leadership scope not implied by the original
- Expert-level proficiency claims without support

### Detection strategy (MVP)

Deterministic checks after each rewrite:

- Company / school / credential names in tailored output must exist in original profile
- Numbers and `%` / `$` metrics in a tailored bullet must appear in that original bullet (or the same job entry)
- New tool/skill tokens not in resume skills, bullets, or projects → risk flag or revert
- Seniority inflations (`led`, `managed`, `architected`, `expert`) when original used weaker verbs → risk flag

Uncertain content is labeled `confidence: "low"` and `riskFlag` set. UI shows it as “suggestion — confirm before using.”

### Product-level mitigations

- Evidence shown for every rewrite
- Disclaimer on UI and PDF
- User review before export
- Low-confidence changes visually flagged
- Gaps distinguish “missing” from “safe to add”

---

## 12. Frontend Architecture

### Screens

| Screen | Job |
|---|---|
| Landing | Value prop and start CTA |
| Input | Resume paste/upload + JD paste + Analyze |
| Analysis | JD summary, original score, gaps |
| Side-by-side editor | Bullet diffs, reasons, accept/reject later |
| Export | Download tailored PDF and comparison PDF |

MVP may be a single `app/tailor/page.tsx` with stepped sections rather than five routes.

### Client state

A single `TailoringRun` object in React state is enough for MVP. Optional `sessionStorage` so refresh does not wipe a demo.

Components:

- `ResumeInput` / `JDInput` — collection only
- `ScoreCard` — original vs tailored + explanation
- `GapAnalysis` — importance-sorted list
- `SideBySideDiff` / `BulletChangeCard` — per-bullet metadata
- Resume PDF and comparison PDF download buttons — call `/api/export` and download response bytes

Components never construct prompts or call the model directly.

### UX requirements tied to architecture

- Loading states per stage (parse, analyze, tailor, export)
- Stage-specific error messages
- Sample resume + sample JD for demos
- Clear before/after scores
- Highlighted changed bullets

---

## 13. Storage Architecture

### MVP

No auth. A run lives in:

- Server memory keyed by `runId` for the duration of the request chain, and/or
- Client state for the session

This is enough for a portfolio demo.

### Optional persistence

```text
User 1──* Resume
User 1──* JobDescription
User 1──* TailoringRun
TailoringRun 1──1 original MatchScore
TailoringRun 1──1 tailored MatchScore
TailoringRun 1──* ResumeGap
TailoringRun 1──* ExportedDocument
```

SQLite for local prototype; Supabase/Postgres if multi-user. Do not persist raw LLM transcripts unless needed for debugging, and never store uploaded files longer than the run without consent.

---

## 14. Security, Privacy, and Configuration

- `GROQ_API_KEY` lives in server env only (for example `.env`); never expose it through `NEXT_PUBLIC_*` or client code. `GROQ_MODEL` is a non-secret configuration value.
- Uploaded resumes are sensitive PII. Process in memory; delete temp files after parse.
- Rate-limit tailor endpoints in production; LLM cost is the main abuse vector.
- Sanitize text before PDF generation.
- Do not log full resume bodies in production logs.

---

## 15. Quality Bar (Architectural Implications)

| Quality attribute | How architecture enforces it |
|---|---|
| Truthful | Split prompts + guardrail service + risk flags |
| Concise / ATS-friendly | Assembly prompt + single-column PDF template |
| Specific to the JD | Scoring and rewrite both consume the same `JobDescriptionProfile` |
| Easy to review | Bullet-level metadata and side-by-side UI |
| Exportable | Artifact layer consumes `TailoringRun` only |
| Clearly different where relevant | Diff highlighting; unchanged bullets stay unchanged |
| Not keyword-stuffed | Prompt rule + optional token-overlap check |
| Honest gaps | Gap engine after tailoring, `canSafelyAdd` default false |
| Explainable scores | Component scores + `lib/scoring.ts` formula + explanation text |

---

## 16. Risks and Mitigations

### Parsing

| Risk | Mitigation |
|---|---|
| Multi-column resumes parse poorly | Prefer pasted text in MVP; keep raw text; warn on PDF |
| PDF reading order breaks | `pdf-parse` then LLM cleanup; allow user to edit extracted text |
| Non-standard section names | LLM section mapping with Zod required keys |

### LLM

| Risk | Mitigation |
|---|---|
| Overstated experience | Guardrails + risk flags + revert |
| Unsupported keywords | Skill/token allowlist from original resume |
| Inconsistent JSON | JSON mode + Zod + one repair retry |
| Score looks more precise than it is | Deterministic aggregation + explanation, integer scores |

### Product

| Risk | Mitigation |
|---|---|
| Users trust output blindly | Disclaimer, review step, confidence labels |
| Expected ATS guarantees | Copy and architecture treat score as alignment, not ranking |
| Vague JDs | Gap engine can return low-confidence, low-importance gaps |

---

## 17. Implementation Phases

Architecture should be delivered as a vertical slice, then hardened.

### Phase 1 — Static prototype

- UI for resume and JD paste
- Mock parse / score JSON
- Browser side-by-side comparison
- No LLM yet; proves contracts and screens

### Phase 2 — LLM integration

- Wire the six prompts through `/api/parse`, `/api/analyze`, `/api/tailor`
- Zod validation on every response
- Real scores, rewrites, and gaps

### Phase 3 — PDF export

- Tailored resume PDF
- Comparison PDF with highlights, scores, JD summary, gaps, disclaimer

### Phase 4 — Validation and guardrails

- Reject unsupported numeric claims in rewritten bullets and summaries; remove unsubstantiated skills and flag seniority inflation.
- Show rejected suggestions plus low-confidence and risk badges in the review UI.
- Require review confirmation in the UI and enforce it in `POST /api/export`.
- Require related resume evidence before a gap can be marked safe to add.

### Phase 5 — Polish

- Sample resume and JD
- Download buttons, loading and error states
- Input of PDF/DOCX
- UI refinement for demo/portfolio quality

---

## 18. Definition of Done (Architecture View)

The system is done when a real job listing plus a real or realistic resume can produce a complete comparison PDF containing:

- Original resume content
- Tailored resume content
- Original match score and tailored match score
- JD keyword and requirement summary
- Bullet-level rewrite explanations
- Gap analysis
- Truthfulness disclaimer

Internally, that means a valid `TailoringRun` passed through parse → analyze → tailor → guardrails → export with no unvalidated LLM output reaching the PDF.

---

## 19. Demo Architecture Path

For the required demo, exercise the production pipeline, not mocks:

1. Load sample or real resume text.
2. Paste a real job listing.
3. `POST /api/parse` → `POST /api/analyze` → show original score and JD analysis.
4. `POST /api/tailor` → show tailored resume, new score, gaps.
5. Review diffs.
6. `POST /api/export` with `comparison-pdf`.

The proof artifact must show improved alignment **without** fabricated experience.

---

## 20. Future Extensions (Out of MVP Architecture)

These must not leak into MVP services:

- Job URL fetch and readable-text extraction
- Cover letter generation
- Multi-user auth and resume library
- Auto-apply / job-board integrations
- Multi-column original-layout reconstruction
- Python FastAPI sidecar for heavier parsing/PDF

When added, they become new adapters around the same domain model (`ResumeProfile`, `JobDescriptionProfile`, `TailoringRun`), not a rewrite of the pipeline.
