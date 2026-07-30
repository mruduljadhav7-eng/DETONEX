import { Check } from 'lucide-react';

export default function CapabilitySheet() {
  return (
    <div className="print-page">
      {/* Header */}
      <div className="mb-8 pb-6 border-b-2 border-accent">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-4xl font-black text-primary mb-2 tracking-tight">
              DETONEX
            </h1>
            <p className="text-2xl font-bold text-primary">
              India's First Physics-Complete Explosives Design Platform
            </p>
            <p className="text-lg text-muted-foreground mt-2 font-semibold">
              Sovereign. Offline. Export-compliant.
            </p>
          </div>
          <div className="w-16 h-16 border-2 border-accent flex items-center justify-center bg-muted/30">
            <span className="text-xs font-bold text-center leading-tight text-primary">
              valyris.in
            </span>
          </div>
        </div>
      </div>

      {/* Accuracy Claim - Prominent */}
      <div className="mb-8 bg-accent/10 border-2 border-accent p-6 rounded">
        <p className="text-lg font-bold text-primary mb-2">
          VALIDATED ACCURACY
        </p>
        <p className="text-base text-primary leading-relaxed">
          CJ velocity within <span className="font-black">±1.2%</span> of published experimental data across TNT, RDX, HMX, PETN, TATB, and CL-20
        </p>
      </div>

      {/* Four Capability Modules */}
      <div className="mb-8">
        <h2 className="text-xl font-black text-primary mb-4 tracking-tight">
          CAPABILITY MODULES
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="border-2 border-primary p-5">
            <h3 className="text-base font-black text-primary mb-2 flex items-center gap-2">
              <Check className="w-5 h-5 text-accent" />
              Explosives Design
            </h3>
            <p className="text-sm text-primary leading-relaxed">
              BKW EOS, CJ state, VoD, P<sub>CJ</sub>, detonation products
            </p>
          </div>

          <div className="border-2 border-primary p-5">
            <h3 className="text-base font-black text-primary mb-2 flex items-center gap-2">
              <Check className="w-5 h-5 text-accent" />
              Propellant Ballistics
            </h3>
            <p className="text-sm text-primary leading-relaxed">
              Internal ballistics, I<sub>sp</sub>, burn rate, chamber pressure curves
            </p>
          </div>

          <div className="border-2 border-primary p-5">
            <h3 className="text-base font-black text-primary mb-2 flex items-center gap-2">
              <Check className="w-5 h-5 text-accent" />
              Stability & Shelf-Life
            </h3>
            <p className="text-sm text-primary leading-relaxed">
              Stabiliser kinetics, climate zones, storage predictions
            </p>
          </div>

          <div className="border-2 border-primary p-5">
            <h3 className="text-base font-black text-primary mb-2 flex items-center gap-2">
              <Check className="w-5 h-5 text-accent" />
              Gurney & Fragmentation
            </h3>
            <p className="text-sm text-primary leading-relaxed">
              Fragment velocity, spray patterns, liner analysis
            </p>
          </div>
        </div>
      </div>

      {/* Why India Needs This */}
      <div className="mb-8 bg-primary text-white p-6 rounded">
        <h2 className="text-lg font-black mb-3 tracking-tight text-accent">
          WHY INDIA NEEDS THIS
        </h2>
        <p className="text-base leading-relaxed">
          No ITAR restrictions. No internet dependency. Fully airgapped. Auditable source. 
          The only physics-complete tool an Indian defence establishment can legally own, 
          operate offline, and audit.
        </p>
      </div>

      {/* Footer */}
      <div className="absolute bottom-12 left-12 right-12 pt-6 border-t border-accent">
        <div className="flex items-center justify-between text-sm">
          <div className="flex items-center gap-6 text-primary font-semibold">
            <span>valyrissystems@gmail.com</span>
            <span>Mrudul Jadhav: 8378086441</span>
            <span>Chetan Bhongale: 9011852526</span>
          </div>
          <div className="text-primary/70 font-medium">
            Confidential — DGQA Seminar, Pune, 31 July 2026
          </div>
        </div>
      </div>
    </div>
  );
}
