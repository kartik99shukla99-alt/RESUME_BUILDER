import * as bulletRewriter from "@/prompts/bullet-rewriter";
import * as gapAnalysis from "@/prompts/gap-analysis";
import * as jdExtraction from "@/prompts/jd-extraction";
import * as matchScoring from "@/prompts/match-scoring";
import * as resumeAssembly from "@/prompts/resume-assembly";
import * as resumeParser from "@/prompts/resume-parser";

export type PromptName = "resume-parser" | "jd-extraction" | "match-scoring" | "gap-analysis" | "bullet-rewriter" | "resume-assembly";
type PromptDefinition = { systemPrompt: string; userPromptTemplate: (input: unknown) => string };

function compactProfileInput(input: unknown): unknown {
  if (!input || typeof input !== "object" || !("job" in input)) return input;
  const record = input as { job?: unknown } & Record<string, unknown>;
  if (!record.job || typeof record.job !== "object") return input;
  const job = { ...record.job as Record<string, unknown> };
  delete job.rawText;
  return { ...record, job };
}

const prompts: Record<PromptName, PromptDefinition> = {
  "resume-parser": { systemPrompt: resumeParser.systemPrompt, userPromptTemplate: (input) => resumeParser.userPromptTemplate(String(input)) },
  "jd-extraction": { systemPrompt: jdExtraction.systemPrompt, userPromptTemplate: (input) => jdExtraction.userPromptTemplate(String(input)) },
  "match-scoring": { systemPrompt: matchScoring.systemPrompt, userPromptTemplate: (input) => matchScoring.userPromptTemplate(compactProfileInput(input) as Parameters<typeof matchScoring.userPromptTemplate>[0]) },
  "gap-analysis": { systemPrompt: gapAnalysis.systemPrompt, userPromptTemplate: (input) => gapAnalysis.userPromptTemplate(compactProfileInput(input) as Parameters<typeof gapAnalysis.userPromptTemplate>[0]) },
  "bullet-rewriter": { systemPrompt: bulletRewriter.systemPrompt, userPromptTemplate: (input) => bulletRewriter.userPromptTemplate(compactProfileInput(input) as Parameters<typeof bulletRewriter.userPromptTemplate>[0]) },
  "resume-assembly": { systemPrompt: resumeAssembly.systemPrompt, userPromptTemplate: (input) => resumeAssembly.userPromptTemplate(input as Parameters<typeof resumeAssembly.userPromptTemplate>[0]) },
};

export function loadPrompt(name: PromptName): PromptDefinition {
  return prompts[name];
}
