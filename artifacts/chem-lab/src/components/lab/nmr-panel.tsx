import { useState, useMemo, useCallback } from 'react';
import {
  ComposedChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts';
import {
  NmrNucleus, NmrResult, NmrSpectrum, NmrPeak, NmrSpecies,
  NMR_SPECIES_COLORS, NMR_DEFAULT_RANGES, MULTIPLICITY_LABELS,
} from '@/lib/nmrTypes';

// ── Parser ────────────────────────────────────────────────────────────────────

const SECONDARY_KEYWORDS = [
  'side product', 'byproduct', 'by-product', 'impurity', 'trace',
  'minor', 'contaminant', 'oxidation product',
];

const MULT_REGEX = /\b(br\s+s|dd|dt|td|dq|br|s|d|t|q|m)\b/i;
const INTEG_REGEX = /(\d+)\s*H\b/i;
const SHIFT_REGEX = /(?:δ|delta)?\s*(\d{1,3}(?:\.\d+)?)\s*(?:ppm)?/i;

/** Parse one raw peak string into structured parts. Returns null if no shift found. */
function parsePeakString(raw: string): Omit<NmrPeak, 'speciesId'> | null {
  const str = raw.replace(/[""]/g, '').trim();

  // Extract shift
  const shiftM = str.match(SHIFT_REGEX);
  if (!shiftM) return null;
  const shift = parseFloat(shiftM[1]);
  if (isNaN(shift)) return null;

  // Strip the shift part to avoid false positive multiplicity matches
  const rest = str.slice(str.indexOf(shiftM[0]) + shiftM[0].length);

  // Prefer content inside parentheses for mult/integ/assignment
  const parenM = rest.match(/\(([^)]+)\)/);
  const inner = parenM ? parenM[1] : rest;

  const multM = inner.match(MULT_REGEX);
  const integM = inner.match(INTEG_REGEX);

  // Assignment: everything after integration/multiplicity tokens
  let assignment = inner
    .replace(MULT_REGEX, '')
    .replace(INTEG_REGEX, '')
    .replace(/,/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  if (!assignment) {
    // Fall back to text after closing paren
    assignment = rest.replace(/\([^)]+\)/, '').replace(/[,]/g, ' ').trim();
  }

  // Intensity driven by integration (H count), fall back to 1.0
  const integration = integM ? parseInt(integM[1], 10) : undefined;
  const intensity = integration ? integration * 0.5 : 0.5 + Math.random() * 0.4;

  return {
    shift,
    intensity,
    multiplicity: multM ? multM[1].toLowerCase() : undefined,
    integration,
    assignment: assignment || undefined,
  };
}

/** Detect nucleus type from the combined peak text */
function detectNucleus(peaks: string[]): NmrNucleus {
  const txt = peaks.join(' ').toLowerCase();
  if (/13c|¹³c|carbon.*nmr|nmr.*carbon/.test(txt)) return '13C';
  if (/19f|¹⁹f|fluorine/.test(txt)) return '19F';
  if (/31p|³¹p|phosphor/.test(txt)) return '31P';
  // Heuristic: if many shifts > 50 ppm it's 13C
  const nums = peaks.flatMap(p => {
    const m = p.match(/(\d+\.?\d*)/g);
    return m ? m.map(Number) : [];
  });
  const high = nums.filter(n => n > 50 && n <= 220).length;
  if (high >= 3) return '13C';
  return '1H';
}

/**
 * Attempt to extract a compound name from the assignment text.
 * Compound names tend to start with a capital letter and are followed
 * by a functional group descriptor.
 */
function extractCompoundName(assignment: string): string | null {
  if (!assignment) return null;
  // "Ethanol CH₃" → "Ethanol"
  const capWord = assignment.match(/^([A-Z][a-z]+(?:\s+[a-z]+)?)/);
  if (capWord) {
    const word = capWord[1].trim();
    // Exclude common functional group words that start with uppercase
    const ignore = ['CH', 'CO', 'NH', 'OH', 'Ph', 'Ar', 'TMS'];
    if (!ignore.includes(word)) return word;
  }
  return null;
}

