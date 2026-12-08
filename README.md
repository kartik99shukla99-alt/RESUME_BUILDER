# Resume Shapeshifter

Resume Shapeshifter compares a resume with a job description, estimates how closely they align, and suggests evidence-based edits. It can export an ATS-friendly resume PDF or a comparison PDF after the user reviews and confirms the suggestions.

The score is an **alignment estimate**, not an ATS ranking, hiring prediction, or guarantee of an interview.

## Features

- Paste resume and job-description text, or upload a PDF/DOCX resume and paste the job description.
- Uploaded resume files are limited to 4 MB to fit Vercel's standard function request-size limit.
- Review and edit extracted resume text before sending it for analysis.
- See job requirements, alignment scores, gaps, and original-versus-tailored bullet changes.
- See low-confidence and risk flags, and suggestions removed by mechanical guardrails.
- Confirm that you reviewed the suggestions before downloading either PDF.
- Try the included sample inputs through the same API workflow as other inputs.

## Requirements

- Node.js 20.16+ or 22.3+
- A Groq API key

## Run locally

Install dependencies:

```bash
npm install
```

Create `.env` from the example. In PowerShell:

```powershell
Copy-Item .env.example .env
```

In macOS, Linux, or Git Bash:

```bash
cp .env.example .env
```

Set your Groq key and model in `.env`:

```dotenv
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=qwen/qwen3.8-27b
```

Keep `.env` private and never commit a real API key. `.env.example` is safe to copy and contains a placeholder only.

Start the development server:

```bash
npm run dev
```

Open the local URL printed in the terminal, then select **Open workspace** or navigate to `/tailor`. If the default port is busy, Next.js will print the alternate port it uses.

Create and run a production build with:

```bash
npm run build
npm start
```

## Deploy to Vercel

Import this repository as a Next.js project and keep the default build settings (`npm run build`, Next.js output). Add `GROQ_API_KEY` as a server-side environment variable in the Vercel project settings, and set `GROQ_MODEL` to the model configured in `.env.example`. Add both variables to the Preview and Production environments as needed; never use a `NEXT_PUBLIC_` prefix for the key.

The API routes use the Node.js runtime. Resume uploads are capped at 4 MB because Vercel's standard function request body limit is 4.5 MB, including multipart overhead. Larger uploads require Vercel's separately enabled larger-body option and additional function memory.

## Use the workspace

1. Paste resume text, or choose **Upload PDF/DOCX**. The app extracts text in memory and places it in the resume editor.
2. Review and correct the resume text. Multi-column PDFs can have scrambled reading order; scanned PDFs without selectable text need OCR elsewhere or manually pasted text.
3. Paste the job description and select **Analyze match**.
4. Review the original score and identified gaps, then generate the tailored preview.
5. Review each suggested change and any low-confidence or risk flags. Check the confirmation box to enable PDF downloads.

The sample button loads example resume and job-description text. It still uses the live Groq API, so it requires a working key and can be affected by Groq rate limits.

## Groq rate limits

Groq may temporarily reject requests with HTTP 429 when an account or model rate limit is reached. Wait for the retry interval shown in the app before trying again. Repeated clicks during that interval will not bypass the provider limit.

## Privacy and limitations

- Resume and job-description text is sent to Groq for parsing, scoring, and tailoring.
- The app does not save resumes to a database. Uploaded documents are processed in memory; only extracted text is passed to the existing analysis flow.
- PDF/DOCX extraction handles selectable text. It does not perform OCR on scanned images.
- Automated checks can catch some unsupported numbers, skills, and employer names, but they cannot prove every statement is true. Verify all suggestions yourself before using them.

## Project structure

```text
app/             Next.js pages and API routes
components/      Tailoring workspace UI
docs/            Architecture, implementation plan, and edge cases
lib/              Schemas, Groq client, parsing, scoring, guardrails, and PDF rendering
```

## Documentation

- [Architecture](docs/architecture.md)
- [Implementation plan](docs/implementation-plan.md)
- [Deployment development plan](docs/development-plan.md)
- [Edge cases](docs/edge-cases/README.md)
