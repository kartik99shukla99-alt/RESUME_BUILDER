# Phase 2 — LLM integration edge cases

**Scope:** Real parse / analyze / tailor. Text paste only. Guardrails still a stub; prompts must not invent facts. PDF still out of scope.

Use the official `groq-sdk`; configure the server-only `GROQ_API_KEY` and `GROQ_MODEL`. Refer while writing `lib/llm.ts`, `prompts/*`, and the three API routes. Prefer `json_schema` for supported Groq models; otherwise use JSON Object Mode with Zod validation and one repair retry.

---

## Groq client (`lib/llm.ts`)

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-01 | Missing `GROQ_API_KEY` | `{ code: "LLM", stage, message }` user-safe; no stack dump | Throw 500 HTML |
| P2-02 | Provider 401 / 429 / 503 | Map to user-safe `LLM`; allow one request retry only when 429 supplies `Retry-After` up to 30 seconds | Busy-loop retries or printing provider response bodies |
| P2-03 | Timeout / abort | One failure; UI “try again” | Overlapping duplicate calls for same click |
| P2-04 | Non-JSON content (`Sure, here is...`) | Parse fail → **one** repair call → still fail then `LLM` | Regex-scrape prose into the UI |
| P2-05 | JSON in markdown fences | Strip fences once, then Zod | Treat as success without validate |
| P2-06 | Valid JSON, wrong shape | Repair once with Zod error text | Pass through and crash React |
| P2-07 | Repair succeeds | Use repaired object; do not repair a third time | Infinite repair |
| P2-08 | JSON with `null` required arrays | Fail or coerce only if schema `.default([])` is explicit | `skills: null` into `.map` |
| P2-09 | Very large response | Cap tokens; fail `LLM` if truncated mid-JSON | Hang the route |
| P2-10 | Logging | Log stage + error code only | `console.log(resumeText)` |

---

## Resume parse

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-11 | Empty / whitespace resume | `VALIDATION` or `PARSE`; stay on input | Call LLM with empty string |
| P2-12 | Resume is a JD pasted in the resume box | Parser still returns a profile or `PARSE`; UI shows result for user to fix | Silently swap with JD parser |
| P2-13 | Non-standard headings (“Work history”, “Selected projects”) | Map into `experience` / `projects` | Drop the section |
| P2-14 | No summary section | `summary: ""` allowed | Invent a summary |
| P2-15 | Combined “Skills & tools” line | Split into `skills[]` items | One giant string skill |
| P2-16 | Dates “2019 – Present”, “n.d.” | Keep as strings; do not invent years | Normalize to invalid `Date` |
| P2-17 | Multiple roles at one company | Separate `experience` entries or bullets under one company — pick one rule and keep companies truthful | Merge two employers |
| P2-18 | Education only (student resume) | Valid profile; empty experience | Fabricate an internship |
| P2-19 | Contact in header/footer only | Best-effort extract; missing fields optional | Hallucinate phone |
| P2-20 | After parse, user edits raw text | Keep `resumeRawText` as the edited source; re-parse on Analyze | Score against stale profile |

---

## JD parse

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-21 | Empty JD | `VALIDATION`; no LLM | Score against empty requirements |
| P2-22 | Vague JD (“rockstar ninja, 5 years”) | Extract what exists; gaps later may be low importance | Invent a concrete stack |
| P2-23 | Required vs preferred mixed (“nice to have”) | Keep arrays distinct | Dump everything into `requiredSkills` |
| P2-24 | No company name | `company: ""`; PDF/header later handles empty | Fake “Confidential Corp” |
| P2-25 | Multiple titles / “or equivalent” | One `jobTitle` plus qualifications; do not invent seniority | Force `"senior"` |
| P2-26 | JD is a URL with no body | Do not fetch. `VALIDATION` / tell user to paste text | Scrape LinkedIn/Indeed |
| P2-27 | JD includes salary, EEO, benefits | Ignore for skills; do not put salary into keywords as a “skill” | |
| P2-28 | `rawText` omitted by model | Server sets `rawText` from the user paste | Lose evidence quotes |

---

## Match scoring

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-29 | Model `overallScore` 95, components average 40 | Display **recomputed** integer from `lib/scoring.ts` | Show 95 |
| P2-30 | Model component 200 | Clamp 0–100 then weight | |
| P2-31 | Synonym skill (`JS` vs `JavaScript`) | Model may credit coverage; explanation must say why | Credit unrelated skills (`Java` ≠ `JavaScript` without evidence) |
| P2-32 | Resume has the skill only in a course name | Weak coverage; likely a gap “weakly represented” | Full required-skill credit without explanation |
| P2-33 | Perfect keyword overlap, wrong seniority | Seniority component pulls overall down | Hide seniority miss |
| P2-34 | Tailored score lower than original | Allowed and honest; UI must not clamp “improvement” | `Math.max(original, tailored)` |
| P2-35 | Explanation empty | Fail Zod or require min length | Number-only ScoreCard |
| P2-36 | Score shown as 87.3% ATS | Integer alignment score; copy is not ATS rank | |

