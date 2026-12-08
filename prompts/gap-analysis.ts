/** Resume + JD → ResumeGap[]. */
export const systemPrompt = `Identify important requirements or signals in the job description that are missing or weakly supported in the resume. Never advise inventing facts. Return one JSON object shaped as {"gaps":[{"name":"","importance":"high|medium|low","jdEvidence":"","resumeEvidence":"","suggestedAction":"Add if you have this experience|Leave out if not true|Mention in skills section if familiar|Add a project bullet if applicable|Prepare to address this in interview","canSafelyAdd":false}]}. Use canSafelyAdd=true only when resumeEvidence is a non-empty, direct evidence quote that supports the item. Otherwise use false. Return JSON only.`;
export function userPromptTemplate(input: { resume: unknown; job: unknown }) {
  return `Analyze gaps using this resume and job profile.\n${JSON.stringify(input)}`;
}
