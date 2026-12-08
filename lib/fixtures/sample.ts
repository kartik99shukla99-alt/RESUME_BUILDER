import type { JobDescriptionProfile, MatchScore, ResumeGap, ResumeProfile, TailoredResume } from "@/lib/schemas";
import { computeOverallScore } from "@/lib/scoring";

export const sampleResumeText = `Maya Patel | maya.patel@example.com | Bengaluru, India\n\nSUMMARY\nFrontend developer with 3 years of experience building responsive web interfaces.\n\nSKILLS\nJavaScript, TypeScript, React, HTML, CSS, Git, Jest\n\nEXPERIENCE\nFrontend Developer — Northstar Labs | Jan 2022 – Dec 2024\n- Built reusable React components for the customer dashboard.\n- Improved page load time by 25% by reducing unused JavaScript.\n- Worked with designers and backend engineers to deliver account settings.\n\nPROJECTS\nCommunity Events Board\n- Created a responsive event listing using React and TypeScript.\n\nEDUCATION\nBSc Computer Science, University of Bengaluru, 2021`;

export const sampleJobText = `Frontend Engineer — Brightside (Bengaluru)\n\nBrightside is hiring a frontend engineer to build clear, accessible product experiences.\n\nResponsibilities\n- Build and maintain responsive interfaces with React and TypeScript.\n- Partner with design and backend teams to deliver product features.\n- Improve performance and write reliable tests.\n\nRequired qualifications\n- 2+ years building production web applications.\n- Strong JavaScript, React, HTML, and CSS skills.\n\nPreferred\n- Experience with Next.js and accessibility standards.\n- Familiarity with Playwright.`;

export const sampleResume: ResumeProfile = {
  contact: { name: "Maya Patel", email: "maya.patel@example.com", location: "Bengaluru, India" },
  summary: "Frontend developer with 3 years of experience building responsive web interfaces.",
  skills: ["JavaScript", "TypeScript", "React", "HTML", "CSS", "Git", "Jest"],
  experience: [{ company: "Northstar Labs", title: "Frontend Developer", startDate: "Jan 2022", endDate: "Dec 2024", bullets: [
    "Built reusable React components for the customer dashboard.",
    "Improved page load time by 25% by reducing unused JavaScript.",
    "Worked with designers and backend engineers to deliver account settings.",
  ] }],
  projects: [{ name: "Community Events Board", bullets: ["Created a responsive event listing using React and TypeScript."], technologies: ["React", "TypeScript"] }],
  education: [{ school: "University of Bengaluru", credential: "BSc Computer Science", endDate: "2021" }],
  certifications: [],
};

export const sampleJob: JobDescriptionProfile = {
  jobTitle: "Frontend Engineer", company: "Brightside",
  requiredSkills: ["JavaScript", "React", "HTML", "CSS", "production web applications"],
  preferredSkills: ["Next.js", "accessibility", "Playwright"],
  responsibilities: ["Build responsive interfaces", "Partner with design and backend teams", "Improve performance", "Write reliable tests"],
  qualifications: ["2+ years building production web applications"], tools: ["React", "TypeScript", "Next.js", "Playwright"],
  keywords: ["responsive", "accessible", "performance", "tests"], seniorityLevel: "Mid-level", domainSignals: ["product experiences"], rawText: sampleJobText,
};

export const originalMatch: MatchScore = {
  overallScore: computeOverallScore({ requiredSkills: 80, responsibilities: 75, keywords: 65, preferredSkills: 20, seniority: 85, criticalMissingRequirements: ["accessibility"] }),
  skillCoverageScore: 80, preferredSkillCoverageScore: 20, responsibilityAlignmentScore: 75, keywordScore: 65, seniorityScore: 85,
  criticalMissingRequirements: ["Accessibility experience"],
  explanation: "Strong alignment in React, JavaScript, responsive interfaces, and experience level. Accessibility and preferred tools are not evidenced in this sample resume.",
};
export const tailoredMatch: MatchScore = {
  overallScore: computeOverallScore({ requiredSkills: 85, responsibilities: 86, keywords: 82, preferredSkills: 20, seniority: 85, criticalMissingRequirements: ["accessibility"] }),
  skillCoverageScore: 85, preferredSkillCoverageScore: 20, responsibilityAlignmentScore: 86, keywordScore: 82, seniorityScore: 85,
  criticalMissingRequirements: ["Accessibility experience"],
  explanation: "The existing React work, performance result, and cross-functional delivery are presented more directly against this role. No new tools or qualifications were added; accessibility remains an honest gap.",
};
export const tailoredResume: TailoredResume = {
  tailoredSummary: "Frontend developer with 3 years of experience building responsive React interfaces and improving web performance.",
  tailoredSkills: [...sampleResume.skills],
  tailoredExperience: [{ company: "Northstar Labs", title: "Frontend Developer", bullets: [
    { original: sampleResume.experience[0].bullets[0], tailored: "Built reusable React components for a customer dashboard.", changeReason: "Moves the React and product-interface evidence to the front.", keywordsAddressed: ["React", "interfaces"], confidence: "high", riskFlag: "" },
    { original: sampleResume.experience[0].bullets[1], tailored: "Improved page load time by 25% by reducing unused JavaScript.", changeReason: "Already directly demonstrates frontend performance impact; kept unchanged.", keywordsAddressed: ["performance", "JavaScript"], confidence: "high", riskFlag: "" },
    { original: sampleResume.experience[0].bullets[2], tailored: "Partnered with designers and backend engineers to deliver account settings.", changeReason: "Uses concise collaboration language while preserving the original work and partners.", keywordsAddressed: ["design", "backend", "deliver"], confidence: "high", riskFlag: "" },
  ] }],
  tailoredProjects: [{ name: "Community Events Board", bullets: [{ original: sampleResume.projects[0].bullets[0], tailored: "Created a responsive event listing with React and TypeScript.", changeReason: "Highlights the responsive interface and existing implementation tools.", keywordsAddressed: ["responsive", "React", "TypeScript"], confidence: "high", riskFlag: "" }] }],
};
export const gaps: ResumeGap[] = [
  { name: "Accessibility standards", importance: "high", jdEvidence: "The preferred qualifications mention accessibility standards.", resumeEvidence: "No accessibility work is described in the supplied resume.", suggestedAction: "Leave out if not true", canSafelyAdd: false },
  { name: "Next.js", importance: "medium", jdEvidence: "Next.js is listed as preferred experience.", resumeEvidence: "The resume lists React and TypeScript, but no Next.js project or work.", suggestedAction: "Mention in skills section if familiar", canSafelyAdd: false },
  { name: "Playwright", importance: "low", jdEvidence: "The listing says familiarity with Playwright is preferred.", resumeEvidence: "Jest is listed; Playwright is not mentioned.", suggestedAction: "Prepare to address this in interview", canSafelyAdd: false },
];

