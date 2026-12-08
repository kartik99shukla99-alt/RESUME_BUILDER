# Phase 3 — PDF export edge cases

**Scope:** `lib/pdf.tsx` and `POST /api/export`. Input is a validated `TailoringRun`. **No LLM** in this layer. Phase 3 warns if unreviewed; hard-block is Phase 4.

---

## Export API

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P3-01 | `format` missing or `"docx"` | `VALIDATION` | Try to print HTML |
| P3-02 | `status` is `"parsed"` or `"analyzed"` | `VALIDATION` — both scores + tailored resume required | PDF of original only pretending to be comparison |
| P3-03 | Missing `tailoredMatch` | `VALIDATION` | Blank score boxes |
| P3-04 | Client mutates scores in the payload | Re-validate with Zod; optionally recompute overall; never trust a 100 stuffed by the client | |
| P3-05 | GET `/api/export` | 405 | Cacheable GET of someone else’s run |
| P3-06 | Huge run JSON | Size limit; `EXPORT` error | Node OOM |
| P3-07 | Generate PDF throws | `{ code: "EXPORT", stage: "export" }` | Uncaught 500 HTML |
| P3-08 | Parallel download of both formats | Both succeed independently | Shared mutable renderer state |

---

## Text safety

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P3-09 | Bullet contains `<script>` or HTML | Render as **plain text** | `dangerouslySetInnerHTML` into PDF/HTML print |
| P3-10 | Unmatched `{` in `@react-pdf` text | Escape; no template injection | |
| P3-11 | Extremely long unbroken string | Wrap / break; page does not overflow infinitely | One 10k-char line off-page with no wrap |
| P3-12 | Emoji / CJK / RTL | Render or replace with safe fallback; process must not crash | |
| P3-13 | Null optional contact fields | Skip the line | Literal `"undefined"` in header |

---

## Tailored resume PDF

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P3-14 | Empty projects / certs | Omit section heading | “Certifications” with blank body |
| P3-15 | Many jobs / many bullets | Multi-page; no clipped last bullet | Force one page by dropping jobs |
| P3-16 | Multi-column original resume | Ignore original layout; single column ATS template | Try to clone columns |
| P3-17 | Skills list of 40 | Wrap chips/lines; do not hide overflow | |
| P3-18 | Content vs on-screen tailored resume | Same companies, bullets, summary | Second LLM “prettify for PDF” |

---

## Comparison PDF (proof artifact)

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P3-19 | Empty `job.company` | Header uses title only, not “undefined @” | |
| P3-20 | Unchanged bullet | Both columns equal; **no** change highlight | Highlight entire resume |
| P3-21 | Changed bullet | Highlight (background or marker) on tailored side or both | Highlight only if strings differ after trim |
| P3-22 | Original score 42, tailored 61 | Both numbers + short explanations | Show one score |
| P3-23 | Long JD keyword list | Summarize / wrap; still include required skills | Drop JD section to save space |
| P3-24 | Many gaps | Gap **summary** (name, importance); full essay can stay in UI | 20-page appendix required |
| P3-25 | Disclaimer missing | Fail review of this phase — disclaimer is mandatory | Fine print too light to read |
| P3-26 | Rewrite reasons | Optional appendix; if omitted, UI still has reasons — PDF must still have diffs | Reasons that contradict the bullets |
| P3-27 | `rejectedRewrites` | Do not present rejected text as the tailored resume | |
| P3-28 | Low-confidence bullets | Still export (Phase 3); visual marker preferred | Silently omit them |

---

## UI download

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P3-29 | User not confirmed | **Warn** (banner/modal); still allow download in Phase 3 | Silent export with no reminder |
| P3-30 | In-flight export | Button loading; no double file | Two overlapping blobs |
| P3-31 | Browser blocks popup | Use `<a download>` blob URL; revoke URL after click | Leak blob URLs every export |
| P3-32 | Filename | Include job title slug + type, e.g. `acme-comparison.pdf` | Always `download.pdf` |
| P3-33 | Export before tailor | Button disabled | 400 in a toast with no context |

---

## Must handle before Phase 4

- [ ] Export validates run status and both scores
- [ ] No LLM in PDF path
- [ ] Plain-text sanitization
- [ ] Comparison PDF has header, both scores, JD summary, two columns, highlights, gaps, disclaimer
- [ ] PDF matches on-screen `TailoringRun`
- [ ] Unreviewed export warns (not necessarily blocked yet)