/** Convert raw key peak strings into a structured NmrResult */
export function parseNmrFromStrings(rawPeaks: any[]): NmrResult {
  const strings: string[] = rawPeaks.map(p =>
    typeof p === 'string' ? p : typeof p === 'object' && p !== null ? JSON.stringify(p) : String(p)
  ).filter(Boolean);

  const nucleus = detectNucleus(strings);

  // Parse each peak
  const parsed: Array<Omit<NmrPeak, 'speciesId'> & { rawAssignment: string; speciesId: string }> = [];
  for (const s of strings) {
    const peak = parsePeakString(s);
    if (peak) {
      // Check for secondary species keywords
      const isSecondary = SECONDARY_KEYWORDS.some(kw => s.toLowerCase().includes(kw));
      parsed.push({ ...peak, rawAssignment: s, speciesId: isSecondary ? '__secondary__' : '__primary__' });
    }
  }

  if (parsed.length === 0) {
    // Fall back to some default peaks
    return buildFallbackResult(nucleus);
  }

  // Build species map from compound names
  const speciesMap = new Map<string, NmrSpecies>();
  let colorIdx = 0;

  for (const p of parsed) {
    const compoundName = p.assignment ? extractCompoundName(p.assignment) : null;
    const isSecondary = p.speciesId === '__secondary__' ||
      (p.assignment && SECONDARY_KEYWORDS.some(kw => p.assignment!.toLowerCase().includes(kw)));

    let sid = compoundName
      ? compoundName.toLowerCase().replace(/\s+/g, '_')
      : isSecondary ? 'side_product_1' : 'primary';

    if (!speciesMap.has(sid)) {
      speciesMap.set(sid, {
        id: sid,
        name: compoundName ?? (isSecondary ? 'Side product' : 'Product'),
        role: (isSecondary || sid.startsWith('side_')) ? 'secondary' : 'primary',
        color: NMR_SPECIES_COLORS[colorIdx++ % NMR_SPECIES_COLORS.length],
      });
    }
    p.speciesId = sid;
  }

  // Ensure at least one primary species exists
  if (![...speciesMap.values()].some(s => s.role === 'primary')) {
    const firstId = [...speciesMap.keys()][0];
    if (firstId) speciesMap.get(firstId)!.role = 'primary';
  }

  const peaks: NmrPeak[] = parsed.map(p => ({
    shift: p.shift,
    intensity: p.intensity,
    multiplicity: p.multiplicity,
    integration: p.integration,
    assignment: p.assignment,
    speciesId: p.speciesId,
  }));

  const spectrum: NmrSpectrum = {
    nucleus,
    species: [...speciesMap.values()],
    peaks,
    xRange: NMR_DEFAULT_RANGES[nucleus],
    notes: buildNotes(nucleus, [...speciesMap.values()]),
  };

  return {
    spectra: [spectrum],
    solvent: 'CDCl₃',
    fieldStrengthMHz: 400,
  };
}

function buildNotes(nucleus: NmrNucleus, species: NmrSpecies[]): string[] {
  const notes: string[] = [];
  if (nucleus === '1H') {
    notes.push('Chemical shift (ppm) increases to the left (downfield / deshielded).');
    notes.push('Splitting pattern (s/d/t/q/m) reflects vicinal H coupling via J-coupling.');
    notes.push('Integration ratio = number of equivalent protons in that environment.');
  } else if (nucleus === '13C') {
    notes.push('One signal per chemically distinct carbon environment (0–220 ppm).');
    notes.push('Peak intensities are not strictly proportional to carbon count.');
    notes.push('Carbonyls (C=O) appear 160–220 ppm; sp³ carbons 0–50 ppm.');
  }
  if (species.some(s => s.role === 'secondary')) {
    notes.push('Additional signals from side products or impurities are shown in blue.');
  }
  return notes;
}

