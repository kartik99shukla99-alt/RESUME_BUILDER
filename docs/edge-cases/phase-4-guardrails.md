# Phase 4 — Guardrails and validation edge cases

**Scope:** `lib/guardrails.ts`, stricter Zod, `userConfirmed`, export hard-block. Prompts already exist; this phase must catch what the model still invents.

Use this as a checklist for unit tests on `guardrails.ts`.

---

## Fabricated identity and credentials

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-01 | Tailored bullet names employer not in original `experience` | Revert bullet (or strip name); `rejectedRewrites` entry | Keep it with a warning only |
| P4-02 | Summary mentions a new company | Same as P4-01 | |
| P4-03 | New school / degree | Strip; education stays original | “BS equivalent” invention |
| P4-04 | New certification | Strip from tailored content | Add to certs because JD asked |
| P4-05 | Alias of same employer (“Meta” vs “Facebook”) | Prefer allow if original has either token; do not reject obvious aliases if you add a small alias list — if unsure, riskFlag not reject | Treat every legal-entity variant as fraud without care |
| P4-06 | Company in a **gap suggestion** only | Must not appear as a worked-at fact | |

---

## Metrics and numbers

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-07 | Original “improved latency”; tailored “improved latency 40%” | Revert metric or whole bullet | Keep 40% |
| P4-08 | Original “20%”; tailored “25%” | Revert to 20% or original sentence | |
| P4-09 | Original “$1M”; tailored “$1,000,000” | Allow (same number) | Reject formatting |
| P4-10 | Original “20 percent”; tailored “20%” | Allow | |
| P4-11 | New `$`, `%`, or standalone year-as-metric | Reject if not in that bullet or same job entry | Allow because “same company” has a different bullet’s number |
| P4-12 | Phone numbers / dates copied from contact | Do not treat as performance metrics | |
| P4-13 | “2 engineers” when original said “small team” | Risk flag or revert (new count) | |

---

## Skills and tools

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-14 | JD requires Kubernetes; resume never mentions it; tailored skills include it | Remove from `tailoredSkills`; gap stays | Add “if they might know it” |
| P4-15 | Resume bullets mention `k8s`; skills list did not | Allow; evidence is bullets/projects | Require skills array only |
| P4-16 | Close cousin (`Postgres` vs `PostgreSQL`) | Allow with optional normalize list | Reject hyphen/case only |
| P4-17 | `Java` vs `JavaScript` | Do **not** treat as the same | |
| P4-18 | Skill stuffing: 12 JD tools appended | Strip unknown; never silent union | |
| P4-19 | `canSafelyAdd: true` on Kubernetes with empty `resumeEvidence` | Force `false` | |

---

## Seniority and tone

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-20 | Original “assisted”; tailored “led” / “managed” / “architected” | `confidence: "low"` + `riskFlag`; do not silently keep as high | |
| P4-21 | Original already “led a team of 4” | “led” allowed | Flag every “led” |
| P4-22 | “expert in React” when resume says “used React” | riskFlag / low confidence | |
| P4-23 | Title changed “Intern” → “Software Engineer” | Revert title | |
| P4-24 | Career-level preserved but verbs stronger (`built` → `shipped`) | Usually allow | Flag all verb changes |

---

## Confidence, rejection, and UI

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-25 | Guardrail reverts a bullet | `tailored === original` after revert; reason/risk explains; listed in `rejectedRewrites` | Hide that a change was attempted |
| P4-26 | All bullets reverted | Tailored score may match original; still exportable after confirm | Error “nothing to export” |
| P4-27 | Low confidence | Badge “suggestion — confirm before using” | Same styling as high |
| P4-28 | Empty `riskFlag` | No badge | `"null"` text |
| P4-29 | Extra model keys (`thoughts`, `ssn`) | Strip at Zod | Persist into sessionStorage |

---

## User confirmation and export

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-30 | `userConfirmed === false` | `POST /api/export` → `VALIDATION` or `GUARDRAIL`; no PDF bytes | Phase 3 warn-only behavior |
| P4-31 | Client sends `userConfirmed: true` without UI checkbox | Server cannot fully know; still require the field. UI must not set it without checkbox | Auto-set true on tailor success |
| P4-32 | User unchecks after confirming | Export disabled again | Stale true in React state |
| P4-33 | Confirm then edit a bullet (if editing exists) | Reset `userConfirmed` | Export old confirmation |
| P4-34 | Disclaimer on tailor page **and** both PDFs | Required | PDF-only disclaimer |

---

## Schema strictness

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P4-35 | `importance: "critical"` | Reject; only high/medium/low | Map silently |
| P4-36 | Suggested action paraphrase | Reject or map to nearest enum | Store paraphrase |
| P4-37 | Score `NaN` / `Infinity` | Clamp / fail validation | JSON `null` overall |
| P4-38 | Repair retry still on | Unvalidated JSON never reaches PDF even after guardrails | Guardrail on raw string |

---

## Must handle before Phase 5

- [ ] Tests (or fixtures) for fake employer, new metric, new skill, intern→senior title
- [ ] `rejectedRewrites` populated on revert
- [ ] Export blocked without confirmation
- [ ] `canSafelyAdd` cannot be true without resume evidence
- [ ] Low-confidence visually distinct
- [ ] Disclaimer on UI + PDFs
