# Edge cases by implementation phase

Use these files **while coding the matching phase**. Each case lists the trigger, expected handling, and a common wrong fix.

| Phase | File | When to open |
|---|---|---|
| 0 Scaffolding | [phase-0-scaffolding.md](./phase-0-scaffolding.md) | App setup, env, stubs |
| 1 Static prototype | [phase-1-static-prototype.md](./phase-1-static-prototype.md) | Schemas, fixtures, mock API, UI |
| 2 LLM integration | [phase-2-llm-integration.md](./phase-2-llm-integration.md) | Prompts, parse/analyze/tailor |
| 3 PDF export | [phase-3-pdf-export.md](./phase-3-pdf-export.md) | Resume + comparison PDFs |
| 4 Guardrails | [phase-4-guardrails.md](./phase-4-guardrails.md) | Claims, confirm, strict Zod |
| 5 Polish | [phase-5-polish.md](./phase-5-polish.md) | Upload, samples, UX, privacy |

Source of truth: [implementation-plan.md](../implementation-plan.md) and [architecture.md](../architecture.md).

**How to use**

1. Open the phase file before writing the module.
2. Treat **Must handle** as tests or manual checks before calling the phase done.
3. Do not “fix” a later-phase case early if it expands MVP (e.g. URL scrape, auth).
