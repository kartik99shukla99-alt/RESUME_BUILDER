"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleHelp, Download, FileText, LoaderCircle, LockKeyhole, Sparkles, Upload, WandSparkles } from "lucide-react";
import type { MatchScore, ResumeGap, ResumeProfile, TailoredResume, TailoringRun } from "@/lib/schemas";

const steps = ["Your materials", "Match analysis", "Review changes"];
type Busy = "upload" | "parse" | "analyze" | "tailor" | "export-resume" | "export-comparison" | null;
type ErrorResponse = { error?: { message?: string; stage?: string } };

function Stepper({ active }: { active: number }) {
  return <div className="flex items-center gap-3">{steps.map((step, index) => <div className="flex flex-1 items-center gap-3" key={step}>
    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${index < active ? "bg-emerald-600 text-white" : index === active ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-400"}`}>{index < active ? <Check size={15} /> : `0${index + 1}`}</div>
    <span className={`hidden text-xs font-medium sm:block ${index <= active ? "text-slate-800" : "text-slate-400"}`}>{step}</span>
    {index < steps.length - 1 && <div className="h-px flex-1 bg-slate-200" />}
  </div>)}</div>;
}

function ScoreCard({ score, label, accent = false }: { score?: MatchScore; label: string; accent?: boolean }) {
  if (!score) return <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-sm text-slate-400"><p className="font-medium text-slate-500">{label}</p><p className="mt-3">Not generated yet</p></div>;
  return <div className={`rounded-2xl border p-5 ${accent ? "border-emerald-200 bg-emerald-50/70" : "border-slate-200 bg-white"}`}>
    <div className="flex items-start justify-between"><p className="text-sm font-semibold text-slate-600">{label}</p><CircleHelp size={16} className="text-slate-400" aria-label="Alignment score, not an ATS ranking" /></div>
    <div className="mt-2 flex items-baseline gap-1"><span className="text-4xl font-semibold tracking-tight">{score.overallScore}</span><span className="text-sm text-slate-400">/100</span></div>
    <p className="mt-3 text-xs leading-5 text-slate-600">{score.explanation}</p>
    <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-500"><span>Required skills <b className="text-slate-700">{score.skillCoverageScore}%</b></span><span>Responsibilities <b className="text-slate-700">{score.responsibilityAlignmentScore}%</b></span><span>Keywords <b className="text-slate-700">{score.keywordScore}%</b></span><span>Seniority <b className="text-slate-700">{score.seniorityScore}%</b></span></div>
  </div>;
}

function GapList({ gaps }: { gaps: ResumeGap[] }) {
  const sorted = [...gaps].sort((a, b) => ["high", "medium", "low"].indexOf(a.importance) - ["high", "medium", "low"].indexOf(b.importance));
  return <div className="space-y-3">{sorted.map((gap) => <article key={gap.name} className="rounded-xl border border-slate-200 p-4">
    <div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold">{gap.name}</h4><span className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${gap.importance === "high" ? "bg-rose-50 text-rose-700" : gap.importance === "medium" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{gap.importance}</span></div>
    <p className="mt-2 text-xs leading-5 text-slate-500">{gap.resumeEvidence || "No evidence in the supplied resume."}</p><p className="mt-2 text-xs text-slate-600">{gap.suggestedAction}</p>
  </article>)}</div>;
}

function BulletChanges({ original, tailored }: { original: ResumeProfile; tailored: TailoredResume }) {
  const sources = [...original.experience.map((job) => ({ title: `${job.title} · ${job.company}`, bullets: job.bullets })), ...original.projects.map((project) => ({ title: project.name, bullets: project.bullets }))];
  const changes = [...tailored.tailoredExperience.map((job) => ({ title: `${job.title} · ${job.company}`, bullets: job.bullets })), ...(tailored.tailoredProjects ?? []).map((project) => ({ title: project.name, bullets: project.bullets }))];
  return <div className="space-y-5">{changes.map((group, groupIndex) => <section key={`${group.title}-${groupIndex}`}>
    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{group.title}</h4>
    <div className="space-y-3">{group.bullets.map((bullet, index) => <article key={`${groupIndex}-${index}`} className="overflow-hidden rounded-xl border border-slate-200">
      <div className="grid md:grid-cols-2"><div className="border-b bg-slate-50 p-4 md:border-b-0 md:border-r"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Original</p><p className="text-sm leading-6 text-slate-600">{sources[groupIndex]?.bullets[index] ?? bullet.original}</p></div><div className="p-4"><p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Tailored</p><p className="text-sm leading-6 text-slate-800">{bullet.tailored}</p></div></div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-white px-4 py-3"><p className="text-xs text-slate-500">{bullet.changeReason}</p><div className="flex flex-wrap gap-1.5">{bullet.keywordsAddressed.map((word) => <span key={word} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">{word}</span>)}{bullet.confidence === "low" && <span className="rounded-full bg-rose-100 px-2 py-1 text-[10px] font-semibold text-rose-800">Low confidence</span>}{bullet.riskFlag && <span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-semibold text-amber-800">Review: {bullet.riskFlag}</span>}</div></div>
    </article>)}</div>
  </section>)}</div>;
}

