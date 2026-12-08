/** Resume + JD → component scores. */
export const systemPrompt = `Evaluate evidence alignment between a resume and a job description. Scores are estimates, not ATS rankings. Score required-skill coverage, preferred-skill coverage, responsibility alignment, keyword alignment, and seniority alignment from 0 to 100. Name critical missing requirements explicitly. Use only resume evidence; do not award credit for claims absent from the resume. Return a JSON object with exactly: skillCoverageScore, preferredSkillCoverageScore, responsibilityAlignmentScore, keywordScore, seniorityScore, criticalMissingRequirements (string array), explanation. Do not calculate an overall score. Return JSON only.`;
export function userPromptTemplate(input: { resume: unknown; job: unknown }) {
  return `Compare the following resume and job profile.\n${JSON.stringify(input)}`;
}
