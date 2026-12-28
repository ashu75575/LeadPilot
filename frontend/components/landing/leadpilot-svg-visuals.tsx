"use client";

import { useId } from "react";
import { ShieldCheck } from "lucide-react";

/**
 * Curved teal ambient halo positioned behind the Hero dashboard frame.
 * Adapts automatically to Light and Dark modes via `--lp-glow-rgb`.
 */
export function LeadPilotHeroAuraSvg() {
  const uid = useId().replace(/:/g, "");
  const leftGrad = `${uid}-left`;
  const rightGrad = `${uid}-right`;
  const rimGrad = `${uid}-rim`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 520"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <defs>
        <radialGradient id={leftGrad} cx="10%" cy="94%" r="52%">
          <stop
            offset="0%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-lg)",
            }}
          />
          <stop
            offset="55%"
            style={{
              stopColor: "rgb(var(--lp-glow-rgb))",
              stopOpacity: "var(--lp-glow-alpha-sm)",
            }}
          />
          <stop offset="100%" style={{ stopColor: "transparent", stopOpacity: 0 }} />
        </radialGradient>

        <radialGradient id={rightGrad} cx="90%" cy="94%" r="52%">
          <stop
            offset="0%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-lg)",
            }}
          />
          <stop
            offset="55%"
            style={{
              stopColor: "rgb(var(--lp-glow-rgb))",
              stopOpacity: "var(--lp-glow-alpha-sm)",
            }}
          />
          <stop offset="100%" style={{ stopColor: "transparent", stopOpacity: 0 }} />
        </radialGradient>

        <linearGradient id={rimGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
          <stop offset="22%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.42 }} />
          <stop offset="50%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0.14 }} />
          <stop offset="78%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.42 }} />
          <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
        </linearGradient>
      </defs>

      <rect width="1200" height="520" fill={`url(#${leftGrad})`} />
      <rect width="1200" height="520" fill={`url(#${rightGrad})`} />

      {/* Subtle sweeping light contour arcs */}
      <path
        d="M -40 420 Q 260 220 600 320 T 1240 260"
        fill="none"
        stroke={`url(#${rimGrad})`}
        strokeWidth="1.25"
        opacity="0.7"
      />
      <path
        d="M -40 470 Q 340 310 600 365 T 1240 340"
        fill="none"
        stroke={`url(#${rimGrad})`}
        strokeWidth="1"
        opacity="0.45"
      />
    </svg>
  );
}

/**
 * Signature radial-gradient crosshair orb medallion holding LeadPilot's
 * ShieldCheck mark, inspired by the reference's centered integration visual.
 */
