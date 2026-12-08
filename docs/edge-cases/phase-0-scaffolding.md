# Phase 0 — Scaffolding edge cases

**Scope:** Next.js app, folder layout, env, empty modules. No LLM, no real schemas yet.

---

## Environment and secrets

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P0-01 | `GROQ_API_KEY` missing | App still boots; Phase 0–1 must not require the key | Fail `next build` because the key is absent |
| P0-02 | Key put in `NEXT_PUBLIC_*` | Never. Only server env | Expose the key to the browser bundle |
| P0-03 | `.env` committed | `.gitignore` includes `.env`; only `.env.example` is committed | Commit a real key |
| P0-04 | Unset Groq key in `.env.example` | File lists `GROQ_API_KEY=` with a one-line comment that it is server-only | Invent other secrets (DB, Stripe) |

---

## Routing and layout

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P0-05 | Visit `/` | Landing shell renders | 404 |
| P0-06 | Visit `/tailor` | Empty workspace renders | Redirect loop or missing `app/tailor/page.tsx` |
| P0-07 | Visit `/api/parse` with GET | Method not allowed or JSON error, not an HTML crash | Uncaught exception |
| P0-08 | Placeholder API routes | Return stub JSON, never call a model | Import Groq client “just to test” |

---

## Module stubs

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P0-09 | Import `lib/llm.ts` | Module exists, exports a function that throws “not implemented” or no-ops | Hidden network call |
| P0-10 | Import `lib/pdf.ts` / `guardrails.ts` / `scoring.ts` | Same: present, unused | Incomplete default that looks like production scoring |
| P0-11 | Missing `prompts/*.ts` files | All six files exist so later imports do not 404 | One combined `prompts.ts` mega-file |
| P0-12 | `lib/schemas.ts` empty | Allowed in Phase 0; do not pretend types are final | Duplicate types in `types/` that will drift |

---

## Tooling

| ID | Trigger | Expected | Do not |
|---|---|---|---|
| P0-13 | `npm run dev` on Windows | Starts without path errors | Hardcoded Unix-only scripts |
| P0-14 | Strict TypeScript on empty stubs | Stubs type-check (`never`, explicit return types) | `any` everywhere “until later” |
| P0-15 | shadcn/ui not installed yet | Landing can be plain Tailwind; note in README | Block Phase 0 on full design system |

---

## Must handle before Phase 1

- [ ] Dev server serves `/` and `/tailor`
- [ ] API placeholders do not call LLM
- [ ] `.env.example` exists; `.env` is ignored
- [ ] Architecture §5 folders exist
