import { Check, X, Minus } from 'lucide-react';

export default function CompetitiveLandscape() {
  const priceData = [
    { name: 'EXPLO5', price: 7.2, max: 75, color: 'bg-primary', label: '≈€8,000/seat (≈₹7.2L)' },
    { name: 'ICT Thermochemical Code', price: 5.0, max: 75, color: 'bg-primary/70', label: '≈$6,000/seat (≈₹5L)' },
    { name: 'CHEETAH (LLNL)', price: 0, max: 75, color: 'bg-destructive', label: 'US Export Controlled', isBlocked: true },
    { name: 'Detonex Academic', price: 4.5, max: 75, color: 'bg-accent', label: '₹4.5L/seat' },
    { name: 'Detonex Enterprise', price: 35, max: 75, color: 'bg-accent', label: '₹35L/programme (up to 10 seats)' },
  ];

  const featureMatrix = [
    { feature: 'Explosives (BKW/CJ)', explo5: true, ict: true, cheetah: true, detonex: true },
    { feature: 'Propellant Ballistics', explo5: false, ict: false, cheetah: false, detonex: true },
    { feature: 'Stabiliser Kinetics', explo5: false, ict: false, cheetah: false, detonex: true },
    { feature: 'Internal Ballistics', explo5: false, ict: false, cheetah: false, detonex: true },
    { feature: 'Gurney/Fragmentation', explo5: false, ict: false, cheetah: false, detonex: true },
    { feature: 'Offline / Airgapped', explo5: true, ict: true, cheetah: true, detonex: true },
    { feature: 'India-accessible', explo5: true, ict: true, cheetah: false, detonex: true },
    { feature: 'Indian sovereign software', explo5: false, ict: false, cheetah: false, detonex: true },
  ];

  return (
    <div className="print-page">
      {/* Header */}
      <div className="mb-8 pb-4 border-b-2 border-accent">
        <h1 className="text-3xl font-black text-primary mb-2 tracking-tight">
          COMPETITIVE LANDSCAPE SNAPSHOT
        </h1>
        <p className="text-base text-muted-foreground font-semibold">
          Explosives Simulation Software — India Market Context
        </p>
      </div>

      {/* Price Comparison */}
      <div className="mb-10">
        <h2 className="text-xl font-black text-primary mb-4 tracking-tight">
          PRICE COMPARISON (₹ LAKHS PER SEAT/PROGRAMME)
        </h2>
        <div className="space-y-3">
          {priceData.map((item, idx) => (
            <div key={idx} className="flex items-center gap-4">
              <div className="w-48 text-sm font-bold text-primary">
                {item.name}
              </div>
              <div className="flex-1 relative h-8 bg-muted/20 border border-primary/20 rounded overflow-hidden">
                {item.isBlocked ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-destructive/20 border-2 border-destructive">
                    <span className="text-xs font-black text-destructive tracking-tight">
                      US EXPORT CONTROLLED
                    </span>
                  </div>
                ) : (
                  <>
                    <div
                      className={`h-full ${item.color} transition-all`}
                      style={{ width: `${(item.price / item.max) * 100}%` }}
                    />
                    <div className="absolute inset-0 flex items-center px-3 text-xs font-bold text-primary">
                      {item.label}
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 text-xs text-muted-foreground font-medium">
          Scale: ₹0 – ₹75L equivalent
        </div>
      </div>

      {/* Physics Coverage Matrix */}
      <div className="mb-8">
        <h2 className="text-xl font-black text-primary mb-4 tracking-tight">
          PHYSICS COVERAGE MATRIX
        </h2>
        <table className="w-full border-2 border-primary text-sm">
          <thead>
            <tr className="bg-primary text-white">
              <th className="px-3 py-3 text-left font-black">Capability</th>
              <th className="px-3 py-3 text-center font-black">EXPLO5</th>
              <th className="px-3 py-3 text-center font-black">ICT</th>
              <th className="px-3 py-3 text-center font-black">CHEETAH</th>
              <th className="px-3 py-3 text-center font-black bg-accent text-primary">Detonex</th>
            </tr>
          </thead>
          <tbody>
            {featureMatrix.map((row, idx) => (
              <tr key={idx} className={idx % 2 === 0 ? 'bg-muted/20' : 'bg-white'}>
                <td className="px-3 py-3 font-semibold text-primary border-t border-primary/30">
                  {row.feature}
                </td>
                <td className="px-3 py-3 text-center border-t border-primary/30">
                  {row.explo5 ? <Check className="w-5 h-5 text-accent mx-auto" /> : <X className="w-5 h-5 text-muted-foreground/40 mx-auto" />}
                </td>
                <td className="px-3 py-3 text-center border-t border-primary/30">
                  {row.ict ? <Check className="w-5 h-5 text-accent mx-auto" /> : <X className="w-5 h-5 text-muted-foreground/40 mx-auto" />}
                </td>
                <td className="px-3 py-3 text-center border-t border-primary/30">
                  {row.cheetah ? <Check className="w-5 h-5 text-accent mx-auto" /> : <X className="w-5 h-5 text-muted-foreground/40 mx-auto" />}
                </td>
                <td className="px-3 py-3 text-center border-t border-primary/30 bg-accent/10">
                  {row.detonex ? <Check className="w-5 h-5 text-accent mx-auto font-bold" /> : <X className="w-5 h-5 text-muted-foreground/40 mx-auto" />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Key Callout */}
      <div className="mb-6 bg-primary text-white p-6 rounded">
        <p className="text-lg font-black leading-relaxed text-accent">
          The only physics-complete tool an Indian defence establishment can legally own, operate offline, and audit.
        </p>
      </div>

      {/* Licensing Note */}
      <div className="bg-muted/30 border-l-4 border-accent p-5">
        <h3 className="text-base font-black text-primary mb-2 tracking-tight">
          LICENSING MODEL NOTE
        </h3>
        <p className="text-[15px] text-primary leading-relaxed">
          EXPLO5 requires annual renewal — budget re-approval every year. Detonex offers perpetual licence + annual maintenance — approved once, owned permanently.
        </p>
      </div>

      {/* Footer */}
      <div className="absolute bottom-12 left-12 right-12 pt-4 border-t border-accent">
        <div className="flex items-center justify-between text-sm">
          <div className="text-primary font-semibold">
            valyrissystems@gmail.com &nbsp;|&nbsp; Mrudul Jadhav: 8378086441 &nbsp;|&nbsp; Chetan Bhongale: 9011852526
          </div>
          <div className="text-primary/70 font-medium">
            Confidential — DGQA Seminar, Pune, 31 July 2026
          </div>
        </div>
      </div>
    </div>
  );
}
