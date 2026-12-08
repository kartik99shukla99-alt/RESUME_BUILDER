import type { ResumeProfile, TailoredBullet, TailoredResume } from "@/lib/schemas";

const aliases: Record<string, string> = { postgres: "postgresql", k8s: "kubernetes" };
const seniorityTerms = /\b(led|managed|architected|owned|directed|supervised|mentored|expert|expertise)\b/gi;

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#.]+/g, " ").trim().replace(/\s+/g, " ");
}

function hasPhrase(text: string, phrase: string) {
  const normalizedText = ` ${normalize(text)} `;
  const normalizedPhrase = normalize(phrase);
  if (!normalizedPhrase) return true;
  const variants = [normalizedPhrase];
  for (const [alias, canonical] of Object.entries(aliases)) {
    if (normalizedPhrase === alias) variants.push(canonical);
    if (normalizedPhrase === canonical) variants.push(alias);
  }
  return variants.some((variant) => normalizedText.includes(` ${variant} `));
}

function metrics(text: string) {
  // Ignore likely dates, phone numbers and version numbers; retain quantities and money/percentages.
  return [...text.matchAll(/(?:\$\s*\d[\d,]*(?:\.\d+)?\s*[kmb]?|\b\d[\d,]*(?:\.\d+)?\s*(?:%|percent(?:age)?s?|k|m|b|million|billion|thousand)(?=\b|\s|$)|\b\d[\d,]*(?:\.\d+)?\b)/gi)]
    .map(([value]) => value.toLowerCase().replace(/[,$\s]/g, "").replace(/percent(?:age)?s?$/, "%"));
}

function containsUnsupportedMetric(source: string, rewrite: string) {
  const sourceMetrics = new Set(metrics(source));
  return metrics(rewrite).some((value) => !sourceMetrics.has(value));
}

function flag(bullet: TailoredBullet, warning: string): TailoredBullet {
  const flags = bullet.riskFlag.split("; ").filter(Boolean);
  if (!flags.includes(warning)) flags.push(warning);
  return { ...bullet, confidence: "low", riskFlag: flags.join("; ") };
}

function guardBullet(bullet: TailoredBullet, resume: ResumeProfile, location: string, rejected: string[]): TailoredBullet {
  const unsupportedEmployer = resume.experience.map((job) => job.company).filter(Boolean)
    .some((company) => !hasPhrase(bullet.original, company) && hasPhrase(bullet.tailored, company));
  if (unsupportedEmployer) {
    rejected.push(`${location}: unsupported employer name`);
    return { ...bullet, tailored: bullet.original, changeReason: "Kept original because the rewrite introduced an employer name not in this source bullet.", confidence: "low", riskFlag: "Unsupported employer name removed" };
  }
  if (containsUnsupportedMetric(bullet.original, bullet.tailored)) {
    rejected.push(`${location}: unsupported metric`);
    return { ...bullet, tailored: bullet.original, changeReason: "Kept original because the rewrite introduced a number not present in this source bullet.", confidence: "low", riskFlag: "Unsupported number removed" };
  }
  const introducedSeniority = [...bullet.tailored.matchAll(seniorityTerms)].map(([term]) => term.toLowerCase())
    .some((term) => !hasPhrase(bullet.original, term));
  if (introducedSeniority) return flag(bullet, "Seniority wording needs verification");
  return bullet;
}

export function applyGuardrails(original: ResumeProfile, input: TailoredResume) {
  const rejectedRewrites: string[] = [];
  const evidenceSkills = [...original.skills, ...original.experience.flatMap((job) => job.bullets), ...original.projects.flatMap((project) => [...(project.technologies ?? []), ...project.bullets])];
  const originalText = [original.summary, ...evidenceSkills, ...original.experience.map((job) => `${job.company} ${job.title}`), ...original.projects.map((project) => project.name), ...original.education.flatMap((entry) => [entry.school, entry.credential]), ...original.certifications.flatMap((entry) => [entry.name, entry.issuer ?? ""])].join(" ");
  const tailoredSkills = input.tailoredSkills.filter((skill) => {
    if (evidenceSkills.some((item) => hasPhrase(item, skill))) return true;
    rejectedRewrites.push(`Unsupported skill removed: ${skill.slice(0, 60)}`);
    return false;
  });
  const tailoredSummary = containsUnsupportedMetric(originalText, input.tailoredSummary)
    ? (rejectedRewrites.push("Unsupported metric in summary"), original.summary)
    : input.tailoredSummary;
  const guardedExperience = input.tailoredExperience.map((job, jobIndex) => ({
    ...job,
    bullets: job.bullets.map((bullet, bulletIndex) => guardBullet(bullet, original, `Experience ${jobIndex + 1}, bullet ${bulletIndex + 1}`, rejectedRewrites)),
  }));
  const guardedProjects = input.tailoredProjects?.map((project, projectIndex) => ({
    ...project,
    bullets: project.bullets.map((bullet, bulletIndex) => guardBullet(bullet, original, `Project ${projectIndex + 1}, bullet ${bulletIndex + 1}`, rejectedRewrites)),
  }));
  return { tailoredResume: { ...input, tailoredSummary, tailoredSkills, tailoredExperience: guardedExperience, tailoredProjects: guardedProjects }, rejectedRewrites };
}
