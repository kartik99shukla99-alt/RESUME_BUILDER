import type { ResumeProfile, TailoredBullet, TailoredResume } from "@/lib/schemas";

function normalized(value: string) { return value.trim().toLowerCase(); }

function unchangedBullet(original: string, reason: string): TailoredBullet {
  return { original, tailored: original, changeReason: reason, keywordsAddressed: [], confidence: "high", riskFlag: "" };
}

export function mergeTailoringDraft(original: ResumeProfile, draft: TailoredResume) {
  const rejectedRewrites: string[] = [];
  const tailoredExperience = original.experience.map((job, jobIndex) => {
    const candidate = draft.tailoredExperience.find((item) => normalized(item.company) === normalized(job.company) && normalized(item.title) === normalized(job.title));
    const bullets = job.bullets.map((source, bulletIndex) => {
      const proposed = candidate?.bullets[bulletIndex];
      if (!proposed || normalized(proposed.original) !== normalized(source)) {
        if (proposed) rejectedRewrites.push(`Experience ${jobIndex + 1}, bullet ${bulletIndex + 1}`);
        return unchangedBullet(source, "Kept original because the rewrite did not map to its source bullet.");
      }
      return { ...proposed, original: source };
    });
    if (candidate && candidate.bullets.length > job.bullets.length) {
      for (let index = job.bullets.length; index < candidate.bullets.length; index += 1) rejectedRewrites.push(`Unsupported extra experience bullet in ${job.company}`);
    }
    return { company: job.company, title: job.title, bullets };
  });

  const tailoredProjects = original.projects.map((project, projectIndex) => {
    const candidate = draft.tailoredProjects?.find((item) => normalized(item.name) === normalized(project.name));
    const bullets = project.bullets.map((source, bulletIndex) => {
      const proposed = candidate?.bullets[bulletIndex];
      if (!proposed || normalized(proposed.original) !== normalized(source)) {
        if (proposed) rejectedRewrites.push(`Project ${projectIndex + 1}, bullet ${bulletIndex + 1}`);
        return unchangedBullet(source, "Kept original because the rewrite did not map to its source bullet.");
      }
      return { ...proposed, original: source };
    });
    if (candidate && candidate.bullets.length > project.bullets.length) {
      for (let index = project.bullets.length; index < candidate.bullets.length; index += 1) rejectedRewrites.push(`Unsupported extra project bullet in ${project.name}`);
    }
    return { name: project.name, bullets };
  });

  const proposedSkillOrder = new Map(draft.tailoredSkills.map((skill, index) => [normalized(skill), index]));
  const tailoredSkills = [...original.skills].sort((left, right) => {
    const leftOrder = proposedSkillOrder.get(normalized(left)) ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = proposedSkillOrder.get(normalized(right)) ?? Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder;
  });
  for (const skill of draft.tailoredSkills) {
    if (!original.skills.some((source) => normalized(source) === normalized(skill))) rejectedRewrites.push("Unsupported skill added");
  }

  for (const candidate of draft.tailoredExperience) {
    if (!original.experience.some((job) => normalized(job.company) === normalized(candidate.company) && normalized(job.title) === normalized(candidate.title))) rejectedRewrites.push("Unsupported experience entry added");
  }
  for (const candidate of draft.tailoredProjects ?? []) {
    if (!original.projects.some((project) => normalized(project.name) === normalized(candidate.name))) rejectedRewrites.push("Unsupported project entry added");
  }

  return {
    tailoredResume: { tailoredSummary: draft.tailoredSummary, tailoredSkills, tailoredExperience, tailoredProjects } satisfies TailoredResume,
    rejectedRewrites,
  };
}
