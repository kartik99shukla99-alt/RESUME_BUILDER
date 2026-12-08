import { z } from "zod";

const stringArray = z.array(z.string());
export const ResumeProfileSchema = z.object({
  contact: z.object({ name: z.string().optional(), email: z.string().optional(), phone: z.string().optional(), location: z.string().optional(), links: stringArray.optional() }),
  summary: z.string(), skills: stringArray,
  experience: z.array(z.object({ company: z.string(), title: z.string(), startDate: z.string(), endDate: z.string(), bullets: stringArray })),
  projects: z.array(z.object({ name: z.string(), bullets: stringArray, technologies: stringArray.optional() })),
  education: z.array(z.object({ school: z.string(), credential: z.string(), endDate: z.string().optional() })),
  certifications: z.array(z.object({ name: z.string(), issuer: z.string().optional() })),
});
export const JobDescriptionProfileSchema = z.object({
  jobTitle: z.string(), company: z.string(), requiredSkills: stringArray, preferredSkills: stringArray,
  responsibilities: stringArray, qualifications: stringArray, tools: stringArray, keywords: stringArray,
  seniorityLevel: z.string(), domainSignals: stringArray, rawText: z.string(),
});
export const MatchScoreSchema = z.object({
  overallScore: z.number().int().min(0).max(100), skillCoverageScore: z.number().min(0).max(100),
  preferredSkillCoverageScore: z.number().min(0).max(100), responsibilityAlignmentScore: z.number().min(0).max(100),
  keywordScore: z.number().min(0).max(100), seniorityScore: z.number().min(0).max(100),
  criticalMissingRequirements: stringArray, explanation: z.string(),
});
export const ConfidenceSchema = z.enum(["high", "medium", "low"]);
export const TailoredBulletSchema = z.object({ original: z.string(), tailored: z.string(), changeReason: z.string(), keywordsAddressed: stringArray, confidence: ConfidenceSchema, riskFlag: z.string() });
export const TailoredResumeSchema = z.object({
  tailoredSummary: z.string(), tailoredSkills: stringArray,
  tailoredExperience: z.array(z.object({ company: z.string(), title: z.string(), bullets: z.array(TailoredBulletSchema) })),
  tailoredProjects: z.array(z.object({ name: z.string(), bullets: z.array(TailoredBulletSchema) })).optional(),
});
export const SuggestedActionSchema = z.enum([
  "Add if you have this experience", "Leave out if not true", "Mention in skills section if familiar",
  "Add a project bullet if applicable", "Prepare to address this in interview",
]);
export const ResumeGapSchema = z.object({ name: z.string(), importance: z.enum(["high", "medium", "low"]), jdEvidence: z.string(), resumeEvidence: z.string(), suggestedAction: SuggestedActionSchema, canSafelyAdd: z.boolean() }).refine((gap) => {
  if (!gap.canSafelyAdd) return true;
  const stopWords = new Set(["the", "and", "for", "with", "from", "that", "this", "your", "have", "has", "are", "was", "were"]);
  const nameTokens = gap.name.toLowerCase().match(/[a-z0-9+#.]+/g)?.filter((token) => token.length > 1 && !stopWords.has(token)) ?? [];
  const evidence = gap.resumeEvidence.toLowerCase();
  return nameTokens.length > 0 && nameTokens.some((token) => evidence.includes(token));
}, { message: "Safe-to-add gaps must include related resume evidence" });
export const TailoringRunSchema = z.object({
  id: z.string(), createdAt: z.string(), resumeOriginal: ResumeProfileSchema, resumeRawText: z.string(), job: JobDescriptionProfileSchema,
  originalMatch: MatchScoreSchema, tailoredResume: TailoredResumeSchema.optional(), tailoredMatch: MatchScoreSchema.optional(), gaps: z.array(ResumeGapSchema), rejectedRewrites: stringArray.optional(),
  status: z.enum(["parsed", "analyzed", "tailored", "exported"]), userConfirmed: z.boolean(),
}).refine((run) => run.status !== "tailored" || Boolean(run.tailoredResume && run.tailoredMatch), { message: "Tailored runs require a tailored resume and score" });
export const ApiErrorSchema = z.object({ error: z.object({ code: z.enum(["VALIDATION", "PARSE", "LLM", "GUARDRAIL", "EXPORT"]), message: z.string(), stage: z.string() }) });
export type ResumeProfile = z.infer<typeof ResumeProfileSchema>;
export type JobDescriptionProfile = z.infer<typeof JobDescriptionProfileSchema>;
export type MatchScore = z.infer<typeof MatchScoreSchema>;
export type TailoredBullet = z.infer<typeof TailoredBulletSchema>;
export type TailoredResume = z.infer<typeof TailoredResumeSchema>;
export type ResumeGap = z.infer<typeof ResumeGapSchema>;
export type TailoringRun = z.infer<typeof TailoringRunSchema>;

export const ParseResponseSchema = z.object({ runId: z.string(), resume: ResumeProfileSchema, job: JobDescriptionProfileSchema });
export const AnalyzeResponseSchema = z.object({ originalMatch: MatchScoreSchema, gaps: z.array(ResumeGapSchema) });
export const TailorResponseSchema = z.object({ tailoredResume: TailoredResumeSchema, tailoredMatch: MatchScoreSchema, gaps: z.array(ResumeGapSchema), rejectedRewrites: z.array(z.string()) });
export const ExportStubResponseSchema = z.object({ ok: z.literal(false), reason: z.literal("phase-3") });
export const ExportRequestSchema = z.object({
  run: TailoringRunSchema,
  format: z.enum(["resume-pdf", "comparison-pdf"]),
}).strict();


const pastedTextSchema = z.string().max(100_000).refine((value) => value.trim().length > 0, "Text is required");
export const ResumeParseInputSchema = z.object({ resumeText: pastedTextSchema, jobText: pastedTextSchema });
export const AnalyzeInputSchema = z.object({ resume: ResumeProfileSchema, job: JobDescriptionProfileSchema });
export const TailorInputSchema = z.object({ resume: ResumeProfileSchema, job: JobDescriptionProfileSchema, originalMatch: MatchScoreSchema });
export const MatchComponentsSchema = z.object({
  skillCoverageScore: z.number().min(0).max(100), preferredSkillCoverageScore: z.number().min(0).max(100),
  responsibilityAlignmentScore: z.number().min(0).max(100), keywordScore: z.number().min(0).max(100), seniorityScore: z.number().min(0).max(100),
  criticalMissingRequirements: stringArray, explanation: z.string(),
});
export const GapAnalysisOutputSchema = z.object({ gaps: z.array(ResumeGapSchema) });

export const JobDescriptionExtractionSchema = JobDescriptionProfileSchema.omit({ rawText: true });
