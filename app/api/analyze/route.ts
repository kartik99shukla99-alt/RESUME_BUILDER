import { NextResponse } from "next/server";
import { apiError, methodNotAllowed } from "@/lib/http";
import { completeJson, LlmError } from "@/lib/llm";
import { computeOverallScore } from "@/lib/scoring";
import { AnalyzeInputSchema, AnalyzeResponseSchema, GapAnalysisOutputSchema, MatchComponentsSchema, MatchScoreSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 300;

export function GET() { return methodNotAllowed("analyze"); }

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("VALIDATION", "analyze", "Send valid JSON with parsed resume and job profiles."); }
  const input = AnalyzeInputSchema.safeParse(body);
  if (!input.success) return apiError("VALIDATION", "analyze", "The resume or job profile is invalid.");

  try {
    const components = await completeJson({ stage: "score", prompt: "match-scoring", input: input.data, schema: MatchComponentsSchema, temperature: 0.2, maxTokens: 600 });
    const gapResult = await completeJson({ stage: "gaps", prompt: "gap-analysis", input: input.data, schema: GapAnalysisOutputSchema, temperature: 0.2, maxTokens: 1200 });
    const originalMatch = MatchScoreSchema.parse({
      ...components,
      overallScore: computeOverallScore({
        requiredSkills: components.skillCoverageScore,
        preferredSkills: components.preferredSkillCoverageScore,
        responsibilities: components.responsibilityAlignmentScore,
        keywords: components.keywordScore,
        seniority: components.seniorityScore,
        criticalMissingRequirements: components.criticalMissingRequirements,
      }),
    });
    return NextResponse.json(AnalyzeResponseSchema.parse({ originalMatch, gaps: gapResult.gaps }));
  } catch (error) {
    if (error instanceof LlmError) return apiError("LLM", error.stage, error.message, error.httpStatus);
    return apiError("LLM", "analyze", "The model returned invalid analysis data. Please try again.", 502);
  }
}