export default function TailorWorkspace() {
  const [resumeText, setResumeText] = useState("");
  const [jobText, setJobText] = useState("");
  const [run, setRun] = useState<TailoringRun | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activeStep = run?.status === "tailored" ? 2 : run?.status === "analyzed" ? 1 : 0;
  const hasInputs = resumeText.trim().length > 0 && jobText.trim().length > 0;

  const resetOnEdit = (kind: "resume" | "job", value: string) => {
    if (run) { setRun(null); setNotice("Your materials changed. Analyze again to refresh the results."); }
    if (kind === "resume") setResumeText(value); else setJobText(value);
  };
  async function post<T>(url: string, payload: unknown): Promise<T> {
    const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const data = await response.json() as T & ErrorResponse;
    if (!response.ok) {
      const stage = data.error?.stage?.replaceAll("-", " ");
      const message = data.error?.message ?? `Request failed (${response.status})`;
      throw new Error(stage ? `${stage}: ${message}` : message);
    }
    return data;
  }
  async function uploadResume(file?: File) {
    if (!file) return;
    setBusy("upload"); setError(""); setNotice("");
    try {
      const form = new FormData();
      form.append("resumeFile", file);
      const response = await fetch("/api/parse", { method: "POST", body: form });
      const data = await response.json() as { extractedText?: string; filename?: string; warning?: string; error?: { message?: string } };
      if (!response.ok || !data.extractedText) throw new Error(data.error?.message ?? "Could not extract text from this document.");
      resetOnEdit("resume", data.extractedText);
      setNotice(`${data.filename ?? file.name}: ${data.warning ?? "Review the extracted text before Analyze."}`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not read this document."); }
    finally { setBusy(null); }
  }
  async function analyze() {
    setBusy("parse"); setError(""); setNotice("");
    try {
      const parsed = await post<{ runId: string; resume: ResumeProfile; job: TailoringRun["job"] }>("/api/parse", { resumeText, jobText });
      setBusy("analyze");
      const analysis = await post<{ originalMatch: MatchScore; gaps: ResumeGap[] }>("/api/analyze", { resume: parsed.resume, job: parsed.job });
      setRun({ id: parsed.runId, createdAt: new Date().toISOString(), resumeOriginal: parsed.resume, resumeRawText: resumeText, job: parsed.job, originalMatch: analysis.originalMatch, gaps: analysis.gaps, status: "analyzed", userConfirmed: false });
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not analyze these materials."); }
    finally { setBusy(null); }
  }
  async function tailor() {
    setBusy("tailor"); setError("");
    try {
      if (!run) return;
      const result = await post<{ tailoredResume: TailoredResume; tailoredMatch: MatchScore; gaps: ResumeGap[]; rejectedRewrites: string[] }>("/api/tailor", { resume: run.resumeOriginal, job: run.job, originalMatch: run.originalMatch });
      setRun((current) => current ? { ...current, ...result, status: "tailored" } : current);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not create the tailored preview."); }
    finally { setBusy(null); }
  }
  async function exportPdf(format: "resume-pdf" | "comparison-pdf") {
    if (!run || run.status !== "tailored" || !run.userConfirmed) return;
    const exportBusy = format === "resume-pdf" ? "export-resume" : "export-comparison";
    setBusy(exportBusy); setError("");
    try {
      const response = await fetch("/api/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run, format }) });
      if (!response.ok) {
        let data: ErrorResponse = {};
        try { data = await response.json() as ErrorResponse; } catch { /* Keep the generic HTTP error. */ }
        const stage = data.error?.stage?.replaceAll("-", " ");
        const message = data.error?.message ?? "Could not generate the PDF.";
        throw new Error(stage ? stage + ": " + message : message);
      }
      const blob = await response.blob();
      if (!blob.size || blob.type !== "application/pdf") throw new Error("The server returned an invalid PDF.");
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filename = /filename="([^"]+)"/i.exec(disposition)?.[1] ?? "resume-export.pdf";
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl; anchor.download = filename;
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setNotice("PDF downloaded.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not generate the PDF."); }
    finally { setBusy(null); }
  }
  const sourceCount = useMemo(() => resumeText.length + jobText.length, [resumeText, jobText]);

  return <main className="min-h-screen bg-[#f7f8fa] text-slate-950">
    <header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"><Link href="/" className="flex items-center gap-2 text-sm font-semibold"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white"><FileText size={16} /></span> Resume Shapeshifter</Link><div className="flex items-center gap-2 text-xs text-slate-500"><LockKeyhole size={14} /> Temporary session · nothing saved</div></div></header>
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8">
      <Link href="/" className="mb-6 inline-flex items-center gap-2 text-xs text-slate-500 hover:text-slate-900"><ArrowLeft size={14} /> Back to overview</Link>
      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-700">Tailoring workspace</p><h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Make your experience<br className="hidden sm:block" /> fit the opportunity.</h1><p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">See where your resume aligns, then review evidence-based suggestions before you use them.</p></div><div className="w-full rounded-2xl border border-slate-200 bg-white p-4 md:max-w-md"><Stepper active={activeStep} /></div></div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <section className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-start justify-between"><div><h2 className="text-base font-semibold">Your materials</h2><p className="mt-1 text-xs text-slate-500">Paste your resume and the job listing text.</p></div><button type="button" disabled={busy !== null} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50" onClick={async () => { try { setResumeText((await import("@/lib/fixtures/sample")).sampleResumeText); setJobText((await import("@/lib/fixtures/sample")).sampleJobText); setRun(null); setNotice("Sample materials loaded. Click Analyze to run these sample materials through Groq."); } catch { setNotice("Could not load sample materials."); } }}><Sparkles size={14} /> Load sample</button></div>
            <div className="mb-2 flex items-center justify-between"><label className="block text-xs font-semibold text-slate-700" htmlFor="resume">Resume</label><label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50">Upload PDF/DOCX<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={busy !== null} className="sr-only" onChange={(event) => { void uploadResume(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label></div><textarea id="resume" value={resumeText} disabled={busy !== null} onChange={(event) => resetOnEdit("resume", event.target.value)} placeholder="Paste your resume text…" className="min-h-48 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-6 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100" />
            <div className="mb-2 mt-5 flex items-center justify-between"><label className="block text-xs font-semibold text-slate-700" htmlFor="job">Job description</label><span className="text-[10px] text-slate-400">Paste listing text, not a URL</span></div><textarea id="job" value={jobText} disabled={busy !== null} onChange={(event) => resetOnEdit("job", event.target.value)} placeholder="Paste the job description…" className="min-h-44 w-full resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-6 outline-none placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100" />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-1.5 text-[11px] text-slate-400"><Upload size={13} /> Groq request · {sourceCount.toLocaleString()} characters</p><button type="button" disabled={!hasInputs || busy !== null} onClick={analyze} className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40">{busy === "parse" || busy === "analyze" ? <LoaderCircle size={14} className="animate-spin" /> : null} Analyze match <ArrowRight size={14} /></button></div>
          </div>
          {notice && <p className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs text-blue-800">{notice}</p>}
          {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">{error}</p>}
          {run && <><section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex items-start justify-between"><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-emerald-700">Step 02</p><h2 className="mt-1 text-lg font-semibold">Your match, explained</h2></div><span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] text-slate-500">Groq analysis</span></div><div className="grid gap-4 sm:grid-cols-2"><ScoreCard score={run.originalMatch} label="Original alignment" /><ScoreCard score={run.tailoredMatch} label="Tailored alignment" accent /></div><div className="mt-6 grid gap-5 md:grid-cols-2"><div><h3 className="mb-3 text-sm font-semibold">Role at a glance</h3><p className="text-sm text-slate-600">{run.job.jobTitle} <span className="text-slate-300">at</span> {run.job.company}</p><p className="mt-3 text-xs font-medium text-slate-500">Required skills</p><div className="mt-2 flex flex-wrap gap-1.5">{run.job.requiredSkills.map((skill) => <span key={skill} className="rounded-full bg-slate-100 px-2.5 py-1.5 text-[10px] text-slate-600">{skill}</span>)}</div><p className="mt-4 text-xs font-medium text-slate-500">Preferred</p><div className="mt-2 flex flex-wrap gap-1.5">{run.job.preferredSkills.map((skill) => <span key={skill} className="rounded-full border border-slate-200 px-2.5 py-1.5 text-[10px] text-slate-500">{skill}</span>)}</div></div><div><h3 className="mb-3 text-sm font-semibold">Gaps to consider</h3><GapList gaps={run.gaps} /></div></div>{run.status === "analyzed" && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5"><p className="text-xs text-slate-500">Suggestions are based on the resume text you supplied. Verify every claim before using it.</p><button type="button" disabled={busy !== null || run.status !== "analyzed"} onClick={tailor} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{busy === "tailor" ? <LoaderCircle size={14} className="animate-spin" /> : <WandSparkles size={14} />} Generate tailored preview</button></div>}</section>
          {run.tailoredResume && <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[.18em] text-emerald-700">Step 03</p><h2 className="mt-1 text-lg font-semibold">Review every change</h2><p className="mt-1 text-xs text-slate-500">Compare the original wording with the suggested version.</p></div><div className="flex flex-wrap gap-2"><button type="button" disabled={busy !== null || run.status !== "tailored" || !run.userConfirmed} onClick={() => void exportPdf("resume-pdf")} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">{busy === "export-resume" ? <LoaderCircle size={13} className="animate-spin" /> : <Download size={13} />} Resume PDF</button><button type="button" disabled={busy !== null || run.status !== "tailored" || !run.userConfirmed} onClick={() => void exportPdf("comparison-pdf")} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">{busy === "export-comparison" ? <LoaderCircle size={13} className="animate-spin" /> : <Download size={13} />} Comparison PDF</button></div></div><div className="mb-5 rounded-xl bg-emerald-50 p-4"><p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Suggested summary</p><p className="mt-2 text-sm leading-6 text-slate-700">{run.tailoredResume.tailoredSummary}</p></div><BulletChanges original={run.resumeOriginal} tailored={run.tailoredResume} />{run.rejectedRewrites && run.rejectedRewrites.length > 0 && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><p className="font-semibold">Some model suggestions were removed</p><ul className="mt-2 list-disc pl-5">{run.rejectedRewrites.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}<label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-xs leading-5 text-slate-700"><input type="checkbox" checked={run.userConfirmed} disabled={busy !== null} onChange={(event) => setRun((current) => current ? { ...current, userConfirmed: event.target.checked } : current)} className="mt-0.5 accent-emerald-700" /><span>I reviewed these suggestions and will not use unverified claims.</span></label><div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">Verify every suggestion before using it. The alignment score is not an ATS ranking or hiring prediction.</div></section>}</>}
        </section>
        <aside className="space-y-4"><div className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><WandSparkles size={18} /></div><h3 className="mt-4 text-sm font-semibold">Built around what’s true</h3><p className="mt-2 text-xs leading-5 text-slate-500">Groq analyzes the resume and job description you provide. Review every suggestion for accuracy before using it.</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold">How the score works</h3><p className="mt-2 text-xs leading-5 text-slate-500">A transparent alignment estimate: required skills 35%, responsibilities 25%, keywords 15%, preferred skills 10%, and seniority 15%, with a capped penalty for critical missing requirements.</p><p className="mt-3 text-xs font-semibold text-slate-700">Alignment measure only, not an ATS ranking guarantee.</p></div><div className="rounded-2xl border border-slate-200 bg-white p-5"><h3 className="text-sm font-semibold">Your content</h3><p className="mt-2 text-xs leading-5 text-slate-500">Resume and job text are sent to Groq for analysis. This app does not save them to a database.</p></div></aside>
      </div>
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-[10px] text-slate-400"><span>Resume Shapeshifter · Groq-powered prototype</span><span>Always verify suggested content before use.</span></footer>
    </div>
  </main>;
}



