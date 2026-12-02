import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, MessageCircle } from "lucide-react";
import { getAllVariants } from "@/lib/quiz/variants";
import { SiteHeader } from "@/components/site-header";

const DESCRIPTION =
  "Discover what's really driving your health concerns. Choose a personalized assessment and uncover the patterns behind your symptoms.";

export const metadata: Metadata = {
  title: "Prism Health Assessments",
  description: DESCRIPTION,
  openGraph: { title: "Prism Health Assessments", description: DESCRIPTION },
  twitter: {
    card: "summary_large_image",
    title: "Prism Health Assessments",
    description: DESCRIPTION,
  },
};

export default function QuizIndexPage() {
  const variants = getAllVariants().filter((v) => !v.hidden);

  return (
    <div className="min-h-screen quiz-background">
      <SiteHeader />

      <main className="mx-auto max-w-5xl px-4 pb-20 pt-14 sm:px-6 sm:pt-20">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            Health Assessments
          </h1>
          <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-muted-foreground text-pretty sm:text-lg">
            Choose an assessment to uncover the patterns behind your symptoms.
          </p>
          <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
            <li>Free</li>
            <li aria-hidden="true" className="h-1 w-1 rounded-full bg-gold" />
            <li>10 to 12 questions</li>
            <li aria-hidden="true" className="h-1 w-1 rounded-full bg-gold" />
            <li>Research-cited results</li>
          </ul>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-3 sm:mt-16 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {variants.map((variant) => (
            <li key={variant.slug}>
              <Link
                href={`/quiz/${variant.slug}`}
                className="group flex h-full flex-col rounded-xl border bg-card p-5 shadow-[0_1px_2px_rgb(61_50_37/0.05),0_4px_12px_-4px_rgb(61_50_37/0.08)] transition-[border-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-0.5 hover:border-gold/60 hover:shadow-[0_1px_2px_rgb(61_50_37/0.06),0_10px_24px_-8px_rgb(201_163_106/0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:shadow-none"
              >
                <h2 className="text-base font-semibold leading-snug text-balance">
                  {variant.name.replace(/ Assessment$/, "")}
                </h2>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {variant.subtitle ?? variant.description}
                </p>
                <div className="mt-5 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    {variant.questions.length} questions
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-gold-ink">
                    Start
                    <ArrowRight
                      className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>

        <Link
          href="/chat"
          className="group mt-4 flex items-center gap-4 rounded-xl border border-gold/35 bg-gold/[0.07] p-5 transition-[border-color,background-color] duration-200 hover:border-gold/70 hover:bg-gold/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold/20 text-gold-ink">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">
              Not sure where to start? Chat with our health agent
            </span>
            <span className="mt-0.5 block text-sm text-muted-foreground">
              Describe what you&rsquo;re experiencing and get research-backed insights.
            </span>
          </span>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-gold-ink transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </Link>
      </main>
    </div>
  );
}
