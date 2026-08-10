import { LogoMark } from '@/components/pamphlet/LogoMark';
import { StripeDivider } from '@/components/pamphlet/StripeDivider';
import { FeatureCard } from '@/components/pamphlet/FeatureCard';
import { SectionLabel, Stat, PlatformChip, PageFooter, MediaFrame } from '@/components/pamphlet/PamphletBits';
import inputScreenshot from '@assets/detonex-input-screen.png';

const FEATURES = [
  {
    title: 'Detonation Chemistry Engine',
    description: 'Kamlet\u2013Jacobs correlations and a BKW equation of state solve detonation velocity, CJ pressure/temperature, and full combustion-product speciation.',
  },
  {
    title: 'JWL Equation-of-State Fit',
    description: 'Automatic JWL parameter fitting with a configurable deviation warning so a bad fit is flagged, not silently accepted.',
  },
  {
    title: 'Interior Ballistics Solver',
    description: 'Chamber pressure, burn rate, and muzzle velocity curves for gun, artillery, and mortar systems.',
  },
  {
    title: 'Rocket & Missile Performance',
    description: 'Specific impulse and nozzle-station performance modelling for solid rocket motors and missile propellants.',
  },
  {
    title: 'Composition Optimizer',
    description: 'Objective-driven search \u2014 e.g. maximise muzzle velocity \u2014 across candidate formulations, compared side by side.',
  },
  {
    title: 'Stability & Shelf-Life',
    description: 'Blended stabiliser kinetics with a labelled per-component breakdown and climate-zone ageing projections.',
  },
  {
    title: 'Gurney & Fragmentation',
    description: 'Gurney velocity for metal-pushing and fragmentation cases, guarded by blend mass-fraction validation.',
  },
  {
    title: 'AI-Assisted Analysis & Reporting',
    description: 'Contextual interpretation of computed results, exported as an audit-ready PDF design report.',
  },
];

const PLATFORMS = ['Small Arms', 'Artillery', 'Mortar', 'Rocket Motor', 'Missile', 'Gas Generator', 'Pyrotechnic'];

export function PageOne() {
  return (
    <div className="print-page flex flex-col" data-testid="page-pamphlet-one">
      {/* Brand bar */}
      <div className="flex items-center justify-between px-10 pt-6 pb-3">
        <div className="flex items-center gap-2.5">
          <LogoMark variant="valyris" size={26} />
          <span className="text-[12.5px] font-black tracking-[0.14em] text-primary">
            VALYRIS SYSTEMS
          </span>
        </div>
        <span className="text-[10px] font-bold tracking-[0.1em] text-muted-foreground uppercase">
          Formulation, Ballistics &amp; Simulation Platform
        </span>
      </div>
      <StripeDivider />

      {/* Hero */}
      <div className="bg-primary px-10 py-6">
        <div className="flex items-center gap-4">
          <LogoMark variant="detonex" size={58} />
          <div>
            <h1 className="text-[38px] leading-none font-black tracking-tight text-white">
              DETONEX
            </h1>
            <p className="text-accent text-[11.5px] font-bold tracking-[0.08em] uppercase mt-1.5">
              Explosives &amp; Propellant Design &middot; Detonics &middot; Interior Ballistics
            </p>
          </div>
        </div>
        <p className="text-white/85 text-[12.5px] leading-relaxed mt-3 max-w-[600px]">
          A unified computational workbench for energetic-materials engineers &mdash; composition,
          thermochemistry, detonics, and interior ballistics in one auditable workflow.
        </p>

        <div className="flex gap-7 mt-3">
          <Stat value="2000+" label="Reactant Library" />
          <Stat value="7" label="Delivery Platforms" />
          <Stat value="5,700+" label="Automated Engine Tests" />
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {PLATFORMS.map((p) => (
            <PlatformChip key={p}>{p}</PlatformChip>
          ))}
        </div>
      </div>
      <StripeDivider />

      {/* Body */}
      <div className="px-10 pt-4 flex-1 flex flex-col min-h-0">
        <p className="text-[12px] text-foreground leading-normal">
          An engineer selects a delivery platform and a design objective, enters a candidate
          composition, and runs the analysis. DETONEX's calibrated chemistry and ballistics
          engines compute detonation and interior-ballistics performance, flag composition or
          convergence problems automatically, and let engineers compare candidates before
          committing to a build &mdash; in place of spreadsheets and manual lookups.
        </p>

        <div className="mt-4">
          <SectionLabel>Capability Overview</SectionLabel>
          <div className="grid grid-cols-2 gap-1 mt-2">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} title={f.title} description={f.description} />
            ))}
          </div>
        </div>

        <div className="mt-1.5">
          <SectionLabel>Full-Lifecycle, Sovereign Design Environment</SectionLabel>
          <div className="grid grid-cols-[1fr_180px] gap-2 mt-1">
            <p className="text-[9.5px] text-foreground leading-snug">
              Composition through ballistics prediction &mdash; Isp, CJ temperature, C*, VoD,
              charge density, particle velocity, TNT equivalence, flame temperature, burn rate,
              oxygen balance &mdash; plus Gurney analysis, JWL fitting, stability prediction, and
              constrained optimization, backed by a large reactant/product database.{' '}
              <span className="font-bold text-primary">35+ metrics, 6 result tabs.</span>
            </p>

            <div
              className="flex flex-col justify-center bg-accent/10 border-2 border-accent px-2 py-0.5"
              data-testid="callout-sovereign"
            >
              <h4 className="text-[9px] font-black text-primary leading-snug uppercase">
                Sovereign by Design
              </h4>
              <p className="text-[8.5px] text-foreground/80 leading-snug">
                Desktop edition: no cloud, no API, no telemetry &mdash; SCIF-grade security.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-1.5">
          <SectionLabel>The Interface &mdash; Composition &amp; Objective Input</SectionLabel>
          <div className="mt-1.5">
            <MediaFrame
              src={inputScreenshot}
              alt="DETONEX input screen in Expert mode showing the Missile platform and an existing composition of RDX, HTPB and Aluminum"
              height={85}
              testId="img-screenshot-input"
              fitWidth
            />
            <p className="text-[10px] text-muted-foreground text-center mt-1 italic">
              Live capture &mdash; Expert mode, Missile platform, RDX/HTPB/Aluminum composition
            </p>
          </div>
        </div>
      </div>

      <PageFooter page={1} />
    </div>
  );
}