function buildFallbackResult(nucleus: NmrNucleus): NmrResult {
  const primaryColor = NMR_SPECIES_COLORS[0];
  const defaultPeaks: NmrPeak[] = nucleus === '1H'
    ? [
        { shift: 7.26, intensity: 1.0, multiplicity: 's', integration: 1, assignment: 'ArH', speciesId: 'primary' },
        { shift: 3.7,  intensity: 1.0, multiplicity: 't', integration: 2, assignment: 'OCH₂', speciesId: 'primary' },
        { shift: 1.2,  intensity: 1.5, multiplicity: 'd', integration: 3, assignment: 'CH₃', speciesId: 'primary' },
      ]
    : [
        { shift: 168.2, intensity: 1.0, assignment: 'C=O', speciesId: 'primary' },
        { shift: 128.5, intensity: 1.0, assignment: 'ArC', speciesId: 'primary' },
        { shift: 39.0,  intensity: 1.0, assignment: 'CH₂', speciesId: 'primary' },
        { shift: 20.5,  intensity: 1.0, assignment: 'CH₃', speciesId: 'primary' },
      ];

  return {
    spectra: [{
      nucleus,
      species: [{ id: 'primary', name: 'Product', role: 'primary', color: primaryColor }],
      peaks: defaultPeaks,
      xRange: NMR_DEFAULT_RANGES[nucleus],
      notes: buildNotes(nucleus, []),
    }],
    solvent: 'CDCl₃',
    fieldStrengthMHz: 400,
  };
}

// ── Chart data generator ──────────────────────────────────────────────────────

const GAUSS_WIDTH_1H  = 0.04;
const GAUSS_WIDTH_13C = 1.8;

function gaussianValue(x: number, center: number, width: number, amp: number): number {
  return amp * Math.exp(-0.5 * ((x - center) / width) ** 2);
}

type ChartRow = { x: number } & Record<string, number>;

function generateChartData(spectrum: NmrSpectrum, visibleSpecies: NmrSpecies[]): ChartRow[] {
  const [xMax, xMin] = spectrum.xRange ?? NMR_DEFAULT_RANGES[spectrum.nucleus];
  const n = 400;
  const width = spectrum.nucleus === '1H' ? GAUSS_WIDTH_1H : GAUSS_WIDTH_13C;

  const rows: ChartRow[] = Array.from({ length: n }, (_, i) => {
    const x = parseFloat((xMax - (i / (n - 1)) * (xMax - xMin)).toFixed(3));
    const row: ChartRow = { x };
    for (const sp of visibleSpecies) row[sp.id] = 0;
    return row;
  });

  for (const peak of spectrum.peaks) {
    if (!visibleSpecies.some(s => s.id === peak.speciesId)) continue;
    const amp = peak.intensity * (peak.integration ?? 1) * 0.8;
    for (const row of rows) {
      row[peak.speciesId] = (row[peak.speciesId] ?? 0) + gaussianValue(row.x, peak.shift, width, amp);
    }
  }

  return rows;
}

// ── Custom integration label ──────────────────────────────────────────────────

function IntegrationLabel({ viewBox, value, color }: { viewBox?: any; value: string; color: string }) {
  if (!viewBox) return null;
  const { x } = viewBox;
  return (
    <text x={x} y={20} textAnchor="middle" fontSize={8} fill={color} fontFamily="monospace" fontWeight={600}>
      {value}
    </text>
  );
}

// ── Chip component ────────────────────────────────────────────────────────────

interface PeakChipProps {
  peak: NmrPeak;
  color: string;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  speciesId: string;
}

function PeakChip({ peak, color, isHovered, onHover, speciesId }: PeakChipProps) {
  const multLabel = peak.multiplicity ? (MULTIPLICITY_LABELS[peak.multiplicity] ?? peak.multiplicity) : null;
  return (
    <div
      className="flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-mono cursor-default transition-all"
      style={{
        borderColor: isHovered ? color : `${color}55`,
        background: isHovered ? `${color}22` : `${color}0d`,
        color: isHovered ? color : '#9ca3af',
      }}
      onMouseEnter={() => onHover(speciesId)}
      onMouseLeave={() => onHover(null)}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: color }} />
      <span style={{ color }}>δ {peak.shift.toFixed(2)}</span>
      {peak.multiplicity && <span className="opacity-70">({peak.multiplicity})</span>}
      {peak.integration && <span className="opacity-60">{peak.integration}H</span>}
      {peak.assignment && (
        <span className="opacity-50 max-w-[80px] truncate" title={peak.assignment}>
          {peak.assignment}
        </span>
      )}
    </div>
  );
}

