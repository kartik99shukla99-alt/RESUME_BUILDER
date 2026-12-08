import { apiError, methodNotAllowed } from "@/lib/http";
import { buildComparisonPdf, buildResumePdf } from "@/lib/pdf";
import { computeOverallScore } from "@/lib/scoring";
import { ExportRequestSchema, type TailoringRun } from "@/lib/schemas";

export const runtime = "nodejs";

const MAX_EXPORT_REQUEST_BYTES = 1_000_000;

export function GET() {
  return methodNotAllowed("export");
}

function recomputeScore<T extends NonNullable<TailoringRun["tailoredMatch"]>>(score: T): T {
  return {
    ...score,
    overallScore: computeOverallScore({
      requiredSkills: score.skillCoverageScore,
      preferredSkills: score.preferredSkillCoverageScore,
      responsibilities: score.responsibilityAlignmentScore,
      keywords: score.keywordScore,
      seniority: score.seniorityScore,
      criticalMissingRequirements: score.criticalMissingRequirements,
    }),
  };
}

function filenameSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "resume";
}

export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_EXPORT_REQUEST_BYTES) {
    return apiError("VALIDATION", "export", "The export request is too large.", 413);
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body, "utf8") > MAX_EXPORT_REQUEST_BYTES) {
      return apiError("VALIDATION", "export", "The export request is too large.", 413);
    }
    payload = JSON.parse(body);
  } catch {
    return apiError("VALIDATION", "export", "Send valid JSON with a tailored run and PDF format.");
  }

  const parsed = ExportRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return apiError("VALIDATION", "export", "The export payload is invalid. Check the run and choose a supported PDF format.");
  }

  const { run, format } = parsed.data;
  if (run.userConfirmed !== true) {
    return apiError("GUARDRAIL", "export", "Review the tailored content and confirm that you will not use unverified claims before exporting.", 400);
  }
  if (run.status !== "tailored" && run.status !== "exported") {
    return apiError("VALIDATION", "export", "Generate a tailored resume before exporting.");
  }
  if (!run.tailoredResume || !run.tailoredMatch) {
    return apiError("VALIDATION", "export", "The tailored resume and both alignment scores are required.");
  }

  const safeRun: TailoringRun = {
    ...run,
    originalMatch: recomputeScore(run.originalMatch),
    tailoredMatch: recomputeScore(run.tailoredMatch),
  };

  try {
    const pdf = format === "resume-pdf"
      ? await buildResumePdf(safeRun)
      : await buildComparisonPdf(safeRun);
    const base = filenameSlug(safeRun.job.company || safeRun.job.jobTitle);
    const filename = `${base}-${format === "resume-pdf" ? "tailored-resume" : "comparison"}.pdf`;

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[PDF export] generation failed", { name: error instanceof Error ? error.name : "UnknownError" });
    }
    return apiError("EXPORT", "export", "Could not generate the PDF. Please try again.", 500);
  }
}