---

## Gap analysis

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-37 | Missing required skill | Gap, `canSafelyAdd: false`, action “Add if you have…” or “Leave out if not true” | Auto-insert into skills |
| P2-38 | Weak mention | Importance medium/low; `resumeEvidence` quotes the weak line | Treat as missing |
| P2-39 | Unsupported JD requirement (security clearance, visa, years) | Gap `canSafelyAdd: false`; never rewrite as if true | |
| P2-40 | Duplicate gaps (same skill twice) | Dedupe by normalized name | 15 identical React gaps |
| P2-41 | `canSafelyAdd: true` without evidence | Server forces `false` | Trust the model flag |
| P2-42 | Action not in the five enums | Repair or map; else drop gap | Free-text “just apply anyway” |
| P2-43 | After tailor, remaining gaps | Re-run gap engine on **tailored** resume | Keep original gaps unchanged (stale “you still lack X” when X was truthfully added via reorder of existing skills) |
| P2-44 | Empty gaps array | Valid; UI empty-state “no material gaps” | Fake three gaps for demo |

---

## Bullet rewrite / assembly

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-45 | Bullet with no JD overlap | Unchanged or minor verbs; still return original+tailored pair | Delete the job |
| P2-46 | Metrics in original (`20%`, `$1M`) | Preserve the same numbers | Round up or add new metrics |
| P2-47 | No metrics in original | No new numbers | “increased performance 30%” |
| P2-48 | New employer / school | Must not appear; if model adds it, stub guardrail should still keep original in Phase 2 if you detect it — at least do not display as accepted fact | |
| P2-49 | New technology not on resume | Do not add to `tailoredSkills`; keyword only if already evidenced | Skill stuffing |
| P2-50 | Keyword stuffing (same JD noun 8 times) | Prompt forbids; UI still shows the text for review | Reward with higher score by stuffing in assembly |
| P2-51 | Intern resume + “Staff Engineer” JD | Preserve intern/junior wording; seniority gap instead | Promote title |
| P2-52 | “Led” vs original “assisted” | Should stay closer to assisted; Phase 4 will flag; Phase 2 prompt must already forbid | |
| P2-53 | Summary rewrite | Only facts from resume | Add years of experience not stated |
| P2-54 | Skill reorder | Same set, JD-relevant first | Union with JD required list |
| P2-55 | Missing rewrite metadata | Zod fail / repair; every changed bullet needs reason, keywords, confidence, `riskFlag` (maybe `""`) | Drop metadata to “keep it simple” |
| P2-56 | Experience count changes | Same companies/titles/dates as original | Drop a job to “fit one page” |
| P2-57 | Assembly vs rewriter disagreement | Assembly must not re-introduce rejected skills; prefer deterministic merge of accepted bullets | Second creative LLM pass that rewrites again |

---

## API orchestration and UI

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P2-58 | Analyze while parse in flight | Disable; one pipeline at a time | Parallel parse+analyze on stale text |
| P2-59 | Parse OK, analyze LLM fail | Keep parsed profiles; show analyze error; do not wipe resume | Reset entire run |
| P2-60 | Tailor fail after analyze | Keep original score/gaps; no partial tailored bullets | Half-written diff |
| P2-61 | Client sends malformed profile to analyze | `VALIDATION` with `stage: "analyze"` | Call LLM anyway |
| P2-62 | User double-clicks Tailor | In-flight lock; one LLM rewrite | Double cost, race on state |
| P2-63 | Error `stage` values | UI highlights parse vs analyze vs tailor | Generic “something went wrong” only |
| P2-64 | Sample button | Fills **input text**, then live APIs | Return Phase 1 mock JSON if env key exists |
| P2-65 | Unknown, unavailable, or deprecated `GROQ_MODEL` | Return a user-safe `LLM` error; do not silently switch models | Retry with arbitrary model IDs |
| P2-66 | Model lacks structured output support or provider returns `json_validate_failed` | Use JSON Object Mode, then Zod validation and one repair retry | Assume structured output will always generate valid JSON |
| P2-67 | PDF/DOCX uploaded in Phase 2 | Ignore or ?paste text for now? | Half-built `pdf-parse` |

---

## Must handle before Phase 3

- [ ] Empty inputs never hit the model
- [ ] Invalid JSON: one repair then `LLM` error
- [ ] Overall score always from `lib/scoring.ts`
- [ ] `rawText` / `resumeRawText` preserved
- [ ] No new employers, metrics, or skills in happy-path samples
- [ ] Tailored score may be lower than original
- [ ] Gaps default `canSafelyAdd` false
- [ ] Stage-specific UI errors; no resume logging