export function LeadPilotOrbMedallion({
  className = "",
}: {
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const auraId = `${uid}-aura`;
  const sphereId = `${uid}-sphere`;
  const hLineId = `${uid}-hline`;
  const vLineId = `${uid}-vline`;
  const cornerGlowId = `${uid}-corner`;

  return (
    <div
      className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-background ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id={auraId} cx="50%" cy="50%" r="48%">
            <stop
              offset="0%"
              style={{
                stopColor: "rgb(var(--lp-glow-bright-rgb))",
                stopOpacity: "var(--lp-glow-alpha-lg)",
              }}
            />
            <stop
              offset="45%"
              style={{
                stopColor: "rgb(var(--lp-glow-rgb))",
                stopOpacity: "var(--lp-glow-alpha-md)",
              }}
            />
            <stop offset="100%" style={{ stopColor: "transparent", stopOpacity: 0 }} />
          </radialGradient>

          <radialGradient id={cornerGlowId} cx="16%" cy="94%" r="65%">
            <stop
              offset="0%"
              style={{
                stopColor: "rgb(var(--lp-glow-bright-rgb))",
                stopOpacity: "var(--lp-glow-alpha-lg)",
              }}
            />
            <stop
              offset="52%"
              style={{
                stopColor: "rgb(var(--lp-glow-rgb))",
                stopOpacity: "var(--lp-glow-alpha-sm)",
              }}
            />
            <stop offset="100%" style={{ stopColor: "transparent", stopOpacity: 0 }} />
          </radialGradient>

          <radialGradient id={sphereId} cx="36%" cy="28%" r="72%">
            <stop offset="0%" style={{ stopColor: "#5EEAD4" }} />
            <stop offset="48%" style={{ stopColor: "var(--primary)" }} />
            <stop offset="100%" style={{ stopColor: "#042F2E" }} />
          </radialGradient>

          <linearGradient id={hLineId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
            <stop offset="35%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.35 }} />
            <stop offset="50%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.65 }} />
            <stop offset="65%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.35 }} />
            <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
          </linearGradient>

          <linearGradient id={vLineId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
            <stop offset="35%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.35 }} />
            <stop offset="50%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.65 }} />
            <stop offset="65%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.35 }} />
            <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
          </linearGradient>
        </defs>

        {/* Ambient base & corner bloom */}
        <rect width="360" height="360" fill={`url(#${cornerGlowId})`} />
        <rect width="360" height="360" fill={`url(#${auraId})`} />

        {/* Crosshairs */}
        <line x1="20" y1="180" x2="340" y2="180" stroke={`url(#${hLineId})`} strokeWidth="1" />
        <line x1="180" y1="20" x2="180" y2="340" stroke={`url(#${vLineId})`} strokeWidth="1" />

        {/* Concentric orbital rings */}
        <circle
          cx="180"
          cy="180"
          r="66"
          fill="none"
          stroke="rgb(var(--lp-glow-bright-rgb))"
          strokeOpacity="0.32"
          strokeWidth="1"
        />
        <circle
          cx="180"
          cy="180"
          r="102"
          fill="none"
          stroke="rgb(var(--lp-glow-rgb))"
          strokeOpacity="0.22"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <circle
          cx="180"
          cy="180"
          r="138"
          fill="none"
          stroke="rgb(var(--lp-glow-rgb))"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Small data nodes along the crosshair axis */}
        <circle cx="114" cy="180" r="2.5" fill="rgb(var(--lp-glow-bright-rgb))" opacity="0.65" />
        <circle cx="246" cy="180" r="2.5" fill="rgb(var(--lp-glow-bright-rgb))" opacity="0.65" />
        <circle cx="180" cy="78" r="2.5" fill="rgb(var(--lp-glow-bright-rgb))" opacity="0.55" />
        <circle cx="180" cy="282" r="2.5" fill="rgb(var(--lp-glow-bright-rgb))" opacity="0.55" />

        {/* Soft luminous center orb */}
        <circle cx="180" cy="180" r="42" fill={`url(#${sphereId})`} />
        <circle
          cx="180"
          cy="180"
          r="42"
          fill="none"
          stroke="rgb(255 255 255 / 0.28)"
          strokeWidth="1"
        />
      </svg>

      {/* Crisp brand icon centered on top of the SVG orb */}
      <ShieldCheck className="relative z-10 size-9 text-white drop-shadow-sm" strokeWidth={1.9} />
    </div>
  );
}

/**
 * Dramatic horizontal sweeping light ribbons behind the Final CTA floating frame.
 */
export function LeadPilotCtaHorizonSvg() {
  const uid = useId().replace(/:/g, "");
  const beamId = `${uid}-beam`;
  const strokeId = `${uid}-stroke`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 360"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[280px] w-full sm:h-[340px]"
    >
      <defs>
        <linearGradient id={beamId} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
          <stop
            offset="26%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-md)",
            }}
          />
          <stop
            offset="50%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-lg)",
            }}
          />
          <stop
            offset="74%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-md)",
            }}
          />
          <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-rgb))", stopOpacity: 0 }} />
        </linearGradient>

        <linearGradient id={strokeId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
          <stop offset="35%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.45 }} />
          <stop offset="50%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.72 }} />
          <stop offset="65%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.45 }} />
          <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
        </linearGradient>

        <filter id={`${uid}-blur`} x="-10%" y="-40%" width="120%" height="180%">
          <feGaussianBlur stdDeviation="24" />
        </filter>
      </defs>

      {/* Blurred sweeping teal light ribbon */}
      <path
        d="M -60 220 C 320 90, 560 290, 920 170 C 1140 100, 1300 220, 1500 165 L 1500 265 C 1280 315, 1120 205, 880 260 C 560 335, 320 190, -60 295 Z"
        fill={`url(#${beamId})`}
        filter={`url(#${uid}-blur)`}
      />

      {/* Crisp thin horizon curves */}
      <path
        d="M -20 218 Q 360 118 720 200 T 1460 182"
        fill="none"
        stroke={`url(#${strokeId})`}
        strokeWidth="1.2"
        opacity="0.6"
      />
      <path
        d="M -20 250 Q 420 176 740 236 T 1460 222"
        fill="none"
        stroke={`url(#${strokeId})`}
        strokeWidth="0.9"
        opacity="0.35"
      />
    </svg>
  );
}

/**
 * Subtle curved ambient glow rising behind the bottom edge of the footer.
 */
export function LeadPilotFooterGlowSvg() {
  const uid = useId().replace(/:/g, "");
  const gradId = `${uid}-fgrad`;
  const arcId = `${uid}-farc`;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[180px] w-full"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="115%" r="60%">
          <stop
            offset="0%"
            style={{
              stopColor: "rgb(var(--lp-glow-bright-rgb))",
              stopOpacity: "var(--lp-glow-alpha-lg)",
            }}
          />
          <stop
            offset="55%"
            style={{
              stopColor: "rgb(var(--lp-glow-rgb))",
              stopOpacity: "var(--lp-glow-alpha-sm)",
            }}
          />
          <stop offset="100%" style={{ stopColor: "transparent", stopOpacity: 0 }} />
        </radialGradient>

        <linearGradient id={arcId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
          <stop offset="50%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0.35 }} />
          <stop offset="100%" style={{ stopColor: "rgb(var(--lp-glow-bright-rgb))", stopOpacity: 0 }} />
        </linearGradient>
      </defs>

      <rect width="1440" height="220" fill={`url(#${gradId})`} />
      <path
        d="M 120 220 Q 720 45 1320 220"
        fill="none"
        stroke={`url(#${arcId})`}
        strokeWidth="1"
        opacity="0.55"
      />
    </svg>
  );
}
