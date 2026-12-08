import "server-only";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { TailoredBullet, TailoringRun } from "@/lib/schemas";

const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 48, paddingHorizontal: 58, fontFamily: "Times-Roman", fontSize: 10, lineHeight: 1.35, color: "#111111" },
  name: { fontSize: 24, lineHeight: 1.15, fontFamily: "Times-Bold", color: "#111111" },
  contact: { marginTop: 5, lineHeight: 1.25, color: "#333333", fontSize: 9.5 },
  section: { marginTop: 14 },
  sectionTitle: { marginBottom: 6, paddingBottom: 3, borderBottomWidth: 0.7, borderBottomColor: "#555555", fontSize: 10.5, lineHeight: 1.2, fontFamily: "Times-Bold", color: "#111111", textTransform: "uppercase", letterSpacing: 0.45 },
  paragraph: { color: "#111111", lineHeight: 1.4 },
  role: { marginTop: 6, fontFamily: "Times-Bold", fontSize: 10.5, lineHeight: 1.25, color: "#111111" },
  meta: { marginTop: 1, color: "#444444", fontSize: 9, lineHeight: 1.2 },
  bullet: { marginTop: 2, color: "#111111", lineHeight: 1.35 },
  bulletRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 2 },
  bulletMark: { width: 12, fontFamily: "Times-Bold", color: "#111111" },
  bulletText: { flexGrow: 1, color: "#a7a5a5", lineHeight: 1.35 },
  scoreRow: { flexDirection: "row", gap: 10, marginTop: 8 },
  scoreCard: { flexGrow: 1, width: "50%", padding: 10, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 4 },
  scoreValue: { fontSize: 20, fontFamily: "Helvetica-Bold", color: "#111111" },
  scoreLabel: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#222222" },
  scoreExplanation: { marginTop: 4, fontSize: 8, color: "#475569" },
  jobIntro: { color: "#334155" },
  diffGroup: { marginTop: 12 },
  diffHeading: { marginBottom: 4, fontSize: 9, fontFamily: "Helvetica-Bold", color: "#0f172a" },
  diffHeader: { flexDirection: "row", backgroundColor: "#f1f5f9", borderBottomWidth: 1, borderColor: "#cbd5e1" },
  diffHeaderText: { width: "50%", padding: 5, fontSize: 7, fontFamily: "Helvetica-Bold", color: "#475569", textTransform: "uppercase" },
  diffRow: { flexDirection: "row", borderBottomWidth: 1, borderColor: "#e2e8f0" },
  diffCell: { width: "50%", padding: 6, color: "#334155", fontSize: 8 },
  diffChanged: { backgroundColor: "#f3f3f3", color: "#111111" },
  confidence: { marginTop: 4, color: "#333333", fontSize: 7, fontFamily: "Helvetica-Bold" },
  gapRow: { flexDirection: "row", gap: 5, marginTop: 4 },
  gapImportance: { width: 48, color: "#222222", fontSize: 7, fontFamily: "Helvetica-Bold", textTransform: "uppercase" },
  gapName: { flexGrow: 1, color: "#334155", fontSize: 8 },
  disclaimer: { marginTop: 16, padding: 9, backgroundColor: "#f5f5f5", borderWidth: 1, borderColor: "#aaaaaa", color: "#222222", fontSize: 8 },
  footer: { position: "absolute", bottom: 20, left: 46, right: 46, paddingTop: 5, borderTopWidth: 1, borderTopColor: "#e2e8f0", color: "#94a3b8", fontSize: 7 },
});

/** Replace characters outside the built-in Helvetica/WinAnsi range before rendering. */
function pdfText(value: string | undefined | null): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2022\u25cf]/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g, "")
    .replace(/[^\x09\x0a\x0d\x20-\xff]/g, "?")
    .trim();
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}>
    <Text style={styles.sectionTitle}>{pdfText(title)}</Text>
    {children}
  </View>;
}

function Footer() {
  return <Text fixed style={styles.footer}>Resume Shapeshifter | Review all suggestions for accuracy before use.</Text>;
}

function ResumeBullet({ text }: { text: string }) {
  return <View style={styles.bulletRow}>
    <Text style={styles.bulletMark}>•</Text>
    <Text style={styles.bulletText}>{pdfText(text)}</Text>
  </View>;
}

