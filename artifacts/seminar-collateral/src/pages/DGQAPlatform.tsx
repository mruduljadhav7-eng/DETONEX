import { Database, FileCheck, Calendar, AlertTriangle, FlaskConical, FileText, Server, Shield, Users } from 'lucide-react';

export default function DGQAPlatform() {
  const modules = [
    { icon: Database, title: 'Lot Tracking', desc: 'Full digital chain-of-custody from manufacture through storage to deployment' },
    { icon: FileCheck, title: 'Batch Quality Records', desc: 'Structured QA records linked to acceptance test data and lot identifiers' },
    { icon: Calendar, title: 'Inspection Scheduling', desc: 'Automated scheduling of periodic stability tests based on storage climate zone' },
    { icon: AlertTriangle, title: 'Non-Conformance Management', desc: 'Flag, escalate, and resolve out-of-specification events with full audit trail' },
    { icon: FlaskConical, title: 'Stabiliser Monitoring', desc: 'Integration with Detonex shelf-life engine for real-time degradation risk alerts' },
    { icon: FileText, title: 'Regulatory Compliance', desc: 'Auto-generate DGQA-format compliance documentation from live records' },
  ];

  const architecturePillars = [
    {
      icon: Shield,
      title: 'Offline-First / Airgapped',
      desc: 'Full functionality without internet. Deployed on your infrastructure. No data leaves your network. Designed from day one for classified environments.',
    },
    {
      icon: Server,
      title: 'Detonex Integration',
      desc: 'Directly consumes Detonex simulation outputs — stabiliser test results, shelf-life predictions, and formulation reports auto-populate compliance records.',
    },
    {
      icon: Users,
      title: 'Role-Based Access',
      desc: 'DGQA officer, depot manager, factory QC, and audit roles with granular permissions. Full access logs for accountability.',
    },
  ];

  return (
    <>
      {/* Page 1: Problem + Six-Module Overview */}
      <div className="print-page">
        {/* Header */}
        <div className="mb-8 pb-4 border-b-2 border-accent">
          <h1 className="text-3xl font-black text-primary mb-2 tracking-tight">
            DGQA COMPLIANCE INTELLIGENCE PLATFORM
          </h1>
          <p className="text-base text-muted-foreground font-semibold">
            From paper-based quality records to intelligent compliance intelligence
          </p>
        </div>

        {/* Problem Statement */}
        <div className="mb-8">
          <h2 className="text-xl font-black text-primary mb-4 tracking-tight">
            THE PROBLEM
          </h2>
          <p className="text-[15px] text-primary leading-relaxed">
            India's defence quality assurance today relies on paper-based lot records, manual inspection logs, and disconnected filing systems across depots, factories, and field units. DGQA officers spend significant time reconstructing batch histories during investigations. There is no unified platform to track lot provenance, flag anomalies in stabiliser degradation, or generate compliance documentation automatically.
          </p>
        </div>

        {/* Pitch Line */}
        <div className="mb-10 bg-primary text-white p-6 rounded">
          <p className="text-xl font-black leading-relaxed text-accent text-center">
            If Detonex is the formulation brain, the DGQA Platform is the compliance spine.
          </p>
        </div>

        {/* Six Module Overview */}
        <div className="mb-8">
          <h2 className="text-xl font-black text-primary mb-5 tracking-tight">
            SIX-MODULE ARCHITECTURE
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {modules.map((module, idx) => {
              const Icon = module.icon;
              return (
                <div key={idx} className="border-2 border-primary p-5 rounded">
                  <div className="flex items-start gap-3 mb-2">
                    <Icon className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                    <h3 className="text-base font-black text-primary tracking-tight leading-tight">
                      {module.title}
                    </h3>
                  </div>
                  <p className="text-sm text-primary leading-relaxed">
                    {module.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-12 left-12 right-12 pt-4 border-t border-accent">
          <div className="flex items-center justify-between text-sm">
            <div className="text-primary font-semibold">
              Page 1 of 2
            </div>
            <div className="text-primary/70 font-medium">
              Confidential — DGQA Seminar, Pune, 31 July 2026
            </div>
          </div>
        </div>
      </div>

      {/* Page 2: Architecture + CTA */}
      <div className="print-page">
        {/* Header */}
        <div className="mb-8 pb-4 border-b-2 border-accent">
          <h1 className="text-3xl font-black text-primary mb-2 tracking-tight">
            DGQA COMPLIANCE INTELLIGENCE PLATFORM
          </h1>
          <p className="text-base text-muted-foreground font-semibold">
            Architecture & Deployment Model
          </p>
        </div>

        {/* Architecture Pillars */}
        <div className="mb-10">
          <h2 className="text-xl font-black text-primary mb-5 tracking-tight">
            ARCHITECTURE & DEPLOYMENT
          </h2>
          <div className="space-y-5">
            {architecturePillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div key={idx} className="border-l-4 border-accent bg-muted/20 p-5">
                  <div className="flex items-start gap-3 mb-2">
                    <Icon className="w-6 h-6 text-accent flex-shrink-0" />
                    <h3 className="text-lg font-black text-primary tracking-tight">
                      {pillar.title}
                    </h3>
                  </div>
                  <p className="text-[15px] text-primary leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Technical Note */}
        <div className="mb-10 bg-muted/30 border-2 border-primary/20 p-5 rounded">
          <h3 className="text-base font-black text-primary mb-2 tracking-tight">
            TECHNICAL NOTE
          </h3>
          <p className="text-[15px] text-primary leading-relaxed">
            Platform runs on standard Linux server infrastructure (1 rack unit). No cloud dependencies. Supports air-gapped classified networks. Export-compliant under Indian law.
          </p>
        </div>

        {/* Call to Action */}
        <div className="bg-primary text-white p-8 rounded">
          <h2 className="text-xl font-black mb-4 text-accent tracking-tight">
            EARLY-ACCESS PILOT PROGRAMME
          </h2>
          <p className="text-base leading-relaxed mb-4">
            Contact us for an early-access discussion. We are looking for 2–3 DGQA establishments to participate in a pilot programme before end-2026.
          </p>
          <div className="flex items-center gap-4 text-base font-bold flex-wrap">
            <span className="text-accent">valyrissystems@gmail.com</span>
            <span className="text-white/60">|</span>
            <span className="text-accent">Mrudul Jadhav: 8378086441</span>
            <span className="text-white/60">|</span>
            <span className="text-accent">Chetan Bhongale: 9011852526</span>
          </div>
        </div>

        {/* Footer */}
        <div className="absolute bottom-12 left-12 right-12 pt-4 border-t border-accent">
          <div className="flex items-center justify-between text-sm">
            <div className="text-primary font-semibold">
              Page 2 of 2
            </div>
            <div className="text-primary/70 font-medium">
              Confidential — DGQA Seminar, Pune, 31 July 2026
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
