import { LogoMark } from '@/components/pamphlet/LogoMark';
import { StripeDivider } from '@/components/pamphlet/StripeDivider';
import { SectionLabel, PageFooter, MediaFrame } from '@/components/pamphlet/PamphletBits';
import { Mail, Phone, MapPin } from 'lucide-react';
import resultsScreenshot from '@assets/detonex-results-screen.png';
import burnProfileChart from '@assets/detonex-burn-profile-chart.png';
import burnRateChart from '@assets/detonex-burn-rate-chart.png';
import {
  RESULTS_SECTION,
  CHARTS_SECTION,
  ACCURACY_CALLOUT,
  SPECS,
  ADVANTAGES,
  COMPOSITION_OPTIMIZER_CALLOUT,
  CONTACT,
} from '@/data/pamphlet-content';

export function PageTwo() {
  return (
    <div className="print-page flex flex-col" data-testid="page-pamphlet-two">
      {/* Header repeat */}
      <div className="flex items-center justify-between px-10 pt-5 pb-2.5">
        <div className="flex items-center gap-2">
          <LogoMark variant="detonex" size={22} />
          <span className="text-[12.5px] font-black tracking-tight text-primary">DETONEX</span>
          <span className="text-[10.5px] text-muted-foreground font-medium">
            &mdash; Technical Overview
          </span>
        </div>
        <span className="text-[10px] font-bold tracking-[0.1em] text-muted-foreground uppercase">
          Valyris Systems
        </span>
      </div>
      <StripeDivider height={4} />

      <div className="px-10 pt-3 flex-1 flex flex-col min-h-0">
        {/* Results screenshot */}
        <SectionLabel>{RESULTS_SECTION.title}</SectionLabel>
        <div className="mt-2.5">
          <MediaFrame
            src={resultsScreenshot}
            alt={RESULTS_SECTION.alt}
            height={210}
            testId="img-screenshot-results"
            fitWidth
          />
        </div>

        {/* Charts */}
        <div className="mt-3">
          <SectionLabel>{CHARTS_SECTION.title}</SectionLabel>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <div>
              <MediaFrame
                src={burnProfileChart}
                alt={CHARTS_SECTION.charts[0].alt}
                height={150}
                testId="img-chart-burn-profile"
              />
              <p className="text-[9.5px] text-muted-foreground text-center mt-1 italic">
                {CHARTS_SECTION.charts[0].caption}
              </p>
            </div>
            <div>
              <MediaFrame
                src={burnRateChart}
                alt={CHARTS_SECTION.charts[1].alt}
                height={150}
                testId="img-chart-burn-rate"
              />
              <p className="text-[9.5px] text-muted-foreground text-center mt-1 italic">
                {CHARTS_SECTION.charts[1].caption}
              </p>
            </div>
          </div>
        </div>

        {/* Accuracy callout + specs */}
        <div className="grid grid-cols-2 gap-3 mt-2.5">
          <div className="bg-accent/10 border-2 border-accent p-3 flex flex-col justify-center">
            <p className="text-[10px] font-black text-primary tracking-wide uppercase">
              {ACCURACY_CALLOUT.label}
            </p>
            <p className="text-[11.5px] text-primary leading-snug mt-1">{ACCURACY_CALLOUT.body}</p>
          </div>
          <div className="border border-border p-3">
            <table className="w-full text-[10px]">
              <tbody>
                {SPECS.map(([label, value]) => (
                  <tr key={label} className="align-top">
                    <td className="pr-2 py-0.5 font-bold text-primary whitespace-nowrap">
                      {label}
                    </td>
                    <td className="py-0.5 text-muted-foreground leading-snug">{value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Advantages band */}
        <div className="bg-primary p-3 mt-3">
          <p className="text-accent text-[10.5px] font-black tracking-[0.12em] uppercase mb-2.5">
            Why DETONEX
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {ADVANTAGES.map((a) => (
              <div key={a.title} className="flex items-start gap-2">
                <span className="mt-[3px] h-2 w-2 rotate-45 bg-accent shrink-0" aria-hidden="true" />
                <div>
                  <h4 className="text-[11px] font-bold text-white leading-snug">{a.title}</h4>
                  <p className="text-[10px] text-white/75 leading-snug mt-0.5">{a.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Highlighted callout — Composition Optimizer */}
          <div
            className="flex items-start gap-2.5 bg-accent/15 border-2 border-accent px-3 py-1.5 mt-2.5"
            data-testid="callout-composition-optimizer"
          >
            <span className="mt-[3px] h-2.5 w-2.5 rotate-45 bg-accent shrink-0" aria-hidden="true" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[11px] font-black text-accent leading-snug">
                  {COMPOSITION_OPTIMIZER_CALLOUT.title}
                </h4>
                <span className="text-[8px] font-black uppercase tracking-wide text-primary bg-accent px-1.5 py-[1px]">
                  {COMPOSITION_OPTIMIZER_CALLOUT.badge}
                </span>
              </div>
              <p className="text-[10px] text-white/85 leading-snug mt-0.5">
                {COMPOSITION_OPTIMIZER_CALLOUT.body}
              </p>
            </div>
          </div>
        </div>

        {/* Contact */}
        <div className="mt-3">
          <SectionLabel>Contact Us</SectionLabel>
          <div className="border-2 border-primary p-2.5 mt-2 flex flex-col gap-1.5">
            <div className="flex items-center gap-2" data-testid="text-contact-address">
              <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
              <span className="text-[10.5px] text-primary leading-snug">{CONTACT.address}</span>
            </div>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2" data-testid="text-contact-email">
                <Mail className="w-3.5 h-3.5 text-accent shrink-0" />
                <span className="text-[11px] font-bold text-primary">{CONTACT.email}</span>
              </div>
              {CONTACT.contacts.map((c) => (
                <div
                  key={c.name}
                  className="flex items-center gap-2"
                  data-testid={`text-contact-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                >
                  <Phone className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span className="text-[11px] text-primary">
                    <span className="font-bold">{c.name}</span> &mdash; {c.phone}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <PageFooter page={2} />
    </div>
  );
}
