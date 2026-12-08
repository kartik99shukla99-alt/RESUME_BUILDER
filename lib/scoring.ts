export type ScoreComponents = {
  requiredSkills: number;
  responsibilities: number;
  keywords: number;
  preferredSkills: number;
  seniority: number;
  criticalMissingRequirements?: number | string[];
};

/** Weights: required 35%, responsibilities 25%, keywords 15%, preferred 10%, seniority 15%. Critical misses deduct 5 points each, capped at 20. */
export function computeOverallScore(components: ScoreComponents): number {
  const clamp = (value: number) => Math.min(100, Math.max(0, Number.isFinite(value) ? value : 0));
  const weighted = clamp(components.requiredSkills) * 0.35
    + clamp(components.responsibilities) * 0.25
    + clamp(components.keywords) * 0.15
    + clamp(components.preferredSkills) * 0.1
    + clamp(components.seniority) * 0.15;
  const misses = Array.isArray(components.criticalMissingRequirements)
    ? components.criticalMissingRequirements.length
    : Math.max(0, Math.floor(components.criticalMissingRequirements ?? 0));
  const penalty = Math.min(20, misses * 5);
  return Math.round(Math.max(0, Math.min(100, weighted - penalty)));
}
