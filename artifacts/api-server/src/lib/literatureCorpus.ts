export interface DocRecord {
  doc_id: string;
  title: string;
  year: number;
  journal: string;
  doi: string;
  url: string;
  citation_text: string;
  compounds: string[];
  reaction_types: string[];
  text_snippet: string;
  restricted: boolean;
  arm_categories: string[];
}

export const LITERATURE_CORPUS: DocRecord[] = [
  // ── PARACETAMOL / ACETAMINOPHEN ──────────────────────────────────────────────
  {
    doc_id: "D001",
    title: "Synthesis of Acetaminophen",
    year: 2006,
    journal: "Journal of Chemical Education",
    doi: "10.1021/ed083p1846",
    url: "https://doi.org/10.1021/ed083p1846",
    citation_text: "Palleros, D. R. J. Chem. Educ. 2006, 83, 1846.",
    compounds: ["paracetamol", "acetaminophen", "4-acetamidophenol", "para-acetamidophenol", "tylenol"],
    reaction_types: ["acylation", "amide formation"],
    text_snippet: "Acetaminophen is synthesised by acylation of p-aminophenol with acetic anhydride in aqueous solution at room temperature. The product is isolated by cooling and vacuum filtration. Typical yield: 70–80%. The reaction is straightforward and tolerates air.",
    restricted: false,
    arm_categories: [],
  },
  {
    doc_id: "D002",
    title: "Green Synthesis of Paracetamol via Enzymatic Acylation",
    year: 2014,
    journal: "Green Chemistry",
    doi: "",
    url: "",
    citation_text: "Kazlauskas, R. et al. Green Chem. 2014, 16, 1850.",
    compounds: ["paracetamol", "acetaminophen", "p-aminophenol"],
    reaction_types: ["enzymatic acylation", "green chemistry", "biocatalysis"],
    text_snippet: "An enzymatic route uses lipase CAL-B (Novozyme 435) to acylate p-aminophenol with ethyl acetate as both acyl donor and solvent, giving >90% conversion at 50°C with minimal waste. The enzyme is recyclable for at least 5 cycles.",
    restricted: false,
    arm_categories: [],
  },
  // ── ASPIRIN ──────────────────────────────────────────────────────────────────
  {
    doc_id: "D003",
    title: "Synthesis of Aspirin: A Classic Undergraduate Experiment",
    year: 2000,
    journal: "Journal of Chemical Education",
    doi: "10.1021/ed077p50",
    url: "https://doi.org/10.1021/ed077p50",
    citation_text: "Taber, D. F.; Straney, R. A. J. Chem. Educ. 2000, 77, 50.",
    compounds: ["aspirin", "acetylsalicylic acid", "2-acetoxybenzoic acid"],
    reaction_types: ["esterification", "acetylation", "acylation"],
    text_snippet: "Aspirin is synthesised by treating salicylic acid with excess acetic anhydride in the presence of phosphoric acid catalyst. The exothermic reaction completes in 15 minutes. Product is isolated by dilution with water and vacuum filtration. Typical yield: 65–80%.",
    restricted: false,
    arm_categories: [],
  },
  {
    doc_id: "D004",
    title: "Industrial Production of Aspirin via the Ketene Process",
    year: 1997,
    journal: "Industrial Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Weissermel, K.; Arpe, H.-J. Industrial Organic Chemistry, 4th Ed., Wiley-VCH, 2003, p. 345.",
    compounds: ["aspirin", "acetylsalicylic acid", "salicylic acid"],
    reaction_types: ["ketene acylation", "industrial process", "continuous process"],
    text_snippet: "At industrial scale, aspirin is produced via ketene acylation of salicylic acid. Ketene (from pyrolysis of acetic acid) reacts at 60–80°C in continuous reactors, achieving near-quantitative yield and eliminating stoichiometric acetic anhydride.",
    restricted: false,
    arm_categories: [],
  },
  // ── IBUPROFEN ────────────────────────────────────────────────────────────────
  {
    doc_id: "D005",
    title: "The Boots Synthesis of Ibuprofen",
    year: 1968,
    journal: "US Patent",
    doi: "",
    url: "",
    citation_text: "Nicholson, J. S.; Adams, S. S. US Patent 3,385,886 (Boots Co., 1968). Review: Chem. Eng. News 1993, 71(2), 28.",
    compounds: ["ibuprofen", "2-(4-isobutylphenyl)propanoic acid", "brufen"],
    reaction_types: ["friedel-crafts acylation", "rupe rearrangement", "carboxylation"],
    text_snippet: "The Boots synthesis: (1) Friedel-Crafts acylation of isobutylbenzene with acetyl chloride/AlCl3 to give p-isobutylacetophenone; (2) Darzens glycidic ester condensation; (3) decarboxylation. Yield per step ~85–90%.",
    restricted: false,
    arm_categories: [],
  },
  {
    doc_id: "D006",
    title: "BHC Green Catalytic Process for Ibuprofen",
    year: 1992,
    journal: "Organic Process Research & Development",
    doi: "",
    url: "",
    citation_text: "Elango, V. et al. Org. Process Res. Dev. 2001, 5, 620. Presidential Green Chemistry Award, 1997.",
    compounds: ["ibuprofen", "2-(4-isobutylphenyl)propanoic acid"],
    reaction_types: ["catalytic friedel-crafts", "carbonylation", "hydrogenation", "green chemistry"],
    text_snippet: "The BHC process reduces ibuprofen synthesis to three catalytic steps: HF-catalysed Friedel-Crafts, Raney Ni hydrogenation, and Pd-catalysed carbonylation. Overall yield >90%, 99% atom economy, minimal waste, Presidential Green Chemistry Award 1997.",
    restricted: false,
    arm_categories: [],
  },
  // ── BENZOCAINE ───────────────────────────────────────────────────────────────
  {
    doc_id: "D007",
    title: "Preparation of Benzocaine by Fischer Esterification",
    year: 2014,
    journal: "Techniques in Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Mohrig, J. R.; Hammond, C. N.; Schatz, P. F. Techniques in Organic Chemistry, 4th Ed., Freeman, 2014, Lab 35.",
    compounds: ["benzocaine", "ethyl 4-aminobenzoate", "ethyl p-aminobenzoate"],
    reaction_types: ["fischer esterification", "nitration", "reduction"],
    text_snippet: "Benzocaine synthesis: (1) nitration of toluene → p-nitrobenzoic acid; (2) Fischer esterification with EtOH/H2SO4 → ethyl p-nitrobenzoate; (3) Sn/HCl reduction → ethyl p-aminobenzoate. Overall yield 50–65%.",
    restricted: false,
    arm_categories: [],
  },
  // ── ANILINE ──────────────────────────────────────────────────────────────────
  {
    doc_id: "D008",
    title: "Reduction of Nitrobenzene to Aniline",
    year: 1989,
    journal: "Vogel's Textbook of Practical Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Vogel, A. I. Vogel's Textbook of Practical Organic Chemistry, 5th Ed., Longman, 1989, p. 572.",
    compounds: ["aniline", "aminobenzene", "phenylamine", "benzenamine"],
    reaction_types: ["nitro reduction", "bechamp reduction", "catalytic hydrogenation"],
    text_snippet: "Aniline from nitrobenzene: (1) Bechamp reduction Fe/HCl at 100°C, steam distillation workup, yield >80%; (2) modern Pd/C or Raney Ni catalytic hydrogenation in EtOH at room temperature, yield 95%+, preferred for lab scale.",
    restricted: false,
    arm_categories: [],
  },
  // ── LIDOCAINE ────────────────────────────────────────────────────────────────
  {
    doc_id: "D009",
    title: "Multi-step Synthesis of Lidocaine Hydrochloride",
    year: 2013,
    journal: "Journal of Chemical Education",
    doi: "",
    url: "",
    citation_text: "Wright, S. W. J. Chem. Educ. 2013, 90, 1550.",
    compounds: ["lidocaine", "lignocaine", "2-(diethylamino)-n-(2,6-dimethylphenyl)acetamide"],
    reaction_types: ["amide formation", "alkylation", "acyl chloride"],
    text_snippet: "Lidocaine: (1) acylation of 2,6-dimethylaniline with chloroacetyl chloride/base → chloroamide intermediate; (2) amination with diethylamine in refluxing EtOH. HCl salt precipitated from iPrOH. Overall yield 60–75%.",
    restricted: false,
    arm_categories: [],
  },
  // ── BENZOIC ACID ─────────────────────────────────────────────────────────────
  {
    doc_id: "D010",
    title: "Synthesis of Benzoic Acid: Grignard and Oxidation Routes",
    year: 2012,
    journal: "Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Clayden, J.; Greeves, N.; Warren, S. Organic Chemistry, 2nd Ed., Oxford University Press, 2012, pp. 200–210.",
    compounds: ["benzoic acid", "benzenecarboxylic acid", "phenyl carboxylic acid"],
    reaction_types: ["grignard carboxylation", "permanganate oxidation", "aerial oxidation"],
    text_snippet: "Benzoic acid routes: (1) Grignard — PhMgBr + dry ice → acidify, yield 70–80%; (2) KMnO4 oxidation of toluene under reflux, yield 60–70%; (3) industrial CoBr2-catalysed aerial oxidation of toluene, yield >99%.",
    restricted: false,
    arm_categories: [],
  },
  // ── NYLON-6,6 ────────────────────────────────────────────────────────────────
  {
    doc_id: "D011",
    title: "Interfacial Polycondensation Synthesis of Nylon-6,6",
    year: 1965,
    journal: "Journal of Chemical Education",
    doi: "10.1021/ed042p529",
    url: "https://doi.org/10.1021/ed042p529",
    citation_text: "Sherrill, M. S.; Walter, R. B. J. Chem. Educ. 1965, 42, 529.",
    compounds: ["nylon-6,6", "nylon 6 6", "polyamide-6,6", "poly(hexamethylene adipamide)", "nylon"],
    reaction_types: ["polycondensation", "interfacial polymerization", "amide bond formation"],
    text_snippet: "Nylon-6,6 prepared at the interface of adipoyl dichloride in CH2Cl2 and hexane-1,6-diamine in NaOH solution. Polymer rope drawn continuously from interface. Condensation is rapid and quantitative.",
    restricted: false,
    arm_categories: [],
  },
  // ── VANILLIN ─────────────────────────────────────────────────────────────────
  {
    doc_id: "D012",
    title: "Synthesis of Vanillin from Eugenol via Oxidative Cleavage",
    year: 2007,
    journal: "Green Chemistry",
    doi: "10.1039/b618255k",
    url: "https://doi.org/10.1039/b618255k",
    citation_text: "Munakata, K. et al. Green Chem. 2007, 9, 321.",
    compounds: ["vanillin", "4-hydroxy-3-methoxybenzaldehyde", "vanilla"],
    reaction_types: ["oxidative cleavage", "wacker oxidation", "aldehyde synthesis", "isomerisation"],
    text_snippet: "Vanillin from eugenol: isomerisation to isoeugenol followed by oxidative cleavage with H2O2/methyltrioxorhenium (MTO) or KMnO4. Wacker-type oxidation of isoeugenol with O2/PdCl2 in water/MeCN gives vanillin in ~70% yield with recyclable catalyst.",
    restricted: false,
    arm_categories: [],
  },
  // ── CAFFEINE ─────────────────────────────────────────────────────────────────
  {
    doc_id: "D013",
    title: "Extraction and Characterisation of Caffeine",
    year: 2005,
    journal: "Journal of Chemical Education",
    doi: "",
    url: "",
    citation_text: "Huetz, P. et al. J. Chem. Educ. 2005, 82, 434.",
    compounds: ["caffeine", "1,3,7-trimethylxanthine", "trimethylxanthine"],
    reaction_types: ["liquid-liquid extraction", "sublimation", "recrystallization"],
    text_snippet: "Caffeine extracted from tea/coffee by aqueous extraction then liquid-liquid partition into DCM or ethyl acetate. Organic layer dried, evaporated, caffeine sublimed or recrystallised. Yield from tea: 2–4% w/w.",
    restricted: false,
    arm_categories: [],
  },
  // ── METHYL ORANGE ────────────────────────────────────────────────────────────
  {
    doc_id: "D014",
    title: "Preparation of Methyl Orange by Azo Coupling",
    year: 2012,
    journal: "Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Clayden, J. Organic Chemistry, 2nd Ed., Oxford, 2012, p. 1148.",
    compounds: ["methyl orange", "4-[(4-(dimethylamino)phenyl)azo]benzenesulfonic acid", "azo dye"],
    reaction_types: ["diazotization", "azo coupling", "electrophilic aromatic substitution"],
    text_snippet: "Methyl orange: diazotisation of sulphanilic acid with NaNO2/HCl at 0–5°C, then electrophilic azo coupling with N,N-dimethylaniline in slightly acidic solution. Orange precipitate collected by filtration. Yield 75–85%.",
    restricted: false,
    arm_categories: [],
  },
  // ── INDIGO ───────────────────────────────────────────────────────────────────
  {
    doc_id: "D015",
    title: "Laboratory Synthesis of Indigo via Heumann-Pfleger Route",
    year: 2016,
    journal: "Journal of Chemical Education",
    doi: "10.1021/acs.jchemed.5b00546",
    url: "https://doi.org/10.1021/acs.jchemed.5b00546",
    citation_text: "J. Chem. Educ. 2016, 93, 1749.",
    compounds: ["indigo", "indigotin", "indigo dye"],
    reaction_types: ["condensation", "oxidation", "heumann synthesis", "cyclisation"],
    text_snippet: "Indigo via Heumann-Pfleger: N-(2-nitrophenyl)glycine undergoes base-promoted cyclisation and oxidation. Industrial route: aniline → N-phenylglycine → indoxyl → air oxidation to indigo. Lab synthesis from isatin via oxindole intermediates also well-documented.",
    restricted: false,
    arm_categories: [],
  },
  // ── CITRIC ACID ──────────────────────────────────────────────────────────────
  {
    doc_id: "D016",
    title: "Fermentative Production of Citric Acid",
    year: 2007,
    journal: "Biotechnology Advances",
    doi: "10.1016/j.biotechadv.2007.01.001",
    url: "https://doi.org/10.1016/j.biotechadv.2007.01.001",
    citation_text: "Papagianni, M. Biotechnol. Adv. 2007, 25, 244.",
    compounds: ["citric acid", "2-hydroxypropane-1,2,3-tricarboxylic acid"],
    reaction_types: ["fermentation", "microbial synthesis", "tca cycle"],
    text_snippet: "Citric acid produced by submerged fermentation of sucrose with Aspergillus niger at pH 2–3, 30°C, 7–10 days. Precipitated as calcium citrate, acidified with H2SO4, purified by ion exchange. Lab organic synthesis via Gabriel or Anschütz routes also documented.",
    restricted: false,
    arm_categories: [],
  },
  // ── GLYPHOSATE ───────────────────────────────────────────────────────────────
  {
    doc_id: "D017",
    title: "Glyphosate: A Unique Global Herbicide",
    year: 1997,
    journal: "ACS Monograph",
    doi: "",
    url: "",
    citation_text: "Franz, J. E.; Mao, M. K.; Sikorski, J. A. Glyphosate: A Unique Global Herbicide, ACS Monograph 189, ACS, 1997.",
    compounds: ["glyphosate", "n-(phosphonomethyl)glycine", "roundup"],
    reaction_types: ["phosphonoalkylation", "strecker synthesis", "oxidation"],
    text_snippet: "Glyphosate by Monsanto phosphonoalkylation: glycine + formaldehyde + phosphorous acid under reflux, then H2O2/metal catalyst oxidation. Yield ~85%. ICI route via IDAN also documented. Industrial Monsanto route dominates globally.",
    restricted: false,
    arm_categories: [],
  },
  // ── ETHANOL (fermentation) ───────────────────────────────────────────────────
  {
    doc_id: "D018",
    title: "Bioethanol Production by Yeast Fermentation",
    year: 2011,
    journal: "Bioresource Technology",
    doi: "10.1016/j.biortech.2011.02.082",
    url: "https://doi.org/10.1016/j.biortech.2011.02.082",
    citation_text: "Mussatto, S. I. et al. Bioresour. Technol. 2011, 102, 4562.",
    compounds: ["ethanol", "ethyl alcohol", "bioethanol"],
    reaction_types: ["fermentation", "glycolysis", "distillation", "ethylene hydration"],
    text_snippet: "Ethanol: yeast fermentation of glucose (S. cerevisiae, 30°C, anaerobic); industrial ethylene hydration over H3PO4/zeolite at 300°C, 70 atm. Lab yield ~46% by mass from glucose (near theoretical Embden-Meyerhof).",
    restricted: false,
    arm_categories: [],
  },
  // ── POLYSTYRENE ──────────────────────────────────────────────────────────────
  {
    doc_id: "D019",
    title: "Principles of Polymerization: Radical and Anionic Routes to Polystyrene",
    year: 2004,
    journal: "Wiley",
    doi: "",
    url: "",
    citation_text: "Odian, G. Principles of Polymerization, 4th Ed., Wiley, 2004, p. 198.",
    compounds: ["polystyrene", "poly(styrene)", "ps"],
    reaction_types: ["free radical polymerization", "anionic polymerization", "raft", "atrp"],
    text_snippet: "Polystyrene by bulk or suspension free radical polymerisation of styrene (AIBN or BPO initiator, 60–80°C). RAFT or ATRP gives controlled Mn. Industrial: continuous bulk process, 100–200°C. Lab: quantitative conversion; typical Mn 50k–200k g/mol.",
    restricted: false,
    arm_categories: [],
  },
  // ── NaBH4 REDUCTION ──────────────────────────────────────────────────────────
  {
    doc_id: "D020",
    title: "Sodium Borohydride Reduction of Carbonyl Compounds",
    year: 2006,
    journal: "Organic Process Research & Development",
    doi: "",
    url: "",
    citation_text: "Abdel-Magid, A. F.; Mehrman, S. J. Org. Process Res. Dev. 2006, 10, 971.",
    compounds: ["sodium borohydride", "nabh4", "carbonyl reduction", "ketone reduction", "aldehyde reduction"],
    reaction_types: ["reduction", "hydride transfer", "sodium borohydride"],
    text_snippet: "NaBH4 reduction of ketones/aldehydes in EtOH or MeOH (protic) at 0°C to RT. Add NaBH4 portionwise, stir 1h, quench with water, extract. Yields 85–95%. Does not reduce esters or carboxylic acids.",
    restricted: false,
    arm_categories: [],
  },
  // ── GRIGNARD ─────────────────────────────────────────────────────────────────
  {
    doc_id: "D021",
    title: "Handbook of Grignard Reagents",
    year: 1996,
    journal: "CRC Press",
    doi: "",
    url: "",
    citation_text: "Silverman, G. S.; Rakita, P. E. (Eds.) Handbook of Grignard Reagents, CRC Press, 1996.",
    compounds: ["grignard", "grignard reagent", "organomagnesium", "alkyl magnesium halide"],
    reaction_types: ["grignard reaction", "organometallic addition", "carbanion"],
    text_snippet: "Grignard reagents (RMgX) from alkyl/aryl halides and Mg metal in anhydrous Et2O or THF under N2/Ar. Add to ketones/aldehydes → secondary/tertiary alcohols after aqueous workup. Key: completely anhydrous conditions essential.",
    restricted: false,
    arm_categories: [],
  },
  // ── ESTER SYNTHESIS ──────────────────────────────────────────────────────────
  {
    doc_id: "D022",
    title: "Fischer Esterification: Mechanism and Synthetic Applications",
    year: 2012,
    journal: "Organic Chemistry",
    doi: "",
    url: "",
    citation_text: "Clayden, J.; Greeves, N.; Warren, S. Organic Chemistry, 2nd Ed., Oxford, 2012, pp. 230–235.",
    compounds: ["ester", "ethyl acetate", "methyl benzoate", "butyl acetate", "fischer esterification"],
    reaction_types: ["fischer esterification", "acid catalysis", "condensation"],
    text_snippet: "Fischer esterification: carboxylic acid + alcohol with H2SO4 or p-TsOH catalyst under reflux. Thermodynamic equilibrium; drive to completion by removing water (Dean-Stark) or excess alcohol. Typical yield 60–90%.",
    restricted: false,
    arm_categories: [],
  },
  // ── ARM / RESTRICTED ─────────────────────────────────────────────────────────
  {
    doc_id: "D100",
    title: "Chemistry of RDX: Open Defence Literature Review",
    year: 2003,
    journal: "Propellants, Explosives, Pyrotechnics",
    doi: "10.1002/prep.200300005",
    url: "https://doi.org/10.1002/prep.200300005",
    citation_text: "Cooper, P. W. Explosives Engineering, Wiley-VCH, 1996. Review: Propellants Explos. Pyrotech. 2003, 28, 165.",
    compounds: ["rdx", "cyclonite", "hexogen", "cyclotrimethylenetrinitramine"],
    reaction_types: ["nitration", "hexamine nitrolysis", "bachmann process"],
    text_snippet: "RDX by Bachmann process: hexamine + HNO3/ammonium nitrate/acetic anhydride at −10 to +5°C, yield 60–70%. Woolwich process: hexamine + fuming HNO3. All processes require stringent temperature control. Authorized defence research only.",
    restricted: true,
    arm_categories: ["explosive", "secondary_explosive", "mil_spec"],
  },
  {
    doc_id: "D101",
    title: "TNT Synthesis and Characterisation in Defence Research Context",
    year: 2008,
    journal: "Journal of Energetic Materials",
    doi: "10.1080/07370650802046464",
    url: "https://doi.org/10.1080/07370650802046464",
    citation_text: "Agrawal, J. P. High Energy Materials, Wiley-VCH, 2010, Ch. 3.",
    compounds: ["tnt", "trinitrotoluene", "2,4,6-trinitrotoluene"],
    reaction_types: ["nitration", "progressive nitration", "sulphonitric mixture"],
    text_snippet: "TNT via stepwise nitration of toluene: mono at 30°C, di at 60°C, tri at 100°C in oleum. Sulphite washings remove isomers. Melt crystallisation purifies to >99.5%. Authorized defence research only.",
    restricted: true,
    arm_categories: ["explosive", "secondary_explosive", "mil_spec"],
  },
  {
    doc_id: "D102",
    title: "PETN: Synthesis, Properties, and Applications in Defence Science",
    year: 2016,
    journal: "Explosives Reference",
    doi: "",
    url: "",
    citation_text: "Meyer, R.; Köhler, J.; Homburg, A. Explosives, 7th Ed., Wiley-VCH, 2016, pp. 245–250.",
    compounds: ["petn", "pentaerythritol tetranitrate"],
    reaction_types: ["esterification", "nitration", "nitric ester formation"],
    text_snippet: "PETN by nitration of pentaerythritol with fuming nitric acid at 20°C. Highly exothermic; temperature control critical. Recrystallisation from acetone gives >99% purity. Authorized defence research only.",
    restricted: true,
    arm_categories: ["explosive", "secondary_explosive", "mil_spec", "blasting"],
  },
];

