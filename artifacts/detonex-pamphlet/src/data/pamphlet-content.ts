/**
 * Single source of truth for the pamphlet's text content.
 *
 * Both the on-screen React pages (PageOne/PageTwo) and the PPTX/DOCX
 * exporters read from this file, so the live page and the downloadable
 * files never drift out of sync.
 */

export const BRAND = {
  companyName: 'VALYRIS SYSTEMS',
  productName: 'DETONEX',
  productTagline: 'Explosives & Propellant Design · Detonics · Interior Ballistics',
  brandLine: 'Formulation, Ballistics & Simulation Platform',
  /** Hex equivalents of the CSS custom properties, for exporters that need literal colors. */
  colors: {
    primary: '0B1E3D',
    accent: 'C9973A',
    white: 'FFFFFF',
    muted: '5B7089',
  },
} as const;

export const HERO = {
  description:
    "A unified computational workbench for energetic-materials engineers — composition, thermochemistry, detonics, and interior ballistics in one auditable workflow.",
  stats: [
    { value: '2000+', label: 'Reactant Library' },
    { value: '7', label: 'Delivery Platforms' },
    { value: '5,700+', label: 'Automated Engine Tests' },
  ],
  platforms: ['Small Arms', 'Artillery', 'Mortar', 'Rocket Motor', 'Missile', 'Gas Generator', 'Pyrotechnic'],
} as const;

export const INTRO_PARAGRAPH =
  "An engineer selects a delivery platform and a design objective, enters a candidate composition, and runs the analysis. DETONEX's calibrated chemistry and ballistics simulation engines compute detonation and interior-ballistics performance, flag composition or convergence problems automatically, and let engineers compare candidates before committing to a build — in place of spreadsheets and manual lookups.";

export const FEATURES = [
  {
    title: 'Detonation Chemistry Engine',
    description:
      "Kamlet–Jacobs correlations and a BKW equation of state solve detonation velocity, CJ pressure/temperature, and full combustion-product speciation.",
  },
  {
    title: 'JWL Equation-of-State Fit',
    description:
      'Automatic JWL parameter fitting with a configurable deviation warning so a bad fit is flagged, not silently accepted.',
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
    description: 'Objective-driven search — e.g. maximise muzzle velocity — across candidate formulations, compared side by side.',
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
] as const;

export const SOVEREIGN_SECTION = {
  title: 'Full-Lifecycle, Sovereign Design Environment',
  body:
    'Composition through ballistics prediction — Isp, CJ temperature, C*, VoD, charge density, particle velocity, TNT equivalence, flame temperature, burn rate, oxygen balance, etc. — plus Gurney analysis, JWL fitting, stability prediction, and constrained optimization, backed by a large reactant/product database.',
  boldNote: '35+ metrics, 6 result tabs.',
  callout: {
    title: 'Sovereign by Design',
    body: 'Desktop edition: no cloud, no API, no telemetry — SCIF-grade security.',
  },
} as const;

export const INTERFACE_SECTION = {
  title: 'The Interface — Composition & Objective Input',
  caption: 'Live capture — Expert mode, Missile platform, RDX/HTPB/Aluminum composition',
  alt: 'DETONEX input screen in Expert mode showing the Missile platform and an existing composition of RDX, HTPB and Aluminum',
} as const;

export const RESULTS_SECTION = {
  title: 'Computed Results — CJ State & Ballistics Summary',
  alt: 'DETONEX results screen showing the computed Chapman-Jouguet detonation state for a Missile-platform candidate',
} as const;

export const CHARTS_SECTION = {
  title: 'Validated Physics Output',
  charts: [
    {
      alt: 'Burn profile chart for a cylindrical core grain showing burn area and Kn versus web fraction',
      caption: 'Burn Profile — Cyl. Core Grain',
    },
    {
      alt: 'Burn rate versus chamber pressure chart',
      caption: 'Burn Rate vs. Chamber Pressure',
    },
  ],
} as const;

export const ACCURACY_CALLOUT = {
  label: 'Internally Calibrated',
  body: 'CJ velocity within 1.2% of published reference data across TNT, RDX, HMX, PETN, TATB and CL-20.',
} as const;

export const SPECS: Array<[string, string]> = [
  ['Delivery platforms', 'Small Arms, Artillery, Mortar, Rocket Motor, Missile, Gas Generator, Pyrotechnic'],
  ['Design modes', 'Simple · Advanced · Expert'],
  ['Detonation model', 'Kamlet–Jacobs correlation + BKW equation of state'],
  ['Reactant library', '2000+ characterised compounds, oxygen-balance tagged'],
  ['Automated test coverage', '5,700+ engine unit tests, run on every change'],
  ['Deployment', 'Cloud web app, or offline / air-gapped desktop edition'],
];

export const ADVANTAGES = [
  {
    title: 'One workflow, not five spreadsheets',
    description: 'Composition, thermochemistry, detonics, ballistics and shelf-life in a single pass.',
  },
  {
    title: 'Guardrails, not guesswork',
    description: 'Mass-fraction and JWL-fit validation catch bad inputs before they become bad numbers.',
  },
  {
    title: "Compare, don't recompute",
    description: 'Evaluate multiple candidate formulations against the same objective, side by side.',
  },
  {
    title: 'Audit-ready output',
    description: 'Every run exports to a structured PDF design report for review and record-keeping.',
  },
] as const;

export const COMPOSITION_OPTIMIZER_CALLOUT = {
  title: 'Composition Optimizer',
  badge: 'Fewer Experiments',
  body:
    'Searches the formulation space computationally and returns ranked candidates — cutting engineering time and the physical test batches needed before a single sample is mixed.',
} as const;

export const CONTACT = {
  address:
    'Valyris Systems Pvt. Ltd. — Incubation & Innovation Center, Defence Institute Of Advanced Technology-DRDO, Girinagar, Pune, India, 411025.',
  email: 'valyrissystems@gmail.com',
  contacts: [
    { name: 'Mrudul Jadhav', phone: '8378086441' },
    { name: 'Dr. Chetan J. Bhongale', phone: '9011852526' },
  ],
} as const;