function ResumeDocument({ run }: { run: TailoringRun }) {
  const resume = run.resumeOriginal;
  const tailored = run.tailoredResume!;
  const contact = resume.contact;
  const contactLine = [contact.email, contact.phone, contact.location, ...(contact.links ?? [])]
    .map((value) => pdfText(value))
    .filter(Boolean)
    .join(" | ");

  return <Document title={`${pdfText(contact.name || "Resume")} - Tailored Resume`} author="Resume Shapeshifter">
    <Page size="A4" style={styles.page} wrap>
      <View style={{ marginBottom: 2 }}>
        <Text style={styles.name}>{pdfText(contact.name || "Resume")}</Text>
        {contactLine ? <Text style={styles.contact}>{contactLine}</Text> : null}
      </View>

      {tailored.tailoredSummary ? <Section title="Summary"><Text style={styles.paragraph}>{pdfText(tailored.tailoredSummary)}</Text></Section> : null}
      {tailored.tailoredSkills.length ? <Section title="Skills"><Text style={styles.paragraph}>{tailored.tailoredSkills.map(pdfText).filter(Boolean).join(" | ")}</Text></Section> : null}

      {tailored.tailoredExperience.length ? <Section title="Experience">{tailored.tailoredExperience.map((job, index) => {
        const source = resume.experience[index];
        const dates = [source?.startDate, source?.endDate].map(pdfText).filter(Boolean).join(" - ");
        return <View key={`${job.company}-${job.title}-${index}`} style={{ marginBottom: 8 }}>
          <Text style={styles.role}>{pdfText(job.title)}{job.company ? ` | ${pdfText(job.company)}` : ""}</Text>
          {dates ? <Text style={styles.meta}>{dates}</Text> : null}
          {job.bullets.map((bullet, bulletIndex) => <View key={`${index}-${bulletIndex}`}>
            <ResumeBullet text={bullet.tailored} />
            {bullet.confidence === "low" || bullet.riskFlag ? <Text style={styles.confidence}>Review suggestion: {pdfText(bullet.riskFlag || "Low confidence")}</Text> : null}
          </View>)}
        </View>;
      })}</Section> : null}

      {tailored.tailoredProjects?.length ? <Section title="Projects">{tailored.tailoredProjects.map((project, index) => <View key={`${project.name}-${index}`} style={{ marginBottom: 7 }}>
        <Text style={styles.role}>{pdfText(project.name)}</Text>
        {project.bullets.map((bullet, bulletIndex) => <ResumeBullet key={`${index}-${bulletIndex}`} text={bullet.tailored} />)}
      </View>)}</Section> : null}

      {resume.education.length ? <Section title="Education">{resume.education.map((item, index) => <View key={`${item.school}-${index}`} style={{ marginBottom: 5 }}>
        <Text style={styles.role}>{pdfText(item.credential)}</Text>
        <Text style={styles.meta}>{[item.school, item.endDate].map(pdfText).filter(Boolean).join(" | ")}</Text>
      </View>)}</Section> : null}

      {resume.certifications.length ? <Section title="Certifications">{resume.certifications.map((item, index) => <ResumeBullet key={`${item.name}-${index}`} text={`${item.name}${item.issuer ? ` | ${item.issuer}` : ""}`} />)}</Section> : null}
    </Page>
  </Document>;
}

function bulletPair(original: string, tailored: TailoredBullet, key: string) {
  const originalText = pdfText(original || tailored.original);
  const tailoredText = pdfText(tailored.tailored);
  const changed = originalText.trim() !== tailoredText.trim();
  return <View key={key} style={styles.diffRow}>
    <Text style={styles.diffCell}>{originalText}</Text>
    <View style={changed ? [styles.diffCell, styles.diffChanged] : styles.diffCell}>
      <Text>{tailoredText}</Text>
      {tailored.confidence === "low" || tailored.riskFlag ? <Text style={styles.confidence}>Review: {pdfText(tailored.riskFlag || "Low confidence")}</Text> : null}
    </View>
  </View>;
}

