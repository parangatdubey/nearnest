"use client";

import Link from "next/link";
import DawnRobotIcon from "@/components/dawn/DawnRobotIcon";

const roleCards = [
  {
    role: "Student",
    responsibility: "Discovers governed housing with trust signals, complaint context, and transparent visibility logic.",
    gain: "Safer discovery with clearer reasons behind what appears, what disappears, and what Dawn can explain.",
  },
  {
    role: "Landlord",
    responsibility: "Operates units through evidence quality, complaint resolution, and trust resilience.",
    gain: "A sharper operating view of portfolio health before governance pressure becomes suspension.",
  },
  {
    role: "Admin",
    responsibility: "Oversees audits, corridor risk, approvals, and corrective governance action.",
    gain: "A system-wide lens on why visibility exists and where intervention is actually required.",
  },
];

const principles = [
  "Behavior produces signals",
  "Signals shape trust",
  "Trust governs visibility",
  "Complaints drive accountability",
];

const highlights = [
  {
    title: "Trust-led discovery",
    body: "Students browse governed inventory instead of raw supply volume, with clearer reasoning attached to each unit.",
  },
  {
    title: "Complaint-led governance",
    body: "Issues are not buried in support workflows. They directly influence trust posture, audit pressure, and visibility.",
  },
  {
    title: "Dawn as explanation layer",
    body: "Dawn helps interpret housing intelligence, compare options, and draft complaints without replacing platform rules.",
  },
];

