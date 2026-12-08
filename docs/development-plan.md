# Development Plan — Resume Shapeshifter

This plan covers the next work after the local MVP: prepare the existing Next.js application for a controlled Vercel deployment, verify the production workflows, and only then decide whether to make the site public.

## Current status

- Phases 0–5 of the implementation plan are present in the codebase.
- The project is in the GitHub repository `kartik99shukla99-alt/RESUME_BUILDER` on `main`.
- Local production builds have passed; Groq requests can still be rate-limited.
- PDF/DOCX extraction and PDF export run in Node.js. `pdf-parse` is externalized so its PDF.js worker can be resolved from the installed package.
- Vercel deployment has not been completed.
- API routes do not yet have durable per-user authentication or rate limiting. Treat the first deployment as private until access and quota protection are decided.

## Goals

1. Deploy the current application to a Vercel preview environment.
2. Keep Groq credentials server-side and protect the model quota from anonymous use.
3. Verify the full path from resume input through both PDF downloads on the deployed build.
4. Promote to a production URL only after the privacy, access, and rate-limit decisions are complete.

## Out of scope

- Rebuilding the app as a static site; the API routes and PDF generation need a server runtime.
- Adding a database or storing uploaded resumes.
- Public launch before access and quota controls are in place.
- Recreating the uploaded resume's original page layout.

## Milestone 1 — Release hygiene

**Tasks**

- Confirm `.env` and local build output are ignored by Git; keep `.env.example` limited to placeholders.
- Confirm the deployed branch contains the latest local changes.
- Review README setup and deployment instructions.
- Rotate any credential that was ever committed or shared; add the replacement only to the hosting provider's secret settings.
- Keep `NODE_OPTIONS=--use-system-ca` as a local-machine workaround only unless the deployment environment independently requires it.

**Exit criteria**

- No real API key or resume file exists in the repository history being deployed.
- The production branch and local working tree are understood and in sync.

## Milestone 2 — Protect the preview

Choose one access model before connecting a public URL:

- **Private demo:** protect the preview with platform access controls or a small application-level sign-in/password gate.
- **Public demo:** add authentication or equivalent abuse controls and a durable rate limiter before exposing the API.

Apply limits to `/api/parse`, `/api/analyze`, `/api/tailor`, and `/api/export`. Keep request-size validation, upload type checks, and server-only secrets. Never log resume text, job descriptions, API keys, or provider response bodies.

**Exit criteria**

- Unauthorized or over-limit requests cannot repeatedly consume Groq quota.
- Rate-limit responses are understandable and tell the user when to retry.
- Resume content is not written to persistent storage or application logs.

## Milestone 3 — Verify Vercel compatibility

**Tasks**

- Import the GitHub repository as a Next.js project with the repository root as the project root.
- Use the standard Next.js build command (`npm run build`) and default Next.js output settings.
- Keep the document parsing, Groq API, and export handlers on the Node.js runtime.
- Verify `serverExternalPackages: ["pdf-parse"]` is retained so the PDF.js worker resolves in the deployed function.
- Keep resume uploads at 4 MiB so multipart overhead stays below Vercel's standard 4.5 MB function request-body limit. Vercel's larger-body beta can be considered later; it requires project-level enablement and higher function memory.
- Allow up to 300 seconds for the multi-stage Groq routes. This matches the current Hobby maximum with Fluid Compute; verify the project's plan and function settings before deployment.
- Do not add a Docker image unless the chosen deployment setup specifically needs one.

**Exit criteria**

- Vercel builds the project from a clean install without local `.env` files.
- The deployed functions can load the PDF parser and generate PDF bytes.
- Function limits are compatible with supported file sizes and expected Groq response times.

## Milestone 4 — Configure a preview deployment

**Tasks**

- Add `GROQ_API_KEY` as a protected Vercel environment variable for the preview environment.
- Add `GROQ_MODEL` as a non-secret environment variable; use the model already selected in `.env.example` unless a change is intentionally made.
- Do not prefix the API key with `NEXT_PUBLIC_` and do not commit its value.
- Deploy a preview from the current `main` branch or a dedicated preview branch.
- Keep preview access restricted while validating behavior.

**Exit criteria**

- The preview loads without configuration errors.
- The client bundle does not contain the Groq API key.
- `/tailor` and the API routes are available on the preview URL.

## Milestone 5 — Production smoke check

Use a small, non-sensitive test resume and job description first to conserve Groq quota. Verify:

1. Paste text and upload a selectable-text PDF and DOCX.
2. Extracted text appears in the editable resume field before analysis.
3. Analyze returns the original score and gap list.
4. Tailor returns the suggested summary and bullet changes.
5. Low-confidence and rejected rewrites are visible.
6. Export is blocked until the review checkbox is selected.
7. Both resume and comparison PDFs download and open correctly.
8. A malformed, password-protected, scanned, or oversized document produces a clear user-facing error.
9. A Groq 429 is handled with its retry interval and does not expose secrets or raw provider data.

**Exit criteria**

- All checks pass on the Vercel preview, not only on localhost.
- At least one full preview flow completes through both PDF formats.
- The generated resume PDF is reviewed for layout, missing sections, and unsupported claims.

## Milestone 6 — Production promotion

**Tasks**

- Decide whether the app remains private or is opened to public traffic.
- If public, verify authentication and durable rate limiting before promotion.
- Configure production environment variables separately from preview variables.
- Promote the verified deployment and add a custom domain only if needed.
- Review deployment logs and usage after the first real session; confirm logs do not include resume content.

**Exit criteria**

- The production deployment is the exact build verified in preview.
- Access controls, quota protection, and production secrets are configured.
- A documented rollback path to the last working deployment is available.

## Rollback and incident handling

- If build or runtime errors appear, return traffic to the last successful Vercel deployment while investigating.
- If Groq quota is unexpectedly consumed, restrict access first, then inspect sanitized request counts and rate-limit behavior.
- If a credential is exposed, revoke it at Groq, update the Vercel environment variable, and redeploy.
- If resume data appears in logs or storage, disable the affected path and remove the data before reopening access.

## Completion definition

Deployment is complete when the private preview passes the production smoke check, the access model is chosen, any public-facing abuse controls are active, and the production URL serves the same verified build.