function ComparisonDocument({ run }: { run: TailoringRun }) {
  const tailored = run.tailoredResume!;
  const tailoredMatch = run.tailoredMatch!;
  const title = pdfText(run.job.jobTitle || "Target role");
  const company = pdfText(run.job.company);

  return <Document title={`${title} - Resume Comparison`} author="Resume Shapeshifter">
    <Page size="A4" style={styles.page} wrap>
      <Text style={styles.name}>Resume comparison</Text>
      <Text style={styles.contact}>{title}{company ? ` | ${company}` : ""}</Text>

      <View style={styles.scoreRow}>
        <View style={styles.scoreCard}><Text style={styles.scoreLabel}>Original alignment</Text><Text style={styles.scoreValue}>{run.originalMatch.overallScore}/100</Text><Text style={styles.scoreExplanation}>{pdfText(run.originalMatch.explanation)}</Text></View>
        <View style={styles.scoreCard}><Text style={styles.scoreLabel}>Tailored alignment</Text><Text style={styles.scoreValue}>{tailoredMatch.overallScore}/100</Text><Text style={styles.scoreExplanation}>{pdfText(tailoredMatch.explanation)}</Text></View>
      </View>

      <Section title="Role requirements">
        <Text style={styles.jobIntro}>Required skills: {run.job.requiredSkills.map(pdfText).filter(Boolean).join(", ") || "Not listed"}</Text>
        {run.job.preferredSkills.length ? <Text style={[styles.jobIntro, { marginTop: 3 }]}>Preferred: {run.job.preferredSkills.map(pdfText).filter(Boolean).join(", ")}</Text> : null}
        {run.job.keywords.length ? <Text style={[styles.jobIntro, { marginTop: 3 }]}>Keywords: {run.job.keywords.map(pdfText).filter(Boolean).join(", ")}</Text> : null}
        {run.job.responsibilities.length ? <Text style={[styles.jobIntro, { marginTop: 3 }]}>Focus: {run.job.responsibilities.slice(0, 5).map(pdfText).filter(Boolean).join("; ")}</Text> : null}
      </Section>

      <Section title="Experience changes">
        <View style={styles.diffHeader}><Text style={styles.diffHeaderText}>Original</Text><Text style={styles.diffHeaderText}>Tailored</Text></View>
        {tailored.tailoredExperience.map((job, index) => {
          const original = run.resumeOriginal.experience[index];
          return <View key={`${job.company}-${job.title}-${index}`} style={styles.diffGroup}>
            <Text style={styles.diffHeading}>{pdfText(job.title)}{job.company ? ` | ${pdfText(job.company)}` : ""}</Text>
            {job.bullets.map((bullet, bulletIndex) => bulletPair(original?.bullets[bulletIndex] ?? bullet.original, bullet, `${index}-${bulletIndex}`))}
          </View>;
        })}
      </Section>

      {tailored.tailoredProjects?.length ? <Section title="Project changes">
        <View style={styles.diffHeader}><Text style={styles.diffHeaderText}>Original</Text><Text style={styles.diffHeaderText}>Tailored</Text></View>
        {tailored.tailoredProjects.map((project, index) => {
          const original = run.resumeOriginal.projects[index];
          return <View key={`${project.name}-${index}`} style={styles.diffGroup}>
            <Text style={styles.diffHeading}>{pdfText(project.name)}</Text>
            {project.bullets.map((bullet, bulletIndex) => bulletPair(original?.bullets[bulletIndex] ?? bullet.original, bullet, `project-${index}-${bulletIndex}`))}
          </View>;
        })}
      </Section> : null}

      <Section title="Gap summary">
        {run.gaps.length ? run.gaps.map((gap, index) => <View key={`${gap.name}-${index}`} style={styles.gapRow}>
          <Text style={styles.gapImportance}>{pdfText(gap.importance)}</Text><Text style={styles.gapName}>{pdfText(gap.name)}</Text>
        </View>) : <Text style={styles.paragraph}>No gaps were identified.</Text>}
      </Section>

      <Text style={styles.disclaimer}>Review every suggestion for accuracy before using it. Scores are resume-to-role alignment estimates, not ATS rankings, hiring predictions, or guarantees.</Text>
      <Footer />
    </Page>
  </Document>;
}

export async function buildResumePdf(run: TailoringRun): Promise<Buffer> {
  return renderToBuffer(<ResumeDocument run={run} />);
}

export async function buildComparisonPdf(run: TailoringRun): Promise<Buffer> {
  return renderToBuffer(<ComparisonDocument run={run} />);
}
