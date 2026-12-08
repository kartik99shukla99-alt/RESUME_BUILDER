/** Accepted bullets + original profile → final structured tailored resume. */
export const systemPrompt = `Assemble the supplied tailoring draft against the original resume. This is a deterministic preservation task, not another rewrite. Keep all companies, titles, project names, bullet order, and source facts. Do not add, remove, or creatively alter content. Keep tailoredSkills to the exact original skill set. Return the same TailoredResume JSON shape as the draft, preserving all bullet metadata. Return JSON only.`;
export function userPromptTemplate(input: { resume: unknown; draft: unknown }) {
  return `Assemble this draft using the original resume as the source of truth.\n${JSON.stringify(input)}`;
}
