# Phase 1 — Static prototype edge cases

**Scope:** Zod contracts, fixtures, mock APIs, stepped UI. No LLM. Outgoing mocks must still be schema-valid.

---

## Schema / contract

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P1-01 | Extra LLM-like keys on a fixture object | Zod `strip` or reject; inferred types stay clean | `passthrough()` that lets junk into UI |
| P1-02 | `confidence` = `"High"` / `"ok"` | Enum only `"high" \| "medium" \| "low"`; fixture fails CI if wrong | Case-insensitive sloppy parse |
| P1-03 | `importance` missing on a gap | Schema fail; fixture invalid | Default silently to `"medium"` in UI only |
| P1-04 | Suggested action free text | Only the five allowed strings | Custom coaching copy in fixtures |
| P1-05 | `overallScore` = 87.6 | Scoring helper returns an **integer**; fixtures use integers | Display 87.632 |
| P1-06 | Component score `-10` or `140` | Clamp 0–100 before weighting | Negative overall |
| P1-07 | Empty `experience: []` | Valid `ResumeProfile`; UI empty-state for jobs | Require at least one job in schema |
| P1-08 | Missing `contact.email` | Optional; profile still valid | Force fake email in fixtures |
| P1-09 | `TailoringRun.status` typo | Enum `"parsed" \| "analyzed" \| "tailored" \| "exported"` | Stringly-typed status |
| P1-10 | Error object missing `stage` | Invalid; UI cannot map the step | `{ message: "fail" }` only |

---

## Scoring helper (`lib/scoring.ts`)

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P1-11 | All components 100, no critical misses | Overall 100 | Add unexplained bonus |
| P1-12 | All components 0 | Overall 0 (after integer) | NaN |
| P1-13 | Many `criticalMissingRequirements` | Penalty **capped**; score cannot go below 0 | Score -40 |
| P1-14 | LLM-style `overallScore` disagrees with components | **Ignore** model overall; recompute | Average the two |
| P1-15 | Preferred skills 100, required 0 | Overall stays low (required is 35%) | Treat preferred as required |
| P1-16 | Weights changed in UI copy | Formula lives in one function; comment the weights | Duplicate formula in ScoreCard |

---

## Fixtures

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P1-17 | Tailored bullet invents a company | Invalid fixture; rewrite must rephrase existing facts | “Impressive” fake metrics for demo wow |
| P1-18 | Tailored skills include JD-only tools | Invalid; reorder only | Stuff JD keywords into skills |
| P1-19 | Sample JD is a URL only | Fixture is **pasted listing text**, not a link | Teach the UI to fetch URLs |
| P1-20 | Unchanged bullet | `original === tailored`, empty `riskFlag`, reason can be “no change” | Drop the bullet from the diff list |
| P1-21 | `canSafelyAdd: true` with empty `resumeEvidence` | Invalid fixture | Mark everything safe to add |

---

## Mock APIs

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P1-22 | Empty POST body to `/api/parse` | Still returns **valid** fixture JSON (Phase 1 mock) | 500 |
| P1-23 | GET `/api/analyze` | 405 or JSON error | Return fixture on GET (caches badly) |
| P1-24 | Mock payload drifts from Zod | Route validates **outgoing** data; fail 500 in dev if fixture broken | Skip validation “because it’s mock” |
| P1-25 | `/api/export` | 501 or `{ ok: false, reason: "phase-3" }` | Generate a fake PDF blob |
| P1-26 | Two Analyze clicks | Idempotent fixture; UI does not duplicate gap cards | Append gaps twice |
| P1-27 | Tailor before Analyze | UI disables Tailor until `status === "analyzed"` | Call tailor mock anyway and desync state |

---

## UI / client state

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P1-28 | Analyze with blank resume and blank JD | Disable button or inline validation; do not leave the input step looking “done” | Spinner forever |
| P1-29 | Huge paste (100k+ chars) | Textarea accepts; no crash. Optional note that Phase 2 may truncate | Freeze the tab with naive renders |
| P1-30 | Unicode, RTL, accented names | Render as pasted | Strip non-ASCII in fixtures |
| P1-31 | Refresh mid-flow | If `sessionStorage` used: restore run; if not: back to input. Either is OK; do not half-restore | Corrupt JSON in storage crashes the page — wrap parse in try/catch |
| P1-32 | `sessionStorage` quota / private mode | Catch exception; continue with memory state | Uncaught `QuotaExceededError` |
| P1-33 | ScoreCard with only original score | Show original; tailored slot empty or “not generated” | Show `0` as if they scored 0 |
| P1-34 | Gaps unsorted | Sort high → medium → low | Random fixture order in UI |
| P1-35 | Long bullet both columns | Wrap; no overlapping columns | Truncate with no way to read |
| P1-36 | `riskFlag` empty string | No risk badge | Badge that says “undefined” |
| P1-37 | PDF button | Disabled + “coming in Phase 3” | Looks clickable |
| P1-38 | Landing copy | Alignment score, not ATS guarantee | “Beat the ATS” claims |
| P1-39 | Rapid step clicks | Buttons disabled while mock request in flight | Double-set state / flicker |
| P1-40 | Generate then edit resume text | Status should not stay `"tailored"` without re-analyze; at least warn | Silent stale diffs |

---

## Must handle before Phase 2

- [ ] Schemas reject bad enums
- [ ] Scoring clamps and integers; penalty capped
- [ ] Fixtures are truthful rewrites
- [ ] Mock routes Zod-validate responses
- [ ] Tailor disabled until analyzed; export disabled
- [ ] Storage parse failures do not white-screen