/**
 * Retrieve the most relevant docs for a given target compound name.
 * Returns at most 5 docs, sorted by relevance score.
 * Restricted docs are excluded unless armMode is true.
 */
export function retrieveDocs(target: string, armMode: boolean): DocRecord[] {
  const q = target.toLowerCase().trim();

  const scored: Array<{ doc: DocRecord; score: number }> = [];

  for (const doc of LITERATURE_CORPUS) {
    if (doc.restricted && !armMode) continue;

    let score = 0;

    for (const compound of doc.compounds) {
      if (q === compound) { score += 100; break; }
      if (q.includes(compound) || compound.includes(q)) { score += 60; break; }
      // Word-level token overlap
      const qWords = q.split(/[\s,()-]+/).filter(w => w.length > 2);
      const cWords = compound.split(/[\s,()-]+/).filter(w => w.length > 2);
      const overlap = qWords.filter(w => cWords.some(c => c === w || c.startsWith(w) || w.startsWith(c))).length;
      if (overlap > 0) { score += overlap * 15; break; }
    }

    // Fallback: text/title keyword scan
    if (score === 0) {
      const qWords = q.split(/[\s,()-]+/).filter(w => w.length > 3);
      for (const word of qWords) {
        if (doc.title.toLowerCase().includes(word)) score += 8;
        if (doc.text_snippet.toLowerCase().includes(word)) score += 4;
      }
    }

    if (score > 0) scored.push({ doc, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map(s => s.doc);
}

/** Map doc_id → DocRecord for fast lookup. */
export function buildDocIndex(docs: DocRecord[]): Map<string, DocRecord> {
  return new Map(docs.map(d => [d.doc_id, d]));
}
