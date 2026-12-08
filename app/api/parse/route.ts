import { NextResponse } from "next/server";
import { apiError, methodNotAllowed } from "@/lib/http";
import { completeJson, LlmError } from "@/lib/llm";
import { normalizeJobDescription, normalizeResumeProfile } from "@/lib/normalizers";
import { JobDescriptionExtractionSchema, JobDescriptionProfileSchema, ParseResponseSchema, ResumeParseInputSchema, ResumeProfileSchema } from "@/lib/schemas";
import { extractPdfText } from "@/lib/parsers/pdf";
import { extractDocxText } from "@/lib/parsers/docx";

export const runtime = "nodejs";
export const maxDuration = 300;

// Vercel's standard function request-body limit is 4.5 MB. Leave room for
// multipart boundaries and headers by keeping the uploaded file below 4 MiB.
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export function GET() { return methodNotAllowed("parse"); }

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let form: FormData;
    try { form = await request.formData(); } catch { return apiError("VALIDATION", "parse", "Could not read the uploaded document."); }
    const file = form.get("resumeFile");
    if (!(file instanceof File)) return apiError("VALIDATION", "parse", "Choose a PDF or DOCX resume to upload.");
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return apiError("VALIDATION", "parse", "The resume file must be between 1 byte and 4 MB.", 413);
    const extension = file.name.toLowerCase().split(".").pop();
    if (extension !== "pdf" && extension !== "docx") return apiError("VALIDATION", "parse", "Upload a PDF or DOCX resume.");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const extractedText = extension === "pdf" ? await extractPdfText(bytes) : await extractDocxText(bytes);
      if (!extractedText.trim()) return apiError("PARSE", "document-extraction", "No selectable text was found. This may be a scanned PDF; paste the resume text instead.", 422);
      return NextResponse.json({ extractedText, filename: file.name, warning: extension === "pdf" ? "PDF reading order can be imperfect, especially for multi-column resumes. Review and correct the extracted text before Analyze." : "Review and correct the extracted text before Analyze." });
    } catch (error) {
      if (process.env.NODE_ENV === "development") console.error("[document extraction] failed", { format: extension, name: error instanceof Error ? error.name : "UnknownError", message: error instanceof Error ? error.message.slice(0, 180) : "Unknown error" });
      const message = error instanceof Error && (error.message.includes("valid PDF") || error.message.includes("valid DOCX"))
        ? error.message
        : extension === "docx"
          ? "Could not read this Word file. Upload a valid, unprotected .docx file (legacy .doc files are not supported), or paste the resume text."
          : "Could not read this PDF. It may be damaged or password-protected. Scanned PDFs need OCR; you can paste the extracted text instead.";
      return apiError("PARSE", "document-extraction", message, 422);
    }
  }
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("VALIDATION", "parse", "Send valid JSON with resumeText and jobText."); }
  const input = ResumeParseInputSchema.safeParse(body);
  if (!input.success) return apiError("VALIDATION", "parse", "Both resume text and job description are required (up to 100,000 characters each).");

  try {
    const resume = await completeJson({ stage: "parse-resume", prompt: "resume-parser", input: input.data.resumeText.trim(), schema: ResumeProfileSchema, temperature: 0.2, maxTokens: 1800 });
    const extractedJob = await completeJson({ stage: "parse-job", prompt: "jd-extraction", input: input.data.jobText.trim(), schema: JobDescriptionExtractionSchema, temperature: 0.2, maxTokens: 1000 });
    const cleanResume = normalizeResumeProfile(resume);
    const job = normalizeJobDescription(JobDescriptionProfileSchema.parse({ ...extractedJob, rawText: input.data.jobText }));
    const data = ParseResponseSchema.parse({ runId: crypto.randomUUID(), resume: cleanResume, job });
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof LlmError) return apiError("LLM", error.stage, error.message, error.httpStatus);
    return apiError("PARSE", "parse", "Could not parse the supplied resume and job description.", 502);
  }
}
