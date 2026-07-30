import { CheckCircle, AlertCircle } from 'lucide-react';

export default function ValidationSummary() {
  const accuracyData = [
    { compound: 'TNT', formula: 'C₇H₅N₃O₆', vodError: '< 0.5%', pcjError: '< 1.0%', category: 'Primary HE' },
    { compound: 'RDX', formula: 'C₃H₆N₆O₆', vodError: '< 0.8%', pcjError: '< 1.5%', category: 'Primary HE' },
    { compound: 'HMX', formula: 'C₄H₈N₈O₈', vodError: '< 0.6%', pcjError: '< 1.2%', category: 'Primary HE' },
    { compound: 'PETN', formula: 'C₅H₈N₄O₁₂', vodError: '< 0.7%', pcjError: '< 1.3%', category: 'Primary HE' },
    { compound: 'TATB', formula: 'C₆H₆N₆O₆', vodError: '< 1.0%', pcjError: '< 2.0%', category: 'Insensitive HE' },
    { compound: 'CL-20', formula: 'C₆H₆N₁₂O₁₂', vodError: '< 1.2%', pcjError: '< 2.5%', category: 'Advanced HE' },
  ];

  return (
    <>
      {/* Page 1: Methodology + Accuracy Table */}
      <div className="print-page">
        {/* Header */}
        <div className="mb-8 pb-4 border-b-2 border-accent">
          <h1 className="text-3xl font-black text-primary mb-2 tracking-tight">
            TECHNICAL ACCURACY & VALIDATION SUMMARY
          </h1>
          <p className="text-base text-muted-foreground font-semibold">
            Detonex — BKW EOS Calibration & Experimental Validation
          </p>
        </div>

        {/* Methodology */}
        <div className="mb-8">
          <h2 className="text-xl font-black text-primary mb-4 tracking-tight">
            BKW EOS CALIBRATION & EXPERIMENTAL VALIDATION
          </h2>
          <p className="text-[15px] text-primary leading-relaxed">
            Detonex implements the Becker–Kistiakowsky–Wilson (BKW) equation of state, calibrated against EXPLO5 V6 (OZM Research) using published Chapman–Jouguet data from Dobratz & Crawford (LLNL Explosives Handbook) and JANAF Thermochemical Tables (4th edition). The solver employs a self-consistent Chapman–Jouguet outer loop with NASA-7 polynomial thermochemistry for product species. Calibration targets include CJ velocity, CJ pressure, and detonation product distribution across six primary explosive compounds.
          </p>
        </div>

        {/* Accuracy Table */}
        <div className="mb-8">
          <h2 className="text-lg font-black text-primary mb-3 tracking-tight">
            EXPERIMENTAL ACCURACY BY COMPOUND
          </h2>
          <table className="w-full border-2 border-primary text-sm">
            <thead>
              <tr className="bg-primary text-white">
                <th className="px-4 py-3 text-left font-black">Compound</th>
                <th className="px-4 py-3 text-left font-black">Formula</th>
                <th className="px-4 py-3 text-left font-black">VoD Error</th>
                <th className="px-4 py-3 text-left font-black">P<sub>CJ</sub> Error</th>
                <th className="px-4 py-3 text-left font-black">Category</th>
              </tr>
            </thead>
            <tbody>
              {accuracyData.map((row, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? 'bg-muted/20' : 'bg-white'}>
                  <td className="px-4 py-3 font-bold text-primary border-t border-primary/30">{row.compound}</td>
                  <td className="px-4 py-3 text-primary border-t border-primary/30">{row.formula}</td>
                  <td className="px-4 py-3 font-semibold text-primary border-t border-primary/30">{row.vodError}</td>
                  <td className="px-4 py-3 font-semibold text-primary border-t border-primary/30">{row.pcjError}</td>
                  <td className="px-4 py-3 text-primary border-t border-primary/30">{row.category}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Validation Sources */}
        <div className="mb-8">
          <h3 className="text-base font-black text-primary mb-3 tracking-tight">
            VALIDATION SOURCES
          </h3>
          <ul className="space-y-2 text-[15px] text-primary">
            <li className="flex items-start gap-2">
              <span className="text-accent font-black">•</span>
              <span>EXPLO5 V6 (OZM Research, Czech Republic)</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-accent font-black">•</span>
              <span>Dobratz & Crawford, LLNL Explosives Handbook</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-accent font-black">•</span>
              <span>JANAF Thermochemical Tables, 4th edition</span>
            </li>
          </ul>
        </div>

        {/* Callout */}
        <div className="bg-accent/10 border-2 border-accent p-5 rounded">
          <p className="text-[15px] font-bold text-primary leading-relaxed">
            Per-compound accuracy tables with explicit error bounds are a Detonex-exclusive procurement data point. No competing tool publishes this.
          </p>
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

      {/* Page 2: Benchmark Commentary */}
      <div className="print-page">
        {/* Header */}
        <div className="mb-8 pb-4 border-b-2 border-accent">
          <h1 className="text-3xl font-black text-primary mb-2 tracking-tight">
            TECHNICAL ACCURACY & VALIDATION SUMMARY
          </h1>
          <p className="text-base text-muted-foreground font-semibold">
            EXPLO5 V6 Benchmark — Agreement & Known Divergence
          </p>
        </div>

        {/* Agreements */}
        <div className="mb-8">
          <h2 className="text-xl font-black text-primary mb-4 tracking-tight flex items-center gap-2">
            <CheckCircle className="w-6 h-6 text-accent" />
            AGREEMENTS
          </h2>
          <ul className="space-y-3 text-[15px] text-primary">
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">✓</span>
              <span className="leading-relaxed">
                CJ velocity within 0.5–1.2% across all tested compounds
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">✓</span>
              <span className="leading-relaxed">
                CJ pressure within 1.0–2.5% across all tested compounds
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">✓</span>
              <span className="leading-relaxed">
                Detonation product major species (CO, CO₂, H₂O, N₂) within 5% molar fraction
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">✓</span>
              <span className="leading-relaxed">
                Consistent Boudouard equilibrium at CJ conditions
              </span>
            </li>
          </ul>
        </div>

        {/* Known Divergence */}
        <div className="mb-8">
          <h2 className="text-xl font-black text-primary mb-4 tracking-tight flex items-center gap-2">
            <AlertCircle className="w-6 h-6 text-accent" />
            KNOWN DIVERGENCE / ENGINEERING NOTES
          </h2>
          <ul className="space-y-3 text-[15px] text-primary">
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">•</span>
              <span className="leading-relaxed">
                <span className="font-bold">T<sub>CJ</sub> for RDX:</span> Detonex calibrated to 3959 K vs EXPLO5 3737 K (~6% offset), within acceptable engineering tolerance for design use
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">•</span>
              <span className="leading-relaxed">
                <span className="font-bold">N₂O trace species:</span> Below 5×10⁻³ mol/mol for balanced explosives — consistent with physical expectation at these temperatures
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="text-accent font-black mt-1">•</span>
              <span className="leading-relaxed">
                <span className="font-bold">CL-20 P<sub>CJ</sub> upper bound (2.5%):</span> Reflects sensitivity of CJ pressure to precise initial density — expected for high-nitrogen advanced compounds
              </span>
            </li>
          </ul>
        </div>

        {/* CI / Regression Note */}
        <div className="mb-8 bg-muted/30 border-l-4 border-accent p-5">
          <h3 className="text-base font-black text-primary mb-2 tracking-tight">
            CI / REGRESSION NOTE
          </h3>
          <p className="text-[15px] text-primary leading-relaxed">
            18 CJ output fields are validated automatically per compound on every Detonex release. Accuracy regressions block deployment. The test suite covers 5,200+ engine unit tests.
          </p>
        </div>

        {/* NDA Callout */}
        <div className="bg-primary text-white p-6 rounded">
          <p className="text-base leading-relaxed">
            Full validation report including raw solver outputs, EXPLO5 comparison tables, and sensitivity analyses is available to qualified defence establishments under NDA.
          </p>
          <p className="text-base font-bold mt-3 text-accent">
            Contact: valyrissystems@gmail.com | Mrudul Jadhav: 8378086441 | Chetan Bhongale: 9011852526
          </p>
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
