import { Target, Building2, Cpu, FlaskRound } from 'lucide-react';

export default function CompanyProfile() {
  const products = [
    {
      icon: Cpu,
      name: 'Detonex',
      desc: 'Physics-complete explosives & propellants design platform (BKW EOS, internal ballistics, stabiliser kinetics, Gurney analysis)',
      status: 'Commercial',
    },
    {
      icon: Building2,
      name: 'DGQA Platform',
      desc: 'Compliance intelligence and lot-tracking system for defence quality assurance',
      status: 'Concept stage, pilot partnerships open',
    },
    {
      icon: FlaskRound,
      name: 'Virtual Chemistry Lab',
      desc: 'AI-powered research tool for defence chemistry teams',
      status: 'Pre-commercial',
    },
  ];

  return (
    <div className="print-page">
      {/* Header */}
      <div className="mb-10 pb-6 border-b-2 border-accent">
        <h1 className="text-4xl font-black text-primary mb-3 tracking-tight">
          VALYRIS SYSTEMS
        </h1>
        <p className="text-xl font-bold text-primary leading-relaxed">
          Give India's defence scientists tools that match their ambition. Sovereign software that ends India's reliance on foreign tools — defence first, and now research too.
        </p>
      </div>

      {/* Founding Context */}
      <div className="mb-10">
        <h2 className="text-xl font-black text-primary mb-4 tracking-tight flex items-center gap-2">
          <Target className="w-6 h-6 text-accent" />
          FOUNDING CONTEXT
        </h2>
        <p className="text-[15px] text-primary leading-relaxed mb-3">
          Valyris Systems was founded to address a critical gap: India's defence scientists have world-class knowledge but are forced to depend on foreign simulation tools — tools that are expensive, internet-dependent, export-controlled, and opaque.
        </p>
        <p className="text-[15px] text-primary leading-relaxed font-semibold">
          We are building the indigenous alternative.
        </p>
      </div>

      {/* DIAT Affiliation */}
      <div className="mb-10 bg-accent/10 border-l-4 border-accent p-6">
        <h3 className="text-base font-black text-primary mb-2 tracking-tight">
          DIAT AFFILIATION
        </h3>
        <p className="text-[15px] text-primary leading-relaxed">
          Technology developed in collaboration with the Defence Institute of Advanced Technology (DIAT), Pune — India's premier defence science institution.
        </p>
      </div>

      {/* Product Portfolio */}
      <div className="mb-10">
        <h2 className="text-xl font-black text-primary mb-5 tracking-tight">
          PRODUCT PORTFOLIO
        </h2>
        <div className="space-y-4">
          {products.map((product, idx) => {
            const Icon = product.icon;
            return (
              <div key={idx} className="border-2 border-primary p-5 rounded">
                <div className="flex items-start gap-3 mb-2">
                  <Icon className="w-6 h-6 text-accent flex-shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-baseline gap-3 mb-2">
                      <h3 className="text-lg font-black text-primary tracking-tight">
                        {product.name}
                      </h3>
                      <span className="text-xs font-bold text-accent uppercase tracking-wide">
                        {product.status}
                      </span>
                    </div>
                    <p className="text-[15px] text-primary leading-relaxed">
                      {product.desc}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Atmanirbhar Bharat */}
      <div className="mb-10 bg-primary text-white p-6 rounded">
        <h2 className="text-lg font-black mb-3 tracking-tight text-accent">
          ATMANIRBHAR BHARAT ALIGNMENT
        </h2>
        <p className="text-base leading-relaxed">
          Detonex directly supports the Atmanirbhar Bharat initiative in the defence sector — replacing imported simulation software with an Indian-built, Indian-owned, Indian-auditable alternative.
        </p>
      </div>

      {/* Contact Block */}
      <div className="bg-accent/10 border-2 border-accent p-6 rounded">
        <div className="text-center">
          <div className="flex items-center justify-center gap-4 text-base font-black text-primary mb-2 flex-wrap">
            <span>valyrissystems@gmail.com</span>
            <span className="text-accent">|</span>
            <span>Mrudul Jadhav: 8378086441</span>
            <span className="text-accent">|</span>
            <span>Chetan Bhongale: 9011852526</span>
          </div>
          <p className="text-sm font-bold text-primary/70 mt-3">
            Authorised personnel only — Confidential
          </p>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-12 left-12 right-12 pt-4 border-t border-accent">
        <div className="flex items-center justify-between text-sm">
          <div className="text-primary font-semibold">
            Valyris Systems — Company Profile
          </div>
          <div className="text-primary/70 font-medium">
            Confidential — DGQA Seminar, Pune, 31 July 2026
          </div>
        </div>
      </div>
    </div>
  );
}
