# Resume Shapeshifter — Phase-Wise Implementation Plan

This plan turns [architecture.md](./architecture.md) into an ordered build sequence. Each phase ships a usable increment. Do not start the next phase until the current exit criteria pass.

**North star:** paste resume + real JD → original score → truthful rewrite → tailored score → gaps → side-by-side comparison PDF.

**Build rule:** vertical slice first. One paste-in flow beats extra inputs, auth, or persistence.

---

## How to use this plan

| Rule | Meaning |
|---|---|
| Contracts first | Zod schemas in `lib/schemas.ts` exist before UI polish or LLM calls. |
| No mega-prompt | Six prompt files, four API routes, independent stages. |
| UI never talks to the LLM | Components call `/api/*` only. |
| PDF never talks to the LLM | Export consumes a validated `TailoringRun`. |
| Truth over match | A lower score with honest bullets beats a stuffed rewrite. |

**Suggested order inside a phase:** schemas → lib → API (or mocks) → UI → manual demo check.

**Out of MVP (do not pull into these phases):** job URL scraping, cover letters, auth, resume library, auto-apply, multi-column layout reconstruction, Python sidecar.

---

## Current starting point

Phases 0–5 are implemented with Groq. PDF/DOCX resume uploads extract text in memory for editing before analysis. Groq can still return HTTP 429 when an account/model rate limit is reached.

---

## Phase 0 — Project scaffolding

**Goal:** a runnable Next.js app with the target folder layout and shared types.

### Work

1. Create Next.js App Router project with TypeScript, Tailwind CSS, and shadcn/ui.
2. Add env template: `GROQ_API_KEY` and `GROQ_MODEL` (server-only, unused until Phase 2).
3. Create empty-but-real modules matching architecture layout:
   - `lib/schemas.ts`
   - `lib/scoring.ts` (stub formula)
   - `lib/llm.ts` (unused stub)
   - `lib/guardrails.ts` (passthrough stub)
   - `lib/pdf.ts` (stub)
   - `prompts/*.ts` (empty exports)
   - `app/api/{parse,analyze,tailor,export}/route.ts` (placeholder JSON)
4. Add `app/page.tsx` landing shell and `app/tailor/page.tsx` empty workspace.
5. Document run commands in a short `README.md` (dev only).

### Files to create

```text
app/page.tsx
app/tailor/page.tsx
app/api/parse/route.ts
app/api/analyze/route.ts
app/api/tailor/route.ts
app/api/export/route.ts
lib/schemas.ts
lib/scoring.ts
components/ (empty barrels ok)
prompts/ (six files)
.env.example
```

### Exit criteria

- `npm run dev` loads landing and `/tailor`.
- Folder layout matches architecture §5.
- No LLM calls yet.

---

## Phase 1 — Static prototype

**Goal:** prove screens, contracts, and the six-step UX with **mock JSON**. No LLM.

Architecture: UI for paste, mock parse/score, browser side-by-side.

### 1.1 Domain contracts

Implement Zod schemas and inferred types in `lib/schemas.ts`:

- `ResumeProfile`
- `JobDescriptionProfile`
- `MatchScore`
- `TailoredBullet` / `TailoredResume`
- `ResumeGap`
- `TailoringRun`
- API error object `{ code, message, stage }`

Lock suggested-action enum to the five allowed strings in architecture §6.5.

### 1.2 Deterministic scoring helper (mock-friendly)

Implement `lib/scoring.ts`:

- Weights: required 35%, responsibilities 25%, keywords 15%, preferred 10%, seniority 15%.
- Clamp components 0–100.
- Integer `overallScore`.
- Capped critical-miss penalty.
- Same function used later for original and tailored scores.

Phase 1 can feed this with **hand-written component scores** from fixtures.

### 1.3 Fixture data

Add `lib/fixtures/` or `data/`:

- Sample resume text
- Sample JD text (real listing language)
- Parsed `ResumeProfile` and `JobDescriptionProfile`
- `originalMatch`, `tailoredResume`, `tailoredMatch`, `gaps`

Fixtures must be truthful: tailored bullets only rephrase fixture resume facts.

### 1.4 Mock API routes

| Route | Behavior |
|---|---|
| `POST /api/parse` | Ignore body quality; return fixture profiles + `runId` |
| `POST /api/analyze` | Return fixture `originalMatch` + gaps |
| `POST /api/tailor` | Return fixture tailored resume, `tailoredMatch`, remaining gaps, `rejectedRewrites: []` |
| `POST /api/export` | `501` or JSON `{ ok: false, reason: "phase-3" }` |

Validate **outgoing** mock payloads with Zod so UI is contract-correct.

### 1.5 UI — single tailor page (stepped)

