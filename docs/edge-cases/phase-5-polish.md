# Phase 5 — Polish edge cases

**Scope:** PDF/DOCX upload, sample pack, loading/errors, session, privacy, full demo. Pipeline behavior is already defined in Phases 2–4; do not weaken guardrails for demo wow.

---

## File upload / parse

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P5-01 | No file and no paste | Disable Analyze | Call parse |
| P5-02 | `.txt` uploaded | Accept as text **or** reject with “paste or PDF/DOCX” | Crash |
| P5-03 | `.pdf` | `pdf-parse` in memory → show **editable** extracted text | Skip the edit step |
| P5-04 | `.docx` | `mammoth` → same editable text | |
| P5-05 | `.doc` (legacy) | Clear reject | Hang in mammoth |
| P5-06 | Image-only / scanned PDF | Empty or garbage text + warn “cannot read this PDF; paste instead” | Send empty string to LLM as if valid |
| P5-07 | Multi-column PDF | Warn reading order may be wrong; user can edit text | Promise perfect parse |
| P5-08 | Password-protected PDF | `PARSE` error | Hang |
| P5-09 | Corrupt / 0-byte file | `PARSE` | Uncaught |
| P5-10 | File > size cap (e.g. 5–10 MB) | Reject before parse | Buffer entire 200 MB |
| P5-11 | Double extension `resume.pdf.exe` | Reject by MIME + extension | Trust filename only |
| P5-12 | Upload + paste both filled | Document precedence (prefer paste **or** file) in UI; do not concatenate blindly | Duplicate resume |
| P5-13 | Temp file on disk | Delete in `finally` even on parse throw | Leave PII in `/tmp` |
| P5-14 | Two rapid uploads | Last file wins; abort or ignore first parse | Mix pages from both |

---

## Sample pack and demo

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P5-15 | Load sample | Fills resume + JD **text**; user still clicks Analyze | Auto-call APIs without a click if that surprises, unless labeled “Run demo” |
| P5-16 | Sample path | **Live** `/api/parse` → analyze → tailor → export | Re-enable Phase 1 mocks |
| P5-17 | Sample JD is a live URL fetch | Forbidden; static pasted listing | |
| P5-18 | Sample tailored output fabricates | Invalid sample; fix content | |
| P5-19 | Demo comparison PDF | Contains both scores, diffs, gaps, disclaimer | Empty PDF “to save time” |

---

## UX states

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P5-20 | Parse in flight | Disable Analyze/Tailor/Export; per-stage spinner | One global spinner with no stage name |
| P5-21 | Analyze fail | Input + parsed data remain; error on analyze section | Full-page error boundary wiping paste |
| P5-22 | Network offline | Fetch error mapped to friendly message | Infinite loading |
| P5-23 | Empty gaps / no bullet changes | Honest empty states | Fake activity |
| P5-24 | Buttons with missing required fields | Disabled + hint | 400 after click only |
| P5-25 | Landing claims | No “guaranteed ATS” / “auto-apply” | |
| P5-26 | Mobile narrow viewport | Columns stack; no clipped primary CTA | Desktop-only demo that is unusable |
| P5-27 | Highlight diffs | Unchanged bullets not highlighted (same as PDF) | |
| P5-28 | After review, downloads | Both PDF buttons obvious | Hidden in a menu only |

---

## Session and privacy

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P5-29 | Refresh | Restore from `sessionStorage` **or** clearly start over | White screen on bad JSON — try/catch |
| P5-30 | `sessionStorage` PII | Acceptable for MVP demo; do not also `localStorage` forever | IndexedDB resume library (deferred) |
| P5-31 | Logs | No full resume/JD bodies | Debug `console.log(run)` in production |
| P5-32 | API key in client bundle | Must not appear in Network of `/_next/static` | `NEXT_PUBLIC_GROQ_API_KEY` |
| P5-33 | Rate limit on parse/tailor | 429 with `LLM` or dedicated message | Unlimited demo abuse if deployed |
| P5-34 | Uploaded file after response | Not persisted | Saving to `/public/uploads` |

---

## Regression against earlier phases

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P5-35 | Polish CSS rewrite | Guardrail badges, disclaimer, confirm checkbox still present | Remove confirm to “simplify demo” |
| P5-36 | New upload path | Still keeps `resumeRawText`; user can edit before analyze | File bytes go to tailor without parse |
| P5-37 | Export after upload-based run | PDFs still from structured run, not from original PDF bytes | Stamp the uploaded PDF as “tailored” |
| P5-38 | Non-goals creep | No cover letter button, no URL scrape, no auth | |

---

## Definition-of-done rehearsal (manual)

Walk this once on a **real** listing before calling Phase 5 done:

1. Load sample or paste real resume (also try one simple PDF).
2. Paste real JD text.
3. Analyze: original score, JD extraction, gaps.
4. Tailor: diffs, reasons, confidence, tailored score, remaining gaps.
5. Confirm review.
6. Export both PDFs.
7. Read the comparison PDF: no new employer, no new metric, disclaimer present.

| ID | Fail if |
|---|---|
| P5-39 | Comparison PDF missing any required section (architecture §18) |
| P5-40 | Any fabricated employer/metric/skill in the exported tailored column |
| P5-41 | Score presented as ATS rank |
| P5-42 | User can export without confirmation |

---

## Must handle to close MVP

- [ ] PDF/DOCX happy path + scanned/empty/huge/reject cases
- [ ] Editable extracted text + multi-column warning
- [ ] Temp files deleted
- [ ] Sample pack uses live APIs
- [ ] Stage loading/errors; no PII logs; no public API key
- [ ] Full demo checklist P5-39–P5-42 passes
