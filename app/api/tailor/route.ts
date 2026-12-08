import { NextResponse } from "next/server";
import { apiError, methodNotAllowed } from "@/lib/http";
import { mergeTailoringDraft } from "@/lib/assembly";
import { applyGuardrails } from "@/lib/guardrails";
import { completeJson, LlmError } from "@/lib/llm";
import { computeOverallScore } from "@/lib/scoring";
import { GapAnalysisOutputSchema, MatchComponentsSchema, MatchScoreSchema, TailorInputSchema, TailorResponseSchema, TailoredResumeSchema } from "@/lib/schemas";

export const runtime = "nodejs";
export const maxDuration = 300;

export function GET() { return methodNotAllowed("tailor"); }

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return apiError("VALIDATION", "tailor", "Send valid JSON with the analyzed resume and job profiles."); }
  const input = TailorInputSchema.safeParse(body);
  if (!input.success) return apiError("VALIDATION", "tailor", "The resume, job, or original score is invalid.");

  try {
    const { resume, job } = input.data;
    const draft = await completeJson({ stage: "rewrite", prompt: "bullet-rewriter", input: { resume, job }, schema: TailoredResumeSchema, temperature: 0.4, maxTokens: 2500 });
    const merged = mergeTailoringDraft(resume, draft);
    const guarded = applyGuardrails(resume, merged.tailoredResume);
    const tailoredResume = guarded.tailoredResume;
    const tailoredProfile = {
      contact: resume.contact,
      summary: tailoredResume.tailoredSummary,
      skills: tailoredResume.tailoredSkills,
      experience: tailoredResume.tailoredExperience.map((jobEntry, index) => ({
        ...resume.experience[index], company: jobEntry.company, title: jobEntry.title,
        bullets: jobEntry.bullets.map((bullet) => bullet.tailored),
      })),
      projects: (tailoredResume.tailoredProjects ?? []).map((project, index) => ({
        ...resume.projects[index], name: project.name, bullets: project.bullets.map((bullet) => bullet.tailored),
      })),
      education: resume.education,
      certifications: resume.certifications,
    };
    const components = await completeJson({ stage: "tailored-score", prompt: "match-scoring", input: { resume: tailoredProfile, job }, schema: MatchComponentsSchema, temperature: 0.2, maxTokens: 600 });
    const gapResult = await completeJson({ stage: "tailored-gaps", prompt: "gap-analysis", input: { resume: tailoredProfile, job }, schema: GapAnalysisOutputSchema, temperature: 0.2, maxTokens: 900 });
    const tailoredMatch = MatchScoreSchema.parse({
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
    const data = TailorResponseSchema.parse({ tailoredResume, tailoredMatch, gaps: gapResult.gaps, rejectedRewrites: [...merged.rejectedRewrites, ...guarded.rejectedRewrites] });
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof LlmError) return apiError("LLM", error.stage, error.message, error.httpStatus);
    return apiError("LLM", "tailor", "The model could not create valid tailored output. Please try again.", 502);
  }
}