`app/tailor/page.tsx` holds one `TailoringRun` in React state.

Build components:

| Component | Responsibility |
|---|---|
| `ResumeInput` | Paste textarea (upload later) |
| `JDInput` | Paste textarea |
| `ScoreCard` | Original (and later tailored) score + explanation |
| `GapAnalysis` | Importance-sorted gaps |
| `SideBySideDiff` | Original vs tailored sections |
| `BulletChangeCard` | Reason, keywords, confidence, risk flag |
| `PDFExportButton` | Disabled, labeled “coming in Phase 3” |

Stepped flow on one page:

1. Paste resume + JD → Analyze  
2. Show JD summary, original score, gaps  
3. Generate tailored resume  
4. Side-by-side review  
5. Export placeholder  

Landing page: value prop + CTA to `/tailor`. Copy must say the score is **alignment**, not ATS rank.

### 1.6 Client state

- `TailoringRun` in React state.
- Optional `sessionStorage` so refresh keeps a demo.

### Exit criteria

- Paste anything (or load sample) → Analyze shows original score, JD fields, gaps.
- Generate shows side-by-side bullets with change metadata.
- Tailored score appears after generate.
- No model API key required.
- Types/schemas are the ones Phase 2 will validate for real.

---

## Phase 2 — LLM integration

**Goal:** replace mocks with the real intelligence pipeline using Groq. Still no PDF files.

Architecture: six prompts through `/api/parse`, `/api/analyze`, `/api/tailor`; Zod on every response.

### 2.1 Groq LLM client

Implement `lib/llm.ts` with the Groq chat API:

