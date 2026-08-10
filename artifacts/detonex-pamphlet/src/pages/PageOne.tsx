import { LogoMark } from '@/components/pamphlet/LogoMark';
import { StripeDivider } from '@/components/pamphlet/StripeDivider';
import { FeatureCard } from '@/components/pamphlet/FeatureCard';
import { SectionLabel, Stat, PlatformChip, PageFooter, MediaFrame } from '@/components/pamphlet/PamphletBits';
import inputScreenshot from '@assets/detonex-input-screen.png';
import { HERO, INTRO_PARAGRAPH, FEATURES, SOVEREIGN_SECTION, INTERFACE_SECTION } from '@/data/pamphlet-content';

export function PageOne() {
  return (
    <div className="print-page flex flex-col" data-testid="page-pamphlet-one">
      {/* Brand bar */}
      <div className="flex items-center px-10 pt-6 pb-3">
        <div className="flex items-center gap-2.5">
          <LogoMark variant="valyris" size={26} />
          <span className="text-[12.5px] font-black tracking-[0.14em] text-primary">
            VALYRIS SYSTEMS
          </span>
        </div>
      </div>
      <StripeDivider />

      {/* Hero */}
      <div className="bg-primary px-10 py-6">
        <div className="flex items-center justify-between gap-4">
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
          <span className="text-[10px] font-bold tracking-[0.1em] text-white/60 uppercase text-right shrink-0 max-w-[150px]">
            Formulation, Ballistics &amp; Simulation Platform
          </span>
        </div>
        <p className="text-white/85 text-[12.5px] leading-relaxed mt-3 max-w-[600px]">
          {HERO.description}
        </p>

        <div className="flex gap-7 mt-3">
          {HERO.stats.map((s) => (
            <Stat key={s.label} value={s.value} label={s.label} />
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5 mt-3">
          {HERO.platforms.map((p) => (
            <PlatformChip key={p}>{p}</PlatformChip>
          ))}
        </div>
      </div>
      <StripeDivider />

      {/* Body */}
      <div className="px-10 pt-4 flex-1 flex flex-col min-h-0">
        <p className="text-[12px] text-foreground leading-normal">{INTRO_PARAGRAPH}</p>

        <div className="mt-4">
          <SectionLabel>Capability Overview</SectionLabel>
          <div className="grid grid-cols-2 gap-1 mt-2">
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} title={f.title} description={f.description} />
            ))}
          </div>
        </div>

        <div className="mt-1.5">
          <SectionLabel>{SOVEREIGN_SECTION.title}</SectionLabel>
          <div className="grid grid-cols-[1fr_180px] gap-2 mt-1">
            <p className="text-[9.5px] text-foreground leading-snug">
              {SOVEREIGN_SECTION.body}{' '}
              <span className="font-bold text-primary">{SOVEREIGN_SECTION.boldNote}</span>
            </p>

            <div
              className="flex flex-col justify-center bg-accent/10 border-2 border-accent px-2 py-0.5"
              data-testid="callout-sovereign"
            >
              <h4 className="text-[9px] font-black text-primary leading-snug uppercase">
                {SOVEREIGN_SECTION.callout.title}
              </h4>
              <p className="text-[8.5px] text-foreground/80 leading-snug">
                {SOVEREIGN_SECTION.callout.body}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-1.5">
          <SectionLabel>{INTERFACE_SECTION.title}</SectionLabel>
          <div className="mt-1.5">
            <MediaFrame
              src={inputScreenshot}
              alt={INTERFACE_SECTION.alt}
              height={210}
              testId="img-screenshot-input"
              fitWidth
            />
            <p className="text-[10px] text-muted-foreground text-center mt-1 italic">
              {INTERFACE_SECTION.caption}
            </p>
          </div>
        </div>
      </div>

      <PageFooter page={1} />
    </div>
  );
}
