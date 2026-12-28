"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Menu, ShieldCheck, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { AiProposalDemo } from "./ai-proposal-demo";
import {
  AI_IMPLEMENTED,
  BENEFITS,
  DOC_LINKS,
  GITHUB_REPO_URL,
  TECH_STACK,
} from "./landing-data";
import {
  ActivityTimelinePreview,
  DashboardPreview,
  FollowUpsPreview,
  LeadsDirectoryPreview,
  ReportsPreview,
} from "./product-frames";
import {
  LeadPilotCtaHorizonSvg,
  LeadPilotFooterGlowSvg,
  LeadPilotHeroAuraSvg,
  LeadPilotOrbMedallion,
} from "./leadpilot-svg-visuals";

const EASE = [0.22, 1, 0.36, 1] as const;

const NAV_ITEMS = [
  { href: "#product", label: "Product" },
  { href: "#features", label: "Features" },
  { href: "#open-source", label: "Open Source" },
  { href: "#docs", label: "Docs" },
] as const;

const HERO_VERIFIED_CHIPS = [
  "Single-operator auth",
  "MongoDB transactions",
  "Append-only timeline",
  "Approval-gated AI",
] as const;

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex items-center gap-2.5 sm:gap-3">
      <span
        aria-hidden="true"
        className="lp-eyebrow-rule-left h-px w-8 sm:w-16"
      />
      <span
        aria-hidden="true"
        className="size-1 rotate-45 rounded-[1px] bg-primary/70"
      />
      <span className="lp-eyebrow-chip rounded-full border border-border px-3.5 py-1 font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase sm:text-[11px]">
        {children}
      </span>
      <span
        aria-hidden="true"
        className="size-1 rotate-45 rounded-[1px] bg-primary/70"
      />
      <span
        aria-hidden="true"
        className="lp-eyebrow-rule-right h-px w-8 sm:w-16"
      />
    </div>
  );
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.45, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-clip bg-background text-foreground ">

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* A. Navigation */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-lg"
          >
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheck className="size-4" />
            </span>
            <span>LeadPilot</span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 rounded-full border border-border bg-card/80 px-1.5 py-1 md:flex"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-full px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden items-center gap-2.5 md:flex">
            <ThemeToggle />
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="lp-link inline-flex items-center gap-1 px-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-md"
            >
              GitHub
              <ArrowUpRight className="size-3" />
            </a>
            <Link
              href="/login"
              className="lp-pill-cta inline-flex h-8.5 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Get Started
            </Link>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="flex size-10 items-center justify-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {mobileMenuOpen ? (
                <X className="size-4" />
              ) : (
                <Menu className="size-4" />
              )}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen ? (
            <motion.nav
              aria-label="Mobile"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="overflow-hidden border-t border-border bg-card md:hidden"
            >
              <div className="flex flex-col divide-y divide-border px-5 py-2">
                {NAV_ITEMS.map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-11 items-center text-sm font-medium text-foreground"
                  >
                    {item.label}
                  </a>
                ))}
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-11 items-center justify-between text-sm font-medium text-foreground"
                >
                  <span>GitHub</span>
                  <ArrowUpRight className="size-4 text-muted-foreground" />
                </a>
                <div className="py-3.5">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
                  >
                    Get Started
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            </motion.nav>
          ) : null}
        </AnimatePresence>
      </header>

      <main id="main-content">
         <LeadPilotHeroAuraSvg />
        {/* B. Hero */}
        <section className="border-b border-border ">
          <div className="mx-auto max-w-[1200px] px-5 pt-16 pb-16 sm:px-8 sm:pt-24 sm:pb-20 lg:pt-28 lg:pb-24">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="mx-auto flex max-w-3xl flex-col items-center text-center"
            >
              <Eyebrow>Lead Management, Reimagined</Eyebrow>

              <h1 className="mt-6 text-[clamp(2.35rem,5.5vw,4.5rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-balance text-foreground">
                Every enquiry deserves a follow-up.
              </h1>

              <p className="mt-5 max-w-[54ch] text-[15px] leading-[1.65] text-balance text-muted-foreground sm:text-base">
                Manage enquiries, track conversations, organize follow-ups, and
                make better decisions from one operational workspace—with AI
                assistance when you need it.
              </p>

              <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Link
                  href="/login"
                  className="lp-pill-cta inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Get Started
                  <ArrowRight className="size-4" />
                </Link>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card px-6 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Explore GitHub
                  <ArrowUpRight className="size-4" />
                </a>
              </div>
            </motion.div>

            <motion.div
              id="product"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
              className="lp-hero-stage relative mt-12 scroll-mt-24 overflow-hidden rounded-2xl  p-3 sm:mt-16 sm:p-5 lg:p-6"
            >
              <LeadPilotHeroAuraSvg />
              <div className="relative z-10">
                <DashboardPreview />
              </div>
            </motion.div>

            {/* Verified architectural highlight strip (mirrors reference row) */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 lg:grid-cols-4">
              {HERO_VERIFIED_CHIPS.map((label) => (
                <div
                  key={label}
                  className="lp-spec-chip flex items-center justify-center gap-2 rounded-xl border border-border px-3 py-3 text-center"
                >
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span className="font-mono text-[11px] font-medium text-foreground">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* C. Product capabilities */}
        <section
          id="features"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 sm:py-28">
            <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <Eyebrow>Product Capabilities</Eyebrow>
              <h2 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
                Everything your lead workflow needs.
              </h2>
              <p className="mt-4 max-w-[54ch] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Lead status, follow-up tasks, communication history, and
                period-bounded reports stay cleanly separated in one workspace.
              </p>
            </Reveal>

            <div className="mt-16 flex flex-col gap-6 sm:mt-20">
              {/* 1. Full-width leads directory showcase card */}
              <Reveal className="lp-showcase-card flex flex-col gap-6 overflow-hidden rounded-2xl border border-border p-4 sm:p-6 lg:p-8">
                <LeadsDirectoryPreview />
                <div className="mx-auto flex max-w-xl flex-col items-center pt-1 text-center">
                  <h3 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
                    Organize every enquiry with duplicate protection
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Search across names, normalized mobile numbers, and emails.
                    Filter by status, priority, course, source, learning mode,
                    or archive state—with a server-side 409 guard against
                    accidental duplicates.
                  </p>
                </div>
              </Reveal>

              {/* 2. Two-column showcase cards: Follow-ups + Timeline */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Reveal className="lp-showcase-card flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-border p-4 sm:p-6">
                  <div className="mx-auto max-w-md pt-1 text-center">
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
                      Follow-up scheduling &amp; tracking
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      Manage callbacks across overdue, today, upcoming,
                      completed, and cancelled views. Rescheduling links the
                      cancelled task to its replacement atomically.
                    </p>
                  </div>
                  <FollowUpsPreview />
                </Reveal>

                <Reveal delay={0.06} className="lp-showcase-card flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-border p-4 sm:p-6">
                  <div className="mx-auto max-w-md pt-1 text-center">
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
                      Immutable communication history
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      Every call, WhatsApp chat, email, meeting, note, and
                      system transition lands in one chronological timeline.
                      No edit or delete endpoints are exposed.
                    </p>
                  </div>
                  <ActivityTimelinePreview />
                </Reveal>
              </div>

              {/* 3. Wide reporting showcase card */}
              <Reveal className="lp-showcase-card flex flex-col gap-6 overflow-hidden rounded-2xl border border-border p-4 sm:p-6 lg:p-8">
                <ReportsPreview />
                <div className="mx-auto flex max-w-xl flex-col items-center pt-1 text-center">
                  <h3 className="text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
                    Period-bounded reporting &amp; analytics
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Track leads generated, admissions, conversion rate, win
                    rate, and loss rate across daily, weekly, monthly, and
                    all-time windows using Asia/Kolkata timezone boundaries.
                  </p>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        {/* D. Benefits grid */}
        <section
          id="benefits"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 sm:py-24">
            <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <Eyebrow>Operational Clarity</Eyebrow>
              <h2 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-4xl">
                Built around better lead management.
              </h2>
            </Reveal>

            <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {BENEFITS.map((benefit, idx) => (
                <Reveal key={benefit.title} delay={idx * 0.04}>
                  <div className="lp-benefit-card flex h-full flex-col rounded-2xl border border-border p-6 sm:p-8">
                    <p className="font-mono text-[11px] tracking-[0.1em] text-primary uppercase">
                      {benefit.label}
                    </p>
                    <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
                      {benefit.title}
                    </h3>
                    <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted-foreground">
                      {benefit.description}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* E. AI capabilities */}
        <section
          id="ai"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 sm:py-28">
            <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <Eyebrow>LeadPilot AI</Eyebrow>
              <h2 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
                AI assistance without losing control.
              </h2>
              <p className="mt-4 max-w-[56ch] text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                Designed to assist operator workflows, never replace operator
                judgment. Core CRM features continue working normally even when{" "}
                <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
                  GROQ_API_KEY
                </code>{" "}
                is not configured.
              </p>
            </Reveal>

            <div className="mt-14 grid items-start gap-10 lg:grid-cols-12 lg:gap-10">
              <Reveal className="flex flex-col gap-6 lg:col-span-5">
                <div className="flex flex-col divide-y divide-border border-y border-border">
                  {AI_IMPLEMENTED.map((item) => (
                    <div key={item.title} className="py-4">
                      <h3 className="text-sm font-semibold text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-4">
                  <p className="font-mono text-[10px] tracking-[0.08em] text-muted-foreground uppercase">
                    Planned · Not yet implemented
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    Background follow-up recommendations (Phase 4) are on the
                    documentation roadmap and are not part of the current
                    release.
                  </p>
                </div>
              </Reveal>

              <Reveal delay={0.06} className="lp-showcase-card rounded-2xl border border-border p-2.5 sm:p-3 lg:col-span-7">
                <AiProposalDemo />
              </Reveal>
            </div>
          </div>
        </section>

        {/* F. Open source */}
        <section
          id="open-source"
          className="scroll-mt-16 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 sm:py-28">
            <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <Eyebrow>Open Source</Eyebrow>
              <h2 className="mt-5 text-3xl font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.1]">
                Your leads. Your workflow. Your software.
              </h2>
            </Reveal>

            {/* Signature focal split card with custom SVG radial orb medallion */}
            <Reveal delay={0.04} className="mt-12">
              <div className="lp-showcase-card grid items-center gap-8 overflow-hidden rounded-2xl border border-border p-5 sm:p-7 md:grid-cols-12 lg:gap-10 lg:p-8">
                <div className="mx-auto w-full max-w-[300px] md:col-span-5 md:max-w-none">
                  <LeadPilotOrbMedallion />
                </div>
                <div className="flex flex-col items-start md:col-span-7">
                  <h3 className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">
                    Built transparently for small businesses &amp; coaching institutes.
                  </h3>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                    Inspect every query, MongoDB transaction, and security
                    control. LeadPilot ships as a decoupled TypeScript frontend
                    and Express 5 backend so your team can adapt it to its own
                    workflow.
                  </p>

                  <div className="mt-6 flex flex-wrap gap-2">
                    {TECH_STACK.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-lg border border-border bg-background/80 px-2.5 py-1 font-mono text-[11px] text-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>

                  <div className="mt-7 flex w-full flex-col items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center">
                    <a
                      href={GITHUB_REPO_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="lp-pill-cta inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      View Repository
                      <ArrowUpRight className="size-4" />
                    </a>
                    <a
                      href={`${GITHUB_REPO_URL}/blob/main/CONTRIBUTING.md`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      Contributing Guide
                    </a>
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.05} className="mt-14 scroll-mt-20">
              <div id="docs" className="scroll-mt-24">
                <div className="mb-4 flex items-center justify-between">
                  <p className="font-mono text-[11px] tracking-[0.08em] text-muted-foreground uppercase">
                    Documentation
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Verified in repository
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {DOC_LINKS.map((doc) => (
                    <a
                      key={doc.code}
                      href={doc.href}
                      target="_blank"
                      rel="noreferrer"
                      className="lp-benefit-card group flex flex-col justify-between rounded-xl border border-border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-muted-foreground group-hover:text-primary">
                            {doc.file}
                          </span>
                          <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
                        </div>
                        <h3 className="mt-3 text-sm font-semibold text-foreground">
                          {doc.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {doc.description}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        {/* G. Final CTA with sweeping teal horizon beam */}
        <section className="lp-cta-stage relative overflow-hidden bg-background">
          {/* <LeadPilotCtaHorizonSvg /> */}

          <div className="relative z-10 mx-auto max-w-[1200px] px-5 pt-24 pb-0 sm:px-8 sm:pt-32">
            <Reveal className="mx-auto flex max-w-2xl flex-col items-center text-center">
              <Eyebrow>Get Started</Eyebrow>
              <h2 className="mt-5 text-[clamp(2rem,4.5vw,3.5rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-foreground">
                Ready to take control of your leads?
              </h2>
              <p className="mt-4 max-w-[48ch] text-sm leading-relaxed text-muted-foreground sm:text-base">
                Bring your enquiries, follow-ups, and customer interactions into
                one organized workspace.
              </p>

              <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Link
                  href="/login"
                  className="lp-pill-cta inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Get Started
                  <ArrowRight className="size-4" />
                </Link>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card/90 px-6 text-sm font-medium text-foreground backdrop-blur-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Explore on GitHub
                  <ArrowUpRight className="size-4" />
                </a>
              </div>
            </Reveal>

            {/* Centered floating cropped dashboard peek lit by the sweeping beam */}
            <div
              aria-hidden="true"
              className="pointer-events-none mx-auto mt-16 max-h-52 max-w-4xl overflow-hidden select-none sm:mt-20 sm:max-h-56"
            >
              <DashboardPreview className="rounded-b-none border-b-0 bg-card/95 backdrop-blur-sm" />
            </div>
          </div>
        </section>
      </main>

      {/* H. Footer with ambient bottom horizon glow */}
      <footer className="lp-footer-stage relative overflow-hidden border-t border-border bg-background">
        <LeadPilotFooterGlowSvg />
        <div className="relative z-10 mx-auto max-w-[1200px] px-5 py-12 sm:px-8 sm:py-16">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <Link
                href="/"
                className="inline-flex items-center gap-2.5 text-sm font-semibold tracking-tight text-foreground"
              >
                <span className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <ShieldCheck className="size-4" />
                </span>
                <span>LeadPilot</span>
              </Link>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-muted-foreground">
                An open-source, AI-powered lead management system for small
                businesses and coaching institutes.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7">
              <div>
                <p className="text-xs font-semibold text-foreground">Product</p>
                <ul className="mt-3 flex flex-col gap-2.5 text-xs text-muted-foreground">
                  <li>
                    <a href="#product" className="transition-colors hover:text-foreground">
                      Dashboard
                    </a>
                  </li>
                  <li>
                    <a href="#features" className="transition-colors hover:text-foreground">
                      Features
                    </a>
                  </li>
                  <li>
                    <a href="#ai" className="transition-colors hover:text-foreground">
                      AI Assistant
                    </a>
                  </li>
                  <li>
                    <Link href="/login" className="transition-colors hover:text-foreground">
                      Operator Sign In
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold text-foreground">
                  Documentation
                </p>
                <ul className="mt-3 flex flex-col gap-2.5 text-xs text-muted-foreground">
                  {DOC_LINKS.slice(0, 4).map((doc) => (
                    <li key={doc.code}>
                      <a
                        href={doc.href}
                        target="_blank"
                        rel="noreferrer"
                        className="transition-colors hover:text-foreground"
                      >
                        {doc.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="text-xs font-semibold text-foreground">Project</p>
                <ul className="mt-3 flex flex-col gap-2.5 text-xs text-muted-foreground">
                  <li>
                    <a
                      href={GITHUB_REPO_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                    >
                      GitHub
                      <ArrowUpRight className="size-3" />
                    </a>
                  </li>
                  <li>
                    <a
                      href={`${GITHUB_REPO_URL}/blob/main/CONTRIBUTING.md`}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-foreground"
                    >
                      Contributing
                    </a>
                  </li>
                  <li>
                    <a
                      href={`${GITHUB_REPO_URL}/blob/main/docs/AUTHENTICATION.md`}
                      target="_blank"
                      rel="noreferrer"
                      className="transition-colors hover:text-foreground"
                    >
                      Security &amp; Auth
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <p>© 2026 LeadPilot. Open-source lead management system.</p>
            <p className="font-mono text-[11px]">
              Next.js · Express · MongoDB
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