export default function HomePage() {
  return (
    <div className="grid gap-12 pb-12 sm:gap-16">
      <section className="governance-grid items-stretch">
        <div className="glass-panel-strong blueprint-border fade-in-up relative overflow-hidden lg:col-span-8" style={{ padding: "clamp(2rem, 5vw, 3.5rem)" }}>
          {/* Ambient top glow */}
          <div className="absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(116,240,218,0.2),transparent_70%)]" />
          {/* Side accent orb */}
          <div className="absolute -right-12 top-1/4 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(130,202,255,0.12),transparent_70%)] blur-2xl" />
          <div className="relative">
            <div className="eyebrow">Premium Student Housing Governance</div>
            <p className="editorial-kicker" style={{ marginTop: "var(--space-6)" }}>NearNest makes trust visible before a student commits.</p>
            <h1 className="page-title text-gradient max-w-4xl" style={{ marginTop: "var(--space-4)" }}>
              Student housing discovery with governance, trust, and complaints built into the interface.
            </h1>
            <p className="subtle-copy max-w-[56ch]" style={{ marginTop: "var(--space-6)" }}>
              NearNest is not a listings wall. It is a student housing platform where complaint history, evidence posture,
              trust score, and governance actions determine what students see and how landlords operate.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row" style={{ marginTop: "var(--space-10)" }}>
              <Link className="btn-primary" href="/dashboard">
                Enter NearNest
              </Link>
              <Link className="btn-secondary" href="/docs">
                Explore how it works
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 stagger-children" style={{ marginTop: "var(--space-10)" }}>
              {principles.map((item, index) => (
                <div key={item} className="mosaic-tile fade-in-up">
                  <p className="editorial-kicker">
                    Framework {index + 1}
                  </p>
                  <strong className="card-title" style={{ display: "block", marginTop: "var(--space-3)" }}>
                    {item}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="fade-in-up-delayed grid gap-4 lg:col-span-4">
          <div className="story-card">
            <div className="eyebrow">Live product identity</div>
            <h2 className="section-title" style={{ marginTop: "var(--space-5)" }}>A consumer-grade housing experience with operational depth.</h2>
            <p className="subtle-copy" style={{ marginTop: "var(--space-4)" }}>
              NearNest speaks to students, landlords, and admins without flattening their responsibilities into one generic dashboard.
            </p>
          </div>

          <div className="dawn-panel" style={{ padding: "var(--space-6)" }}>
            <div className="flex items-center gap-4">
              <div
                className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--accent-mint),var(--accent-cyan),#d9fff4)] glow-ring-mint p-2.5"
                style={{ color: "var(--text-inverse)" }}
              >
                <DawnRobotIcon />
              </div>
              <div>
                <p className="editorial-kicker">Core assistant experience</p>
                <p className="card-title" style={{ marginTop: "var(--space-1)" }}>
                  Dawn explains trust, risk, and next actions.
                </p>
              </div>
            </div>
            <p style={{ marginTop: "var(--space-5)", fontSize: "0.875rem", lineHeight: "1.7", color: "rgba(230,244,248,0.82)" }}>
              Dawn is branded into the product as the intelligence and explanation layer, not a generic floating chatbot.
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-3 stagger-children">
        {roleCards.map((card, i) => (
          <article key={card.role} className="story-card fade-in-up">
            <div className="flex items-center justify-between gap-3">
              <h2 className="section-title text-gradient-soft">{card.role}</h2>
              <span
                className={`role-badge role-${card.role.toLowerCase()}`}
                style={{ animation: `badgePop 0.5s cubic-bezier(0.22,1,0.36,1) ${i * 80}ms both` }}
              >{card.role}</span>
            </div>
            <div className="rounded-[18px]" style={{ marginTop: "var(--space-6)", padding: "var(--space-5)", background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
              <p className="editorial-kicker">Responsibility</p>
              <p style={{ marginTop: "var(--space-3)", fontSize: "0.875rem", lineHeight: "1.72", color: "var(--text-muted)" }}>{card.responsibility}</p>
            </div>
            <div className="rounded-[18px]" style={{ marginTop: "var(--space-3)", padding: "var(--space-5)", background: "var(--bg-soft)", border: "1px solid var(--border)" }}>
              <p className="editorial-kicker">What changes in the UI</p>
              <p style={{ marginTop: "var(--space-3)", fontSize: "0.875rem", lineHeight: "1.72", color: "var(--text-muted)" }}>{card.gain}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="glass-panel" style={{ padding: "clamp(2rem, 5vw, 3.25rem)" }}>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="eyebrow">Why NearNest Feels Different</div>
            <h2 className="section-title" style={{ marginTop: "var(--space-5)" }}>The interface keeps housing trust understandable, not hidden in backend logic.</h2>
            <p className="subtle-copy" style={{ marginTop: "var(--space-4)" }}>
              Each page is meant to show why visibility exists, why complaint pressure matters, and why Dawn can explain but
              not override the system.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:w-[420px] lg:flex-shrink-0">
            <div className="metric-tile">
              <p>Visibility model</p>
              <strong>Traceable</strong>
              <span>Students and operators can see the reasons behind what is discoverable.</span>
            </div>
            <div className="metric-tile">
              <p>System feel</p>
              <strong>Premium</strong>
              <span>Editorial layout, softer surfaces, and stronger hierarchy replace generic SaaS glass.</span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-3 stagger-children">
        {highlights.map((item, i) => (
          <article
            key={item.title}
            className="glass-panel fade-in-up"
            style={{
              padding: "var(--space-8)",
              animationDelay: `${i * 80}ms`,
            }}
          >
            <p className="editorial-kicker">{item.title}</p>
            <p style={{ marginTop: "var(--space-5)", fontSize: "0.9375rem", lineHeight: "1.72", color: "var(--text-muted)" }}>
              {item.body}
            </p>
          </article>
        ))}
      </section>

      <footer className="glass-panel-strong" style={{ padding: "clamp(2rem, 5vw, 3.25rem)" }}>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="eyebrow">NearNest</div>
            <h2 className="section-title" style={{ marginTop: "var(--space-5)" }}>Governed housing discovery for students, landlords, and admins.</h2>
            <p className="subtle-copy" style={{ marginTop: "var(--space-4)" }}>
              Trust-driven visibility, complaint-led governance, landlord operations, admin oversight, and Dawn as the
              explanation interface all belong in the same product language.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:flex-shrink-0">
            <Link className="btn-secondary" href="/units">
              Browse governed units
            </Link>
            <Link className="btn-primary" href="/login">
              Sign in
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
