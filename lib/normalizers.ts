import type { JobDescriptionProfile, ResumeProfile } from "@/lib/schemas";

const cleanText = (value: string) => value.trim();
const cleanArray = (values: string[]) => values.map(cleanText).filter(Boolean);

export function normalizeResumeProfile(profile: ResumeProfile): ResumeProfile {
  const optionalText = <T extends string | undefined>(value: T) => (value === undefined ? undefined : cleanText(value));
  return {
    contact: {
      name: optionalText(profile.contact.name), email: optionalText(profile.contact.email),
      phone: optionalText(profile.contact.phone), location: optionalText(profile.contact.location),
      links: profile.contact.links ? cleanArray(profile.contact.links) : undefined,
    },
    summary: cleanText(profile.summary), skills: cleanArray(profile.skills),
    experience: profile.experience.map((item) => ({
      company: cleanText(item.company), title: cleanText(item.title), startDate: cleanText(item.startDate), endDate: cleanText(item.endDate), bullets: cleanArray(item.bullets),
    })).filter((item) => item.company || item.title || item.bullets.length > 0),
    projects: profile.projects.map((item) => ({ name: cleanText(item.name), bullets: cleanArray(item.bullets), technologies: item.technologies ? cleanArray(item.technologies) : undefined }))
      .filter((item) => item.name || item.bullets.length > 0),
    education: profile.education.map((item) => ({ school: cleanText(item.school), credential: cleanText(item.credential), endDate: optionalText(item.endDate) }))
      .filter((item) => item.school || item.credential),
    certifications: profile.certifications.map((item) => ({ name: cleanText(item.name), issuer: optionalText(item.issuer) })).filter((item) => item.name),
  };
}

export function normalizeJobDescription(profile: JobDescriptionProfile): JobDescriptionProfile {
  return {
    ...profile,
    jobTitle: cleanText(profile.jobTitle), company: cleanText(profile.company),
    requiredSkills: cleanArray(profile.requiredSkills), preferredSkills: cleanArray(profile.preferredSkills),
    responsibilities: cleanArray(profile.responsibilities), qualifications: cleanArray(profile.qualifications),
    tools: cleanArray(profile.tools), keywords: cleanArray(profile.keywords), seniorityLevel: cleanText(profile.seniorityLevel),
    domainSignals: cleanArray(profile.domainSignals),
  };
}
