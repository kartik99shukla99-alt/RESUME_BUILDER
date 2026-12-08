import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-8 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">Resume Shapeshifter</p>
      <div className="space-y-4">
        <h1 className="text-4xl font-semibold tracking-tight">Tailor a resume to a job description without inventing experience.</h1>
        <p className="text-lg text-muted-foreground">
          Use Groq to analyze resume alignment, find gaps, and review evidence-based tailoring suggestions. The score is an alignment measure, not an ATS ranking guarantee.
        </p>
      </div>
      <div>
        <Link href="/tailor" className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Open workspace</Link>
      </div>
      <p className="text-sm text-muted-foreground">
        Groq-powered prototype. Load sample materials or paste your own resume and job description. Model requests use your server-side Groq configuration; review every suggestion before use.
      </p>
    </main>
  );
}