1. Read `GROQ_API_KEY` and `GROQ_MODEL` on the server only. Default model: `qwen/qwen3.8-27b`. Return a user-safe `LLM` error when the key is missing; never include credentials in client bundles.
2. Call Groq Chat Completions using Structured Outputs (`json_schema`) for supported models. If Groq returns `json_validate_failed`, retry that request once in JSON Object Mode; other models start in JSON Object Mode. Zod validation and one repair retry still validate every result. See the official [Groq Quickstart](https://console.groq.com/docs/quickstart), [Structured Outputs](https://console.groq.com/docs/structured-outputs), and [model list](https://console.groq.com/docs/models).
3. Parse JSON.
4. Zod validate.
5. Make one repair retry with schema error text.
6. Retry one 429 only when `Retry-After` is between 1 and 30 seconds; otherwise fail safely with `{ code: "LLM", stage }`.

Temperatures: ~0.2 parse/score/gap, ~0.4 rewrite.

Never log full resume bodies, completions, API keys, or provider response bodies.

### 2.2 Six prompts (separate files)

| File | Input | Output schema |
|---|---|---|
| `prompts/resume-parser.ts` | Raw resume text | `ResumeProfile` |
| `prompts/jd-extraction.ts` | JD text | `JobDescriptionProfile` |
| `prompts/match-scoring.ts` | Resume + JD | Component scores + explanation + critical misses |
| `prompts/gap-analysis.ts` | Resume + JD | `ResumeGap[]` |
| `prompts/bullet-rewriter.ts` | Resume + JD | `TailoredResume` |
| `prompts/resume-assembly.ts` | Accepted bullets + original profile | Final structured tailored resume |

Shared prompt rules (architecture §10): no invented experience, resume evidence only, mark uncertainty, resume-length bullets, no keyword stuffing, preserve career level, explain rewrites, strict JSON.

### 2.3 Ingestion services (text only)

- Resume: paste → parser prompt → trim empty sections / bullets.
- JD: paste → extraction prompt. Keep `rawText`.
- Required vs preferred skills stay distinct.

PDF/DOCX upload is implemented in Phase 5; pasted text remains supported.

Always keep `resumeRawText` on the run.

### 2.4 Wire analyze

`POST /api/analyze`:

1. Validate `ResumeProfile` + `JobDescriptionProfile`.
2. Call match-scoring prompt.
3. Recompute `overallScore` in `lib/scoring.ts` (do not trust model overall).
4. Call gap-analysis prompt on **original** resume.
5. Default `canSafelyAdd` to false unless evidence is explicit.

### 2.5 Wire tailor

`POST /api/tailor`:

1. Bullet rewrite (experience + projects).
2. Optional summary rewrite and skill **reorder** (no new skills).
3. Pass through `lib/guardrails.ts` stub (real checks in Phase 4) — still return `rejectedRewrites`.
4. Assemble via `resume-assembly` prompt or deterministic merge.
5. Score tailored resume with the **same** `lib/scoring.ts`.
6. Re-run gap engine on tailored resume.

### 2.6 API error contract

All routes return:

```ts
{ error: { code: "VALIDATION" | "PARSE" | "LLM" | "GUARDRAIL" | "EXPORT", message: string, stage: string } }
```

UI maps `stage` to the step that failed.

### 2.7 UI updates

- Per-stage loading (parse, analyze, tailor).
- Stage-specific errors.
- Show model-backed JD summary, scores, gaps, diffs.
- Keep sample-load button pointing at fixtures for demos (fixtures are inputs now, not outputs).

### Exit criteria

- Real JD + realistic resume produce parse → analyze → tailor without mock data.
- Original and tailored scores both go through `lib/scoring.ts`.
- Every rewrite has original, tailored, reason, keywords, confidence, riskFlag.
- Invalid LLM JSON is repaired once or surfaces `LLM` error — never shown as a domain object.
- Guardrail logic may still be thin; fabrication must already be blocked in prompts.

---

## Phase 3 — PDF export

**Goal:** definition-of-done proof artifact from structured run data.

Architecture: tailored resume PDF + comparison PDF; no LLM in artifact layer.

### 3.1 PDF library

Use `@react-pdf/renderer` in the Node.js export route. Keep document components in `lib/pdf.tsx`; no browser renderer or temporary files.

Implement `buildResumePdf` and `buildComparisonPdf` in `lib/pdf.tsx`. They render from the validated `TailoringRun` and do not call the LLM. `POST /api/export` validates input, recomputes weighted overall scores, selects a builder, and returns PDF bytes with a safe filename. Limit export JSON bodies to 1 MB and return a user-safe `EXPORT` error if rendering fails.

### 3.2 Tailored resume PDF

Single-column ATS-friendly:

- Contact
- Summary
- Skills
- Experience
- Projects
- Education
- Certifications

Do not recreate multi-column originals.

### 3.3 Comparison PDF (primary proof)

Must include:

- Header: job title + company
- Original score vs tailored score
- JD requirements / keyword summary
- Left original, right tailored
- Highlighted changed bullets
- Gap analysis summary
- Disclaimer: user must verify all content before use

Optional: short rewrite-reason appendix if space allows; otherwise UI remains source of full reasons.

### 3.4 Export API

`POST /api/export`

- Input: `{ run: TailoringRun, format: "resume-pdf" | "comparison-pdf" }`
- Validate run with Zod (must be `status: "tailored"` or `"exported"` and include both scores)
- Output: `application/pdf` bytes
- Sanitize text before render

### 3.5 UI

Enable separate “Resume PDF” and “Comparison PDF” downloads. Use a Blob URL and the response filename, revoke the URL after download, disable both buttons during export, and warn while still allowing downloads when the run has not been confirmed.

Phase 3 may **warn** if the user has not reviewed; Phase 4 adds a server-enforced confirmation requirement.

### Exit criteria

- Comparison PDF from a real listing contains original, tailored, both scores, JD summary, highlighted diffs, gaps, disclaimer.
- PDFs match the `TailoringRun` on screen (no second model pass).
- Demo path in architecture §19 works through export.

---

## Phase 4 — Validation and guardrails

**Goal:** make truthfulness mechanical, not prompt-only.

Architecture: unsupported-claim detection, confidence labels, user confirmation, stricter JSON.

### 4.1 Guardrail service

Implement `lib/guardrails.ts` on every tailored bullet / summary / skill list:

| Check | Action |
|---|---|
| Employer name from another resume entry injected into a bullet | Revert bullet; add to `rejectedRewrites` |
| New number / `%` / `$` not in the same original bullet | Revert bullet; add to `rejectedRewrites` |
| Tool/skill absent from original skills, bullets, or projects | Strip from tailored skills; add to `rejectedRewrites` |
| Seniority inflation (`led`, `managed`, `architected`, `expert`) vs weaker original | `confidence: "low"` + `riskFlag` |

Uncertain content: `confidence: "low"` and UI copy “suggestion — confirm before using.”

### 4.2 Stricter schemas

- Tighten enums (`confidence`, `importance`, `status`, suggested actions).
- Reject extra LLM keys or strip them.
- Clamp all scores in scoring helper.
- `canSafelyAdd: true` only when resume evidence is non-empty and shares a meaningful requirement term.
- Zod objects strip unknown model keys; score schemas reject non-finite and out-of-range values.

### 4.3 User confirmation

- `userConfirmed` on `TailoringRun`.
- Checkbox: user reviewed rewrites and will not use unverified claims. Unchecking immediately disables export.
- `POST /api/export` returns `GUARDRAIL` / `VALIDATION` if `userConfirmed !== true`.
- Low-confidence and risk-flagged bullets visually emphasized with distinct badges.

### 4.4 Prompt + UI alignment

- Evidence visible on every `BulletChangeCard`.
- Gaps distinguish missing vs safe-to-add.
- Disclaimer on tailor page and both PDFs.

### Exit criteria

- Injected employer from another resume entry or unsupported metric/skill is reverted or stripped, not exported as fact.
- Export blocked until confirmation.
- Repair-retry still in place; unvalidated JSON never reaches PDF.

---

## Phase 5 — Polish

**Goal:** demo/portfolio quality on the same pipeline.

Architecture: samples, downloads, loading/errors, PDF/DOCX input, UI refinement.

### 5.1 Document upload

- `lib/parsers/pdf.ts` via `pdf-parse`
- `lib/parsers/docx.ts` via `mammoth`
- `POST /api/parse` accepts `multipart/form-data` for in-memory document extraction and JSON for the LLM parse/analyze flow.
- Process in memory; delete temp files
- Warn that multi-column PDFs may scramble; show extracted text in an editable box before Analyze

Paste remains the reliable path.

### 5.2 Sample pack

- One realistic resume
- One **real** job listing (text, not a live scrape)
- “Load sample” fills both inputs

Demo must use production routes, not Phase 1 mocks.

### 5.3 UX finish

- Loading indicators per stage
- Empty states, parse warnings, LLM errors
- Disabled buttons until required fields exist
- Landing copy: truthful tailoring, no ATS guarantee
- Side-by-side highlighting quality
- Download buttons obvious after review

### 5.4 Session and privacy

- Optional `sessionStorage` of the run for refresh
- No persistence of uploads beyond the request
- Rate-limit tailor/parse in production config if deployed
- Confirm API keys never shipped to the client

### 5.5 Definition-of-done rehearsal

Walk architecture §19:

1. Load sample or real resume  
2. Paste real JD  
3. Parse → analyze → original score + JD analysis  
4. Tailor → diffs, tailored score, gaps  
5. Confirm review  
6. Export comparison PDF  

Manually check the PDF for fabrication.

### Exit criteria

- Full demo on a real listing with comparison PDF.
- PDF/DOCX upload extracts selectable text in memory and presents it for editing before Analyze.
- App is presentable as a portfolio project.
- MVP non-goals still absent.

---

## Phase map (what exists when)

| Capability | P0 | P1 | P2 | P3 | P4 | P5 |
|---|---|---|---|---|---|---|
| Next.js app + folders | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Zod domain model | | ✓ | ✓ | ✓ | ✓ | ✓ |
| Paste UI + side-by-side | | mock | live | live | live | live |
| `lib/scoring.ts` overall | | fixture inputs | live | live | live | live |
| Six LLM prompts | | | ✓ | ✓ | ✓ | ✓ |
| `/api/parse` text | mock | mock | live | live | live | live |
| `/api/analyze` | mock | mock | live | live | live | live |
| `/api/tailor` | mock | mock | live | live | live | live |
| Comparison + resume PDF | | | | ✓ | ✓ | ✓ |
| Mechanical guardrails | stub | stub | stub | stub | ✓ | ✓ |
| Export requires confirm | | | | warn | ✓ | ✓ |
| PDF/DOCX upload | | | | | | ✓ |
| Sample resume + JD | fixture | fixture | input samples | | | demo pack |

---

## Suggested sequencing inside each phase

Do not parallelize across phases. Inside a phase, prefer:

1. Schemas / lib  
2. API  
3. UI wiring  
4. Manual test with the sample JD  
5. Only then extra styling  

Phase 2 is the longest; split internally as:

- 2a client + parse prompts  
- 2b analyze (score + gaps)  
- 2c tailor (rewrite + rescore + remaining gaps)  

Ship 2a+2b before rewrite if needed; the product questions 1 and 4 are already answerable.

---

## Acceptance checklist (all phases done)

A user can:

1. Paste (or upload) a resume  
2. Paste a real job description  
3. Analyze and see original match score  
4. See extracted JD requirements  
5. See missing or weak requirements  
6. Generate a tailored resume  
7. Review original vs tailored bullets with reasons  
8. See tailored match score  
9. Confirm review  
10. Export a side-by-side PDF that includes scores, JD summary, diffs, gaps, and disclaimer  

Internally: a valid `TailoringRun` passed parse → analyze → tailor → guardrails → export with **no unvalidated LLM output** in the PDF.

---

## Explicitly deferred

Keep off the board until MVP is done:

- Job posting URL extraction  
- Cover letters  
- Auth, Postgres/Supabase, resume library  
- Auto-apply / job boards  
- Perfect original-layout PDF clone  
- FastAPI parsing/PDF sidecar  

Those become adapters around the same `ResumeProfile`, `JobDescriptionProfile`, and `TailoringRun` types.