// ── Main NmrPanel ─────────────────────────────────────────────────────────────

interface NmrPanelProps {
  keyPeaks: any[];
}

export function NmrPanel({ keyPeaks }: NmrPanelProps) {
  const nmrResult = useMemo(() => parseNmrFromStrings(keyPeaks), [keyPeaks]);

  const [activeNucleusIdx, setActiveNucleusIdx] = useState(0);
  const [showSideProducts, setShowSideProducts] = useState(false);
  const [hoveredSpeciesId, setHoveredSpeciesId] = useState<string | null>(null);

  const spectrum = nmrResult.spectra[activeNucleusIdx];
  if (!spectrum) return null;

  const visibleSpecies = showSideProducts
    ? spectrum.species
    : spectrum.species.filter(s => s.role === 'primary');

  const hasSideProducts = spectrum.species.some(s => s.role === 'secondary');

  const visiblePeaks = spectrum.peaks.filter(p =>
    visibleSpecies.some(s => s.id === p.speciesId)
  );

  const chartData = useMemo(
    () => generateChartData(spectrum, visibleSpecies),
    [spectrum, visibleSpecies]
  );

  const [xMax, xMin] = spectrum.xRange ?? NMR_DEFAULT_RANGES[spectrum.nucleus];
  const is1H = spectrum.nucleus === '1H';

  // Global y-max for scale
  const yMax = useMemo(() => {
    let max = 0;
    for (const row of chartData) {
      for (const sp of visibleSpecies) {
        const v = row[sp.id] ?? 0;
        if (v > max) max = v;
      }
    }
    return Math.max(max * 1.15, 0.5);
  }, [chartData, visibleSpecies]);

  const tooltipStyle = {
    contentStyle: {
      background: '#0d1117',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 8,
      padding: '5px 9px',
      fontSize: 12,
    },
    labelStyle: { color: '#9ca3af', fontSize: 11 },
    cursor: { stroke: 'rgba(255,255,255,0.15)' },
  };

  const nucleusLabel = (n: string) => n === '1H' ? '¹H NMR' : n === '13C' ? '¹³C NMR' : `${n} NMR`;

  return (
    <div className="w-full space-y-2">
      {/* Header: nucleus tabs + side-product toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex gap-1">
          {nmrResult.spectra.map((sp, i) => (
            <button
              key={sp.nucleus}
              onClick={() => setActiveNucleusIdx(i)}
              className="px-2 py-0.5 rounded text-[11px] font-mono transition-all"
              style={{
                background: i === activeNucleusIdx ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.04)',
                color: i === activeNucleusIdx ? '#34d399' : '#6b7280',
                border: i === activeNucleusIdx ? '1px solid rgba(52,211,153,0.4)' : '1px solid rgba(255,255,255,0.08)',
              }}
            >
              {nucleusLabel(sp.nucleus)}
            </button>
          ))}
        </div>

        {hasSideProducts && (
          <button
            onClick={() => setShowSideProducts(v => !v)}
            className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] transition-all"
            style={{
              background: showSideProducts ? 'rgba(96,165,250,0.12)' : 'rgba(255,255,255,0.04)',
              color: showSideProducts ? '#60a5fa' : '#6b7280',
              border: showSideProducts ? '1px solid rgba(96,165,250,0.35)' : '1px solid rgba(255,255,255,0.08)',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ background: showSideProducts ? '#60a5fa' : '#4b5563' }}
            />
            Side products
          </button>
        )}
      </div>

      {/* Metadata: solvent + field */}
      {(nmrResult.solvent || nmrResult.fieldStrengthMHz) && (
        <p className="text-[10px] text-muted-foreground/40 font-mono">
          {nmrResult.fieldStrengthMHz && `${nmrResult.fieldStrengthMHz} MHz`}
          {nmrResult.solvent && ` · ${nmrResult.solvent}`}
        </p>
      )}

      {/* Chart */}
      <div className="w-full h-44">
        <p className="text-[11px] text-muted-foreground/60 mb-1 text-center">
          Intensity (a.u.) vs Chemical Shift (ppm)
        </p>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 18, right: 8, left: 2, bottom: 14 }}>
            <defs>
              {visibleSpecies.map(sp => (
                <linearGradient key={sp.id} id={`nmr-grad-${sp.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={sp.color} stopOpacity={hoveredSpeciesId && hoveredSpeciesId !== sp.id ? 0.05 : 0.35} />
                  <stop offset="95%" stopColor={sp.color} stopOpacity={0.01} />
                </linearGradient>
              ))}
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={true} />

            <XAxis
              dataKey="x"
              type="number"
              domain={[xMax, xMin]}
              reversed
              tick={{ fontSize: 13, fontWeight: 700, fill: '#6b7280' }}
              tickFormatter={(v: number) => v.toFixed(is1H ? 0 : 0)}
              tickCount={is1H ? 7 : 8}
              label={{
                value: 'Chemical Shift (ppm)',
                position: 'insideBottom',
                offset: -4,
                fontSize: 13,
                fontWeight: 700,
                fill: '#9ca3af',
              }}
            />
            <YAxis
              domain={[0, yMax]}
              tick={{ fontSize: 13, fontWeight: 700, fill: '#6b7280' }}
              width={28}
              tickFormatter={() => ''}
              label={{
                value: 'Intensity',
                angle: -90,
                position: 'insideLeft',
                offset: 12,
                fontSize: 13,
                fontWeight: 700,
                fill: '#9ca3af',
              }}
            />

            <Tooltip
              {...tooltipStyle}
              labelFormatter={(l: number) => `δ ${Number(l).toFixed(2)} ppm`}
              formatter={(v: any, name: string) => {
                const sp = visibleSpecies.find(s => s.id === name);
                return [Number(v).toFixed(3), sp?.name ?? name];
              }}
            />

            {/* Integration labels via ReferenceLine */}
            {is1H && visiblePeaks.filter(p => p.integration).map((p, i) => {
              const sp = visibleSpecies.find(s => s.id === p.speciesId);
              if (!sp) return null;
              return (
                <ReferenceLine
                  key={`integ-${i}`}
                  x={p.shift}
                  stroke="transparent"
                  label={<IntegrationLabel value={`${p.integration}H`} color={sp.color} />}
                />
              );
            })}

            {/* One Area per species */}
            {visibleSpecies.map(sp => (
              <Area
                key={sp.id}
                type="monotone"
                dataKey={sp.id}
                name={sp.id}
                stroke={sp.color}
                strokeWidth={hoveredSpeciesId === sp.id ? 2.2 : hoveredSpeciesId ? 0.8 : 1.6}
                strokeOpacity={hoveredSpeciesId && hoveredSpeciesId !== sp.id ? 0.25 : 1}
                fill={`url(#nmr-grad-${sp.id})`}
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Species legend */}
      {visibleSpecies.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {visibleSpecies.map(sp => (
            <span
              key={sp.id}
              className="flex items-center gap-1 text-[10px] font-mono cursor-default"
              style={{ color: sp.color }}
              onMouseEnter={() => setHoveredSpeciesId(sp.id)}
              onMouseLeave={() => setHoveredSpeciesId(null)}
            >
              <span className="w-2 h-0.5 rounded-full inline-block" style={{ background: sp.color }} />
              {sp.name}
              <span className="opacity-50 text-[9px]">({sp.role})</span>
            </span>
          ))}
        </div>
      )}

      {/* Peak chips — color-linked */}
      {visiblePeaks.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {visiblePeaks.map((peak, i) => {
            const sp = visibleSpecies.find(s => s.id === peak.speciesId);
            if (!sp) return null;
            return (
              <PeakChip
                key={i}
                peak={peak}
                color={sp.color}
                isHovered={hoveredSpeciesId === sp.id}
                onHover={setHoveredSpeciesId}
                speciesId={sp.id}
              />
            );
          })}
        </div>
      )}

      {/* Teaching caption */}
      {spectrum.notes && spectrum.notes.length > 0 && (
        <div className="border border-white/5 rounded-md bg-white/[0.02] p-2 space-y-0.5">
          <p className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider mb-1">
            {nucleusLabel(spectrum.nucleus)} — Interpretation guide
          </p>
          {spectrum.notes.map((note, i) => (
            <p key={i} className="text-[10px] text-muted-foreground/50 leading-relaxed">
              · {note}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
