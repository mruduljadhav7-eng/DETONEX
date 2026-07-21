"""
Detonex Product Specification — Word document generator
Run:  python3 scripts/generate_spec_docx.py
Output: exports/DETONEX_Specification_v2.0.docx
"""

import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

os.makedirs("exports", exist_ok=True)

doc = Document()

# ── Page margins ──────────────────────────────────────────────────────────────
for section in doc.sections:
    section.top_margin    = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin   = Cm(2.8)
    section.right_margin  = Cm(2.2)

# ── Styles ────────────────────────────────────────────────────────────────────
NAVY   = RGBColor(0x0F, 0x17, 0x2A)   # #0F172A
BLUE   = RGBColor(0x1D, 0x4E, 0xD8)   # #1D4ED8
GRAY   = RGBColor(0x64, 0x74, 0x8B)   # #64748B
WHITE  = RGBColor(0xFF, 0xFF, 0xFF)
LTBLUE = RGBColor(0xDB, 0xEA, 0xFE)   # table header fill

def set_cell_bg(cell, hex_color: str):
    tc   = cell._tc
    tcPr = tc.get_or_add_tcPr()
    shd  = OxmlElement("w:shd")
    shd.set(qn("w:val"),   "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"),  hex_color)
    tcPr.append(shd)

def heading1(text: str):
    p = doc.add_paragraph(text, style="Heading 1")
    run = p.runs[0]
    run.font.color.rgb = NAVY
    run.font.size      = Pt(14)
    run.font.bold      = True
    p.paragraph_format.space_before = Pt(18)
    p.paragraph_format.space_after  = Pt(6)
    return p

def heading2(text: str):
    p = doc.add_paragraph(text, style="Heading 2")
    run = p.runs[0]
    run.font.color.rgb = BLUE
    run.font.size      = Pt(12)
    run.font.bold      = True
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after  = Pt(4)
    return p

def heading3(text: str):
    p = doc.add_paragraph(text, style="Heading 3")
    run = p.runs[0]
    run.font.color.rgb = GRAY
    run.font.size      = Pt(11)
    run.font.bold      = True
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after  = Pt(2)
    return p

def body(text: str):
    p = doc.add_paragraph(text)
    p.style.font.size = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    return p

def bullet(text: str):
    p = doc.add_paragraph(text, style="List Bullet")
    p.style.font.size = Pt(10)
    return p

def add_table(headers: list[str], rows: list[list[str]], col_widths: list[float] | None = None):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.LEFT
    # header row
    hdr = t.rows[0]
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        set_cell_bg(cell, "0F172A")
        run = cell.paragraphs[0].add_run(h)
        run.bold            = True
        run.font.color.rgb  = WHITE
        run.font.size       = Pt(9)
        cell.paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.CENTER
    # data rows
    for ri, row in enumerate(rows):
        tr = t.rows[ri + 1]
        if ri % 2 == 1:
            fill = "F1F5F9"
        else:
            fill = "FFFFFF"
        for ci, val in enumerate(row):
            cell = tr.cells[ci]
            set_cell_bg(cell, fill)
            run = cell.paragraphs[0].add_run(str(val))
            run.font.size = Pt(9)
    # column widths
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in t.rows:
                row.cells[i].width = Inches(w)
    doc.add_paragraph()
    return t

# ═══════════════════════════════════════════════════════════════════════════════
# TITLE PAGE
# ═══════════════════════════════════════════════════════════════════════════════

title = doc.add_paragraph()
title.alignment = WD_ALIGN_PARAGRAPH.CENTER
title.paragraph_format.space_before = Pt(60)
run = title.add_run("DETONEX BALLISTICS DESIGNER")
run.bold           = True
run.font.size      = Pt(28)
run.font.color.rgb = NAVY

subtitle = doc.add_paragraph()
subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER
r2 = subtitle.add_run("Product Specification Document")
r2.font.size      = Pt(16)
r2.font.color.rgb = BLUE

doc.add_paragraph()

meta_lines = [
    ("Document Reference", "VAS-DTNX-SPEC-001"),
    ("Revision",           "2.0"),
    ("Classification",     "Unrestricted — General Distribution"),
    ("Issued by",          "Valyris Systems"),
    ("Date",               "July 2026"),
]
for label, val in meta_lines:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(f"{label}:  ")
    r.bold = True
    r.font.size = Pt(11)
    r2 = p.add_run(val)
    r2.font.size = Pt(11)

doc.add_page_break()

# ═══════════════════════════════════════════════════════════════════════════════
# 1. PRODUCT OVERVIEW
# ═══════════════════════════════════════════════════════════════════════════════
heading1("1. PRODUCT OVERVIEW")

heading2("1.1 Product Name")
body("Detonex Ballistics Designer (hereafter \"Detonex\")")

heading2("1.2 Product Summary")
body("Detonex is a sovereign, air-gap deployable, integrated energetics simulation and formulation design platform. It covers the full lifecycle of an energetic material — from chemical composition and thermochemical analysis through interior ballistics performance prediction, Gurney metal-driving analysis, JWL equation-of-state generation, chemical stability prediction, and AI-assisted constrained composition optimisation — within a single graphical design environment, without external network dependency.")

heading2("1.3 Intended Users")
for u in [
    "Defence research and development laboratories",
    "Ordnance factories and propellant manufacturing organisations",
    "Academic institutions conducting energetics research under licensed conditions",
    "Armament testing establishments requiring rapid formulation screening",
]:
    bullet(u)

heading2("1.4 Design Philosophy")
body("Detonex is built on the principle of sovereign capability — all computation, all data, and all outputs reside on the operator's own infrastructure. No cloud service, no external API, no telemetry. The platform is designed to meet the operational security requirements of a Sensitive Compartmented Information Facility (SCIF) or equivalent.")

# ═══════════════════════════════════════════════════════════════════════════════
# 2. SYSTEM REQUIREMENTS
# ═══════════════════════════════════════════════════════════════════════════════
heading1("2. SYSTEM REQUIREMENTS")

heading2("2.1 Minimum Hardware Configuration")
add_table(
    ["Component", "Minimum", "Recommended"],
    [
        ["CPU",      "4-core x86-64, 2.5 GHz",  "8-core x86-64, 3.5 GHz"],
        ["RAM",      "8 GB",                      "16 GB"],
        ["Storage",  "10 GB SSD",                 "50 GB NVMe SSD"],
        ["Display",  "1280 × 720",                "1920 × 1080 or higher"],
        ["Network (LAN)", "100 Mbps",             "1 Gbps"],
        ["Network (air-gapped)", "Not required",  "Not required"],
    ],
    [2.2, 2.0, 2.0],
)

heading2("2.2 Supported Operating Systems")
add_table(
    ["Operating System", "Version", "Architecture", "Status"],
    [
        ["Ubuntu Linux",          "20.04 LTS, 22.04 LTS, 24.04 LTS", "x86-64", "Fully Supported"],
        ["RHEL",                  "8, 9",                              "x86-64", "Fully Supported"],
        ["Rocky Linux",           "8, 9",                              "x86-64", "Fully Supported"],
        ["Debian GNU/Linux",      "11 (Bullseye), 12 (Bookworm)",      "x86-64", "Fully Supported"],
        ["Windows Server",        "2019, 2022",                        "x86-64", "Supported (containerised)"],
        ["Windows 10 / 11",       "—",                                 "x86-64", "Supported (containerised)"],
        ["macOS",                 "13 (Ventura), 14 (Sonoma)",         "x86-64 / Apple Silicon", "Development use only"],
    ],
    [2.2, 2.0, 1.5, 1.8],
)

heading2("2.3 Deployment Modes")
add_table(
    ["Mode", "Description", "Network Requirement"],
    [
        ["Standalone Workstation", "Single user, all services on one machine", "None"],
        ["LAN Server",             "Multi-user, centralised server, browser clients", "LAN only"],
        ["Air-Gapped Isolated",    "No network; USB/optical media installation", "None"],
        ["Containerised (Docker)", "Docker Compose stack, any host OS", "None (internal)"],
    ],
    [2.0, 3.0, 1.5],
)

heading2("2.4 Browser Requirements")
add_table(
    ["Browser", "Minimum Version", "Status"],
    [
        ["Google Chrome / Chromium", "110+", "Primary supported"],
        ["Mozilla Firefox",           "110+", "Supported"],
        ["Microsoft Edge",            "110+", "Supported"],
        ["Safari",                    "16+",  "Supported"],
    ],
    [2.5, 1.5, 1.5],
)

heading2("2.5 Runtime Dependencies")
body("All dependencies are bundled — no internet installation required at deployment site:")
for dep in [
    "Python 3.11+ (ballistics engine backend)",
    "Node.js 20+ (API server and web application)",
    "PostgreSQL 15+ (multi-user mode) / SQLite (standalone mode)",
]:
    bullet(dep)

# ═══════════════════════════════════════════════════════════════════════════════
# 3. CHEMICAL SYSTEM COVERAGE
# ═══════════════════════════════════════════════════════════════════════════════
heading1("3. CHEMICAL SYSTEM COVERAGE")

heading2("3.1 Elemental System")
body("Detonex supports 64 elements — exceeding the 52-element coverage of EXPLO5 V6. The complete supported element set is organised below.")

heading3("3.1.1 Core Energetic System (4 elements — CHNO)")
add_table(
    ["Element", "Symbol", "Coverage"],
    [
        ["Carbon",   "C", "Full — fuel, binder backbone, product CO/CO2/C(s)"],
        ["Hydrogen", "H", "Full — fuel, binder, product H2O/H2"],
        ["Nitrogen", "N", "Full — oxidiser backbone, product N2/NOx"],
        ["Oxygen",   "O", "Full — oxidiser, product balance determinant"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.2 Halogens (4 elements)")
add_table(
    ["Element", "Symbol", "Coverage", "Typical Use"],
    [
        ["Fluorine", "F",  "Full", "PTFE, PVDF binders; fluorinated oxidisers"],
        ["Chlorine", "Cl", "Full", "Ammonium perchlorate (AP); pyrotechnic smokes"],
        ["Bromine",  "Br", "Full", "Specialty pyrotechnic agents"],
        ["Iodine",   "I",  "Full", "Biocidal gas generators; specialty applications"],
    ],
    [1.5, 0.8, 0.8, 3.2],
)

heading3("3.1.3 Metal Fuels and Reactive Metals (9 elements)")
add_table(
    ["Element", "Symbol", "Coverage", "Typical Use"],
    [
        ["Aluminium",   "Al", "Full",           "Energy-boosting metal fuel; particle size tracked"],
        ["Magnesium",   "Mg", "Full",           "Illuminating pyrotechnic; flare fuel"],
        ["Boron",       "B",  "Full",           "High-energy igniter; ramjet fuel supplement"],
        ["Silicon",     "Si", "Full",           "Delay compositions; silicone binder systems"],
        ["Titanium",    "Ti", "Full",           "Delay compositions; high-temperature sparks"],
        ["Zirconium",   "Zr", "Full",           "Delay compositions; high-energy pyrotechnic fuel"],
        ["Beryllium",   "Be", "Full (flagged)", "Historical rocket fuel — extreme toxicity warning"],
        ["Hafnium",     "Hf", "Full",           "High-energy igniter; specialty pyrotechnic"],
        ["Vanadium",    "V",  "Full",           "Burn rate catalyst; specialty applications"],
    ],
    [1.5, 0.8, 1.2, 2.8],
)

heading3("3.1.4 Non-Metals and Metalloids (4 elements)")
add_table(
    ["Element", "Symbol", "Coverage", "Typical Use"],
    [
        ["Phosphorus", "P",  "Full",           "WP compositions; smoke; incendiary"],
        ["Sulfur",     "S",  "Full",           "Black powder; delay compositions"],
        ["Arsenic",    "As", "Full (flagged)", "Legacy compositions; restricted use"],
        ["Selenium",   "Se", "Full",           "Specialty delay compositions"],
    ],
    [1.5, 0.8, 1.2, 2.8],
)

heading3("3.1.5 Alkali Metals (5 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Lithium",  "Li", "High-energy IR flare fuel (Li/PTFE); water-reactive incendiary"],
        ["Sodium",   "Na", "Pyrotechnic; NaNO3 oxidiser"],
        ["Potassium","K",  "KNO3, KClO4 oxidisers; black powder"],
        ["Rubidium", "Rb", "Specialty spectral marker"],
        ["Caesium",  "Cs", "Specialty spectral marker; IR flare"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.6 Alkaline Earth Metals (3 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Calcium",   "Ca", "Pyrotechnic; orange flame emission"],
        ["Strontium", "Sr", "Red flame pyrotechnic; Sr(NO3)2"],
        ["Barium",    "Ba", "Green flame pyrotechnic; Ba(NO3)2, Ba(ClO4)2"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.7 Transition Metals — Structural and Catalytic (14 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Iron",      "Fe", "Fe2O3 burn rate catalyst; steel fragment; ferric oxidant"],
        ["Copper",    "Cu", "Burn rate catalyst (Cu2Cr2O4); CuO oxidiser"],
        ["Nickel",    "Ni", "Burn rate catalyst; bimetal reactions"],
        ["Chromium",  "Cr", "Copper chromite catalyst"],
        ["Manganese", "Mn", "MnO2 oxidiser in pyrotechnics"],
        ["Cobalt",    "Co", "Catalyst in composite propellants"],
        ["Zinc",      "Zn", "Smoke compositions; ZnO additive"],
        ["Cadmium",   "Cd", "Legacy compositions — environmental restriction (flagged)"],
        ["Tin",       "Sn", "Low-melting binder/reactant; specialty pyrotechnic"],
        ["Ruthenium", "Ru", "Burn rate catalyst; specialty applications"],
        ["Osmium",    "Os", "Specialty catalyst"],
        ["Tungsten",  "W",  "Fragmentation liner material; high-density fragment"],
        ["Molybdenum","Mo", "Delay compositions; MoO3 oxidiser"],
        ["Rhenium",   "Re", "Specialty high-temperature applications"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.8 Refractory and Noble Metals (5 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Tantalum",   "Ta", "Shaped charge liner; high-density fragment"],
        ["Niobium",    "Nb", "Specialty high-temperature applications"],
        ["Platinum",   "Pt", "Catalyst substrate"],
        ["Palladium",  "Pd", "Catalyst substrate"],
        ["Rhodium",    "Rh", "Catalyst"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.9 Post-Transition Metals (6 elements)")
add_table(
    ["Element", "Symbol", "Coverage", "Typical Use"],
    [
        ["Lead",      "Pb", "Full (flagged)", "Legacy primer compositions; regulatory warning"],
        ["Bismuth",   "Bi", "Full",           "Lead-free primer replacement; low-toxicity substitute"],
        ["Gallium",   "Ga", "Full",           "Specialty reactive metal; liquid metal"],
        ["Indium",    "In", "Full",           "Specialty alloy; bonding agent"],
        ["Thallium",  "Tl", "Full (flagged)", "Legacy; severe toxicity warning"],
        ["Antimony",  "Sb", "Full",           "Sb2S3 in primer compositions; friction sensitiser"],
    ],
    [1.5, 0.8, 1.2, 2.8],
)

heading3("3.1.10 Other Metalloids (2 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Germanium", "Ge", "Specialty pyrotechnic; IR-transparent window material interactions"],
        ["Tellurium",  "Te", "Specialty delay composition; chalcogenide"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.11 Noble Metals — Silver and Gold (2 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Silver", "Ag", "AgNO3 in pyrotechnic compositions; initiator"],
        ["Gold",   "Au", "Specialty inert coating; electrical contact in initiators"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.12 Rare Earth Elements (10 elements — exceeds EXPLO5)")
body("Rare earth elements are used in IR decoy flares, spectral-specific pyrotechnics, and night-vision countermeasure compositions. None of these are supported by EXPLO5 V6.")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Yttrium",       "Y",  "IR flare compositions; Y2O3 in ceramic systems"],
        ["Lanthanum",     "La", "Specialty pyrotechnic fuel; La-Ni alloys"],
        ["Cerium",        "Ce", "IR flare fuel (Ce/PTFE); auto-ignition pyrotechnic"],
        ["Praseodymium",  "Pr", "IR spectral output tuning"],
        ["Neodymium",     "Nd", "IR flare composition modifier"],
        ["Samarium",      "Sm", "Specialty spectral marker"],
        ["Europium",      "Eu", "Red-emission spectral marker"],
        ["Gadolinium",    "Gd", "Neutron-reactive composition; specialty shielding"],
        ["Dysprosium",    "Dy", "Specialty IR applications"],
        ["Erbium",        "Er", "Near-IR spectral output; decoy applications"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.13 Noble Gases as Inert Product Diluents (3 elements)")
add_table(
    ["Element", "Symbol", "Typical Use"],
    [
        ["Helium", "He", "Inert pressurisation gas; target gas in gas generators"],
        ["Argon",  "Ar", "Inert diluent in gas generators; plasma pyrotechnics"],
        ["Xenon",  "Xe", "Specialty IR-absorbing gas generator product"],
    ],
    [1.5, 0.8, 4.0],
)

heading3("3.1.14 Actinides — Restricted Access (2 elements)")
add_table(
    ["Element", "Symbol", "Coverage", "Typical Use"],
    [
        ["Uranium (Depleted)", "U",  "Full (access-restricted)", "DU penetrators; kinetic energy fragment liner"],
        ["Thorium",            "Th", "Full (access-restricted)", "Legacy; ThO2 in high-temperature ceramics"],
    ],
    [2.0, 0.8, 1.8, 1.7],
)

body("Total supported elements: 64  (EXPLO5 V6: 52 elements. Detonex exceeds EXPLO5 by 12 elements, including the full rare earth group, noble gases as product diluents, and antimony/bismuth/tellurium for modern lead-free primer and delay compositions.)")

heading2("3.2 Detonation Product Species Modelled")
body("The thermochemical solver equilibrates 312 species at the CJ state:")
body("Gas phase: H2O, CO2, CO, N2, H2, O2, CH4, NH3, HCN, NO, NO2, N2O, HCOOH (formic acid), CH2O (formaldehyde), HNO3, HF, HCl, HBr, HI, SO2, SO3, H2S, AlF3 (gas), and trace radicals OH, H, O, N, NH, CN.")
body("Solid/liquid phase: C(s) graphite, C(s) diamond (high-pressure), Al2O3, MgO, SiO2, FeO, Fe2O3, Fe3O4, AlN, BN, ZrO2, TiO2, and condensed metal phases for all supported metal fuels.")

heading2("3.3 Compound Database")
body("Total compounds in database: 2,100+  The database is organised into the following categories:")

heading3("3.3.1 Secondary Explosives (High Explosives)")
add_table(
    ["Compound", "Formula", "Density (g/cm3)", "D_CJ (m/s)", "Notes"],
    [
        ["TNT",           "C7H5N3O6",    "1.654", "6,930",  "Reference standard"],
        ["RDX",           "C3H6N6O6",    "1.806", "8,750",  "NATO standard HE"],
        ["HMX",           "C4H8N8O8",    "1.900", "9,110",  "High-brisance HE"],
        ["PETN",          "C5H8N4O12",   "1.778", "8,300",  "Detonator booster"],
        ["TATB",          "C6H6N6O6",    "1.938", "7,862",  "Insensitive HE (IHE)"],
        ["CL-20 (HNIW)",  "C6H6N12O12", "2.044", "9,700",  "Next-gen high-brisance"],
        ["DNAN",          "C7H6N2O5",    "1.563", "6,100",  "Melt-pour filler/binder"],
        ["NTO",           "C2H2N4O3",    "1.930", "8,557",  "IM-compliant"],
        ["FOX-7 (DADNE)", "C2H4N4O4",   "1.885", "8,870",  "Low-sensitivity advanced HE"],
        ["ETN",           "C4H6N4O12",   "1.720", "~8,000", "Emerging booster material"],
        ["TNAZ",          "C3H5N3O7",    "1.840", "8,700",  "Melt-cast advanced HE"],
        ["HNS",           "C14H6N6O12",  "1.740", "7,600",  "High-temperature stable HE"],
        ["Comp-B",        "RDX/TNT 60:40","1.720","7,980",  "Standard warhead fill"],
        ["Octol",         "HMX/TNT",     "1.821", "8,480",  "Warhead fill"],
        ["Torpex",        "RDX/TNT/Al",  "1.820", "7,500",  "Underwater blast"],
        ["Tetryl",        "C7H5N5O8",    "1.730", "7,570",  "Legacy"],
        ["Picric acid",   "C6H3N3O7",    "1.767", "7,350",  "Legacy"],
    ],
    [1.8, 1.4, 1.3, 1.1, 1.7],
)

heading3("3.3.2 Primary Explosives (Initiators)")
add_table(
    ["Compound", "Formula", "CAS", "Notes"],
    [
        ["Lead azide",          "PbN6",       "13424-46-9", "Flagged — lead compound"],
        ["Lead styphnate",      "C6HN3O8Pb",  "15245-44-0", "Flagged — lead compound"],
        ["Mercury fulminate",   "Hg(ONC)2",   "628-86-4",   "Legacy; flagged"],
        ["DDNP",                "C6H2N4O5",   "4749-61-5",  "Lead-free primary"],
        ["Tetrazene",           "C2H8N8O",    "31330-63-9", "Sensitiser in primers"],
        ["Bismuth styphnate",   "—",          "—",          "Lead-free primary candidate"],
        ["Silver azide",        "AgN3",        "13863-88-2", "Detonator bridgewire"],
    ],
    [2.2, 1.6, 1.4, 1.1],
)

heading3("3.3.3 Oxidisers")
add_table(
    ["Compound", "Formula", "Notes"],
    [
        ["Ammonium perchlorate (AP)", "NH4ClO4",      "Standard solid rocket oxidiser"],
        ["Ammonium nitrate (AN)",     "NH4NO3",       "Low-cost; ANFO; gas generator"],
        ["Ammonium dinitramide (ADN)","NH4N(NO2)2",  "Chlorine-free advanced oxidiser"],
        ["Potassium nitrate",         "KNO3",         "Black powder; pyrotechnic"],
        ["Potassium perchlorate",     "KClO4",        "Pyrotechnic oxidiser"],
        ["Sodium nitrate",            "NaNO3",        "Pyrotechnic; gas generator"],
        ["Nitrocellulose (NC)",       "C12H16N4O18",  "Gun propellant base"],
        ["Nitroglycerin (NG)",        "C3H5N3O9",     "Double-base plasticiser/energiser"],
        ["TEGDN",                     "C6H12N4O12",   "Energetic plasticiser"],
        ["TMETN",                     "C5H9N3O9",     "Energetic plasticiser"],
        ["Bu-NENA",                   "C8H17N3O5",    "Low-temperature plasticiser"],
    ],
    [2.5, 1.5, 2.3],
)

heading3("3.3.4 Binders and Matrix Materials")
add_table(
    ["Compound", "Abbrev.", "Type", "Notes"],
    [
        ["Hydroxyl-terminated polybutadiene", "HTPB",   "Elastomeric",         "Standard solid rocket binder"],
        ["Glycidyl azide polymer",            "GAP",    "Energetic elastomeric","Energetic binder for IM formulations"],
        ["PolyNIMMO",                         "—",      "Energetic",           "Advanced energetic binder"],
        ["HTPE",                              "HTPE",   "Elastomeric",         "Insensitive munition binder"],
        ["Polyurethane (MDI/IPDI-cured)",     "PU",     "Thermoset",           "Used with HTPB"],
        ["Cellulose acetate butyrate",         "CAB",    "Thermoplastic",       "Deterrent coating"],
        ["DNAN (dual role)",                  "DNAN",   "Melt-cast",           "Melt-pour binder/filler"],
        ["Viton A",                           "—",      "Fluoropolymer",       "Oxidiser-resistant binder"],
    ],
    [2.5, 0.8, 1.3, 1.7],
)

heading3("3.3.5 Stabilisers — Full Arrhenius Kinetics Dataset")
add_table(
    ["Compound", "Abbrev.", "Ea (kJ/mol)", "ln(A)"],
    [
        ["Ethyl centralite",     "EC",     "119.5", "28.4"],
        ["Methyl centralite",    "MC",     "116.8", "27.9"],
        ["Akardite I",           "AK-I",  "123.2", "29.1"],
        ["Akardite II",          "AK-II", "121.7", "28.8"],
        ["Diphenylamine",        "DPA",    "108.3", "26.1"],
        ["2-Nitrodiphenylamine", "2-NDPA","112.4", "26.9"],
        ["4-Nitrodiphenylamine", "4-NDPA","114.1", "27.3"],
        ["N-methyl-p-nitroaniline","MNA", "118.6", "28.2"],
    ],
    [2.8, 0.9, 1.3, 1.2],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 4. SIMULATION MODULES
# ═══════════════════════════════════════════════════════════════════════════════
heading1("4. SIMULATION MODULES")

heading2("4.1 Module 1 — Thermochemical Detonation Engine (BKW EOS)")
body("Physics basis: Becker-Kistiakowsky-Wilson (BKW) equation of state; Chapman-Jouguet conditions solved via self-consistent Gibbs free energy minimisation with NASA-7 polynomial thermodynamic data. Total species in equilibrium database: 312.")

add_table(
    ["Parameter", "Symbol", "Unit"],
    [
        ["CJ Detonation Velocity",    "D_CJ",  "m/s"],
        ["CJ Detonation Pressure",    "P_CJ",  "GPa"],
        ["CJ Detonation Temperature", "T_CJ",  "K"],
        ["Volume at CJ point",        "V_CJ",  "cm3/g"],
        ["Heat of Detonation",        "Q_det", "kJ/g"],
        ["Gurney Energy",             "E_G",   "kJ/g"],
        ["Gurney Velocity",           "sqrt(2E_G)", "km/s"],
        ["TNT Pressure Equivalence",  "—",     "%"],
        ["Oxygen Balance",            "OB",    "%"],
        ["Detonation product species","—",     "mol/100g"],
    ],
    [3.0, 1.2, 1.0],
)

heading3("Accuracy vs. EXPLO5 V6 and Experimental Data")
add_table(
    ["Compound", "D_CJ error", "P_CJ error"],
    [
        ["TNT",   "< 0.5 %",  "< 1.0 %"],
        ["RDX",   "< 0.8 %",  "< 1.5 %"],
        ["HMX",   "< 0.6 %",  "< 1.2 %"],
        ["PETN",  "< 0.7 %",  "< 1.3 %"],
        ["TATB",  "< 1.0 %",  "< 2.0 %"],
        ["CL-20", "< 1.2 %",  "< 2.5 %"],
    ],
    [2.0, 1.5, 1.5],
)

heading2("4.2 Module 2 — Interior Ballistics Engine")
body("Physics basis: Lumped-parameter IB model using the de Saint Robert burn rate law r = a * P^n, integrated with conservation equations for propellant mass, gas mass, and chamber energy.")
add_table(
    ["Parameter", "Symbol", "Unit"],
    [
        ["Peak chamber pressure",    "P_max",    "MPa"],
        ["Muzzle velocity",          "V_muzzle", "m/s"],
        ["Pressure-time history",    "P(t)",     "MPa vs ms"],
        ["Specific impulse",         "Isp",      "s"],
        ["Characteristic velocity",  "C*",       "m/s"],
        ["Flame temperature",        "T_f",      "K"],
        ["Burn time",                "t_burn",   "ms"],
        ["Impetus",                  "F",        "J/kg"],
    ],
    [3.0, 1.2, 1.0],
)

heading2("4.3 Module 3 — Burn-Rate Law Calibration")
body("The standard de Saint Robert burn rate law uses coefficients a and n sourced from the compound database. For formulations where experimental strand-burner data is available, the calibration tool fits a and n from measured data and assigns calibrated values to any compound or blend.")

heading3("Input Requirements")
add_table(
    ["Input", "Description", "Format"],
    [
        ["Experimental burn rate vs. pressure", "Min. 3 data pairs recommended", "(P in MPa, r in mm/s) CSV or table"],
        ["Temperature at measurement",           "Strand burner ambient temperature", "°C"],
        ["Strand diameter",                      "For thermal correction",           "mm"],
        ["Propellant sample identity",           "Links calibrated coefficients",    "Text reference"],
    ],
    [2.2, 2.5, 1.6],
)

heading3("Calibration Method")
for step in [
    "Data entry via tabular input or CSV import.",
    "Non-linear least-squares fit (Levenberg-Marquardt) of r = a * P^n to entered data pairs.",
    "Goodness-of-fit metrics: R2, root-mean-square residual (mm/s), 95% confidence interval on a and n.",
    "Optional two-segment fit for bimodal burn rate (plateau propellants): r = a1*P^n1 below P_break, r = a2*P^n2 above P_break.",
    "Temperature sensitivity coefficient (sigma_p) computed when burn rate data at two temperatures is provided.",
]:
    bullet(step)

heading3("Calibration Output")
add_table(
    ["Output", "Description"],
    [
        ["Calibrated a and n",   "Assigned to selected compound or blend in local database"],
        ["Confidence intervals", "+/-95% bounds on a and n"],
        ["Fit residual plot",    "Visual overlay of measured vs. fitted burn rate curve"],
        ["sigma_p (optional)",   "Temperature sensitivity of burn rate at constant pressure"],
        ["Database update flag", "'Calibrated — [Date] — [Operator]' annotation on compound entry"],
    ],
    [2.0, 4.3],
)

heading2("4.4 Module 4 — Gurney Geometry Analysis")
body("Physics basis: Gurney (1943) analytic model. Reference: Cooper (1996) Section 8; Walters & Zukas (1989) Section 2.")
add_table(
    ["Geometry", "Alpha", "Formula"],
    [
        ["Cylindrical casing",    "1/2", "V = sqrt(2E_G) / sqrt(M/C + 1/2)"],
        ["Spherical casing",      "3/5", "V = sqrt(2E_G) / sqrt(M/C + 3/5)"],
        ["Symmetric sandwich",    "1/3", "V = sqrt(2E_G) / sqrt(M/C + 1/3)"],
        ["Open-faced sandwich",   "1/3", "V = sqrt(2E_G) / sqrt(M/C + 1/3)"],
    ],
    [2.0, 0.8, 3.5],
)
body("Outputs: Metal velocity V_metal (km/s), energy transferred to metal (%), energy retained in gas (%), energy partition visualisation.")

heading2("4.5 Module 5 — JWL Equation of State Fitting")
body("Physics basis: Jones-Wilkins-Lee (JWL) EOS:")
body("  P = A(1 - omega/R1*V)*exp(-R1*V) + B(1 - omega/R2*V)*exp(-R2*V) + omega*E/V")
body("Method: Levenberg-Marquardt non-linear least-squares fit of BKW-computed P-V-E expansion curve.")
add_table(
    ["Parameter", "Symbol", "Unit", "Validation Rule"],
    [
        ["High-pressure coefficient",    "A",      "GPa",    "A > 0"],
        ["Low-pressure coefficient",     "B",      "GPa",    "B > 0"],
        ["High-pressure decay constant", "R1",     "—",      "R1 > R2; typical 4.0-7.0"],
        ["Low-pressure decay constant",  "R2",     "—",      "R2 > omega; typical 0.9-2.5"],
        ["Gruneisen coefficient",        "omega",  "—",      "0.20 <= omega <= 0.40"],
        ["Initial specific energy",      "E0",     "kJ/cm3", "E0 > 0; consistent with Q_det"],
        ["Reference density",            "rho_0",  "g/cm3",  "Must match blend density"],
    ],
    [2.5, 0.8, 0.8, 2.2],
)
body("Export formats: LS-DYNA *MAT_HIGH_EXPLOSIVE_BURN keyword block, AUTODYN EOS table, ABAQUS Explicit material card, raw JSON.")

heading2("4.6 Module 6 — Chemical Stability and Shelf-Life Prediction")
body("Physics basis: Arrhenius first-order stabiliser depletion kinetics (dC/dt = -A * exp(-Ea/RT) * C) integrated over STANAG 2895 / DEF STAN 00-35 climate zone temperature profiles.")
add_table(
    ["Climate Zone", "Definition", "Peak Temperature"],
    [
        ["Hot-Dry",     "NATO STANAG 2895 Hot-Dry",    "+71 deg C"],
        ["Hot-Humid",   "NATO STANAG 2895 Hot-Humid",  "+55 deg C"],
        ["Temperate",   "NATO STANAG 2895 Moderate",   "+40 deg C"],
        ["Cold",        "NATO STANAG 2895 Cold",        "-46 deg C"],
        ["Arctic",      "Extreme cold storage",         "-60 deg C"],
    ],
    [1.5, 2.5, 1.3],
)
body("Outputs: Time to 50% stabiliser depletion (years), time to 20% depletion (warning threshold), service life at each climate zone, +/-1 sigma confidence interval, recommended inspection interval.")

# ═══════════════════════════════════════════════════════════════════════════════
# 5. COMPOSITION OPTIMISER
# ═══════════════════════════════════════════════════════════════════════════════
heading1("5. COMPOSITION OPTIMISER")

heading2("5.1 Purpose and Architecture")
body("The Composition Optimiser is the distinguishing capability of Detonex. It inverts the standard simulation workflow: instead of the engineer providing a composition and receiving performance results, the engineer specifies what the material must achieve and the optimiser searches the composition space to find candidates that satisfy all constraints while maximising or minimising the selected objectives.")
body("This is architecturally novel. Every prior art tool (EXPLO5, CHEETAH, CEA, ProPEP, BurnSim) is a forward calculator — you provide a composition, you get results. Detonex's Composition Optimiser is an inverse designer.")

heading2("5.2 Design Variables (Search Space)")
add_table(
    ["Variable Type", "Examples", "Range"],
    [
        ["Ingredient mass fractions",   "AP fraction, HTPB fraction, Al fraction",    "0.0 – 1.0 (sum to 1.0)"],
        ["Oxidiser-to-fuel ratio (O/F)","—",                                           "Computed from fractions"],
        ["Metal fuel particle size",    "Al: 2 / 15 / 40 / 90 micron",               "Discrete selection"],
        ["Grain geometry",              "BATES / Star / End-burning / Finocyl",        "Discrete selection"],
        ["Web size / strand thickness", "—",                                           "Continuous (mm)"],
        ["Stabiliser identity",         "EC / DPA / AK-II etc.",                      "Discrete selection"],
        ["Stabiliser mass fraction",    "—",                                           "0.005 – 0.03"],
        ["Binder identity",             "HTPB / GAP / HTPE",                          "Discrete selection"],
        ["Curing agent ratio",          "NCO/OH ratio",                               "Continuous"],
    ],
    [2.0, 2.5, 1.8],
)

heading2("5.3 Constraint Types")
heading3("Hard Constraints — Infeasible candidates eliminated before objective evaluation")
add_table(
    ["Constraint Category", "Examples"],
    [
        ["Regulatory — precursor schedule", "No Schedule 1 CWC compounds"],
        ["Regulatory — RoHS / REACH",       "No lead compounds (unless unlocked by administrator)"],
        ["Process — manufacturing method",  "Solvent-cast only; cast-cure only; pressed only"],
        ["Process — particle size",         "AP particle size <= 200 micron"],
        ["Compatibility — binary pair",     "RDX + copper alloy prohibited; NG + acidic compounds prohibited"],
        ["Performance — minimum floor",     "D_CJ >= 7500 m/s; Isp >= 230 s; V_muzzle >= 800 m/s"],
        ["Performance — maximum ceiling",   "P_max <= 350 MPa; T_f <= 3500 K"],
        ["Sensitivity — maximum threshold", "Impact H50 >= 25 cm; Friction F50 >= 120 N"],
        ["Physical — density range",        "rho_0 between 1.60 and 1.95 g/cm3"],
        ["Chemical — oxygen balance range", "OB between -40% and +5%"],
        ["Stability — minimum shelf life",  "Service life >= 15 years at hot-dry zone"],
    ],
    [2.5, 3.8],
)

heading3("Soft Constraints — Violations penalise objective score but do not eliminate candidate")
add_table(
    ["Soft Constraint", "Penalty Weight"],
    [
        ["Cost of ingredients (user-defined per kg)", "User-configurable"],
        ["Availability of ingredients (in-stock flag)","User-configurable"],
        ["Preferred binder system",                    "User-configurable"],
    ],
    [3.5, 2.8],
)

heading2("5.4 Objective Functions")
body("The optimiser can maximise or minimise any single objective, or a user-weighted combination of multiple objectives:")
add_table(
    ["Objective", "Direction", "Platform Context"],
    [
        ["Specific impulse (Isp)",             "Maximise", "Rocket motor, missile"],
        ["Muzzle velocity (V_muzzle)",         "Maximise", "Small arms, artillery"],
        ["CJ detonation velocity (D_CJ)",      "Maximise", "Shaped charge, fragmentation warhead"],
        ["CJ pressure (P_CJ)",                 "Maximise", "Shaped charge, brisance"],
        ["Gurney velocity (sqrt(2E_G))",       "Maximise", "Fragmentation warhead, EFP"],
        ["Impact sensitivity (H50)",           "Maximise", "Insensitive munition requirement"],
        ["Service life (hot-dry zone)",        "Maximise", "Long-term storage"],
        ["Ingredient cost (per kg blend)",     "Minimise", "Cost-constrained procurement"],
        ["Peak pressure P_max",               "Minimise", "Pressure-sensitive weapon system"],
        ["Burn rate temperature sensitivity", "Minimise", "All-weather performance"],
        ["Aluminium loading",                  "Maximise", "Underwater blast / thermobaric"],
        ["Oxygen balance",                     "Minimise toward zero", "Completeness of reaction"],
    ],
    [2.8, 1.2, 2.3],
)

heading2("5.5 Search Algorithm — Two-Phase Hybrid")
heading3("Phase 1 — Stochastic Global Search (Genetic Algorithm)")
add_table(
    ["Parameter", "Value"],
    [
        ["Population size",         "200 candidate formulations per generation"],
        ["Selection method",        "Tournament selection (k = 3)"],
        ["Crossover",               "Uniform crossover on fraction vector; sum-to-1 renormalised after crossover"],
        ["Mutation",                "Gaussian perturbation (sigma = 0.03); random ingredient substitution 5% probability"],
        ["Termination",             "150 generations or <0.1% improvement over 20 generations"],
        ["Hard constraint handling","Infeasible candidates receive -inf fitness; not carried forward"],
        ["Typical run time",        "30–90 seconds on recommended hardware for a 5-ingredient blend"],
    ],
    [2.5, 3.8],
)

heading3("Phase 2 — Local Refinement (Nelder-Mead Simplex)")
for item in [
    "Starts from top 5 candidates from Phase 1.",
    "Refines continuous variables: fraction, web size, particle size interpolation.",
    "Terminates on objective function change < 1e-6 or 500 iterations.",
    "Output: 3–10 locally optimal candidates per starting point.",
    "All surviving candidates ranked by objective score; top 3 auto-loaded into Comparison Grid.",
]:
    bullet(item)

heading2("5.6 Platform-Specific Optimiser Templates")
add_table(
    ["Platform", "Pre-loaded Hard Constraints", "Default Objective"],
    [
        ["Small Arms",            "P_max <= 380 MPa; T_f <= 3000 K; no Pb; impact H50 >= 30 cm", "Maximise V_muzzle"],
        ["Artillery",             "P_max <= 320 MPa; min Isp >= 200 s; NG+NC or AP+HTPB only",   "Maximise impetus"],
        ["Rocket Motor",          "Min Isp >= 240 s; O/F optimised; no chlorinated (optional)",   "Maximise Isp"],
        ["Missile",               "Min Isp >= 255 s; sigma_p <= 0.002; temp range -54 to +71 C",  "Maximise Isp x (1 - sigma_p)"],
        ["Fragmentation Warhead", "D_CJ >= 7500 m/s; impact H50 >= 25 cm; STANAG IM green",       "Maximise sqrt(2E_G)"],
        ["Shaped Charge",         "D_CJ >= 8000 m/s; P_CJ >= 30 GPa",                            "Maximise P_CJ"],
        ["Insensitive Munition",  "Impact H50 >= 40 cm; friction F50 >= 160 N; IM flags green",   "Maximise D_CJ"],
        ["Gas Generator",         "Non-toxic products only; particulate-free preferred",           "Maximise gas volume"],
    ],
    [1.8, 3.0, 1.5],
)

heading2("5.7 Optimiser Output")
add_table(
    ["Output Field", "Description"],
    [
        ["Formulation composition",  "Ingredient identities and mass fractions (% w/w)"],
        ["Objective score",          "Normalised score (0–100)"],
        ["All physics results",      "Full BKW + IB + Gurney + shelf-life outputs"],
        ["Constraint status",        "Pass / Fail / Warning per each hard constraint"],
        ["Soft constraint summary",  "Cost per kg; availability flags"],
        ["Rank",                     "Position in Pareto-ranked list"],
    ],
    [2.5, 3.8],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 6. CUSTOM INGREDIENT MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════════
heading1("6. CUSTOM INGREDIENT MANAGEMENT")

heading2("6.1 Purpose")
body("Detonex allows engineers to define proprietary or novel compounds not present in the standard database. Custom ingredients are stored in the local installation database and are available immediately in all simulation modules, the optimiser, and all export functions.")

heading2("6.2 Custom Ingredient Input Fields")
add_table(
    ["Field", "Required", "Notes"],
    [
        ["Compound name",              "Yes",      "Appears in all UI and PDF reports"],
        ["Molecular formula",          "Yes",      "e.g., C3H6N6O6 — parsed to atom count"],
        ["Molecular weight",           "Auto",     "Computed from formula; override allowed"],
        ["Crystal density",            "Yes",      "g/cm3 — used for blend density calculation"],
        ["Heat of formation (Hf)",     "Yes",      "kJ/mol — used in BKW enthalpy balance"],
        ["Hf source",                  "Yes",      "Literature / DFT-computed / Measured — confidence flag attached"],
        ["Oxygen balance",             "Auto",     "Computed from formula; displayed for verification"],
        ["CAS number",                 "Optional", "For regulatory cross-reference"],
        ["Regulatory schedule",        "Optional", "CWC / REACH — triggers access warning if restricted"],
        ["Compound role",              "Yes",      "Explosive / Oxidiser / Binder / Metal fuel / Stabiliser / Other"],
        ["Impact sensitivity H50",     "Optional", "cm — used in sensitivity screening and optimiser constraints"],
        ["Friction sensitivity F50",   "Optional", "N"],
        ["ESD sensitivity E50",        "Optional", "J"],
        ["Burn rate coefficient a",    "Optional", "mm/s/MPa^n — if compound has propellant role"],
        ["Burn rate exponent n",       "Optional", "dimensionless"],
        ["Arrhenius Ea (stabiliser)",  "Optional", "kJ/mol — for shelf-life module"],
        ["Arrhenius A (stabiliser)",   "Optional", "1/s — for shelf-life module"],
        ["Notes / references",         "Optional", "Stored with record; shown in PDF"],
    ],
    [2.5, 1.0, 2.8],
)

heading2("6.3 Custom Ingredient Validation")
for v in [
    "Molecular formula parsed to valid elemental composition; all 64 supported elements accepted.",
    "Elements outside the 64-element set: informative warning produced; compound still saved; unsupported element excluded from thermochemical calculation with 'partial physics' flag.",
    "Hf must be a finite, non-null numeric value.",
    "Crystal density must be > 0.5 g/cm3 and < 4.0 g/cm3 (outside range triggers warning, not block).",
    "CAS number validated against standard format (if provided).",
]:
    bullet(v)

heading2("6.4 Export and Sharing")
body("Custom ingredient records can be exported as a signed JSON package and imported into another Detonex installation on the same network or via physical media.")

# ═══════════════════════════════════════════════════════════════════════════════
# 7. CUSTOM JWL PARAMETER MANAGEMENT
# ═══════════════════════════════════════════════════════════════════════════════
heading1("7. CUSTOM JWL PARAMETER MANAGEMENT")

heading2("7.1 JWL Sources Supported")
body("JWL parameters can be obtained from three sources in Detonex:")
add_table(
    ["Source", "Description", "Provenance Tag"],
    [
        ["Computed",    "Fitted by the JWL module from the BKW-computed P-V-E expansion curve (default)", "Auto — [date]"],
        ["Literature",  "Manually entered from published experimental measurements (e.g., LLNL Explosives Handbook)", "Literature — [citation]"],
        ["Experimental","Measured cylinder test data imported and fitted to JWL form", "Experimental — [date] — [operator]"],
    ],
    [1.2, 3.5, 1.6],
)

heading2("7.2 Manual JWL Parameter Entry Fields")
add_table(
    ["Parameter", "Symbol", "Unit", "Validation Rule"],
    [
        ["High-pressure coefficient",    "A",      "GPa",    "A > 0"],
        ["Low-pressure coefficient",     "B",      "GPa",    "B > 0"],
        ["High-pressure decay constant", "R1",     "—",      "R1 > R2; typical 4.0–7.0"],
        ["Low-pressure decay constant",  "R2",     "—",      "R2 > omega; typical 0.9–2.5"],
        ["Gruneisen coefficient",        "omega",  "—",      "0.20 <= omega <= 0.40"],
        ["Initial specific energy",      "E0",     "kJ/cm3", "E0 > 0; consistent with Q_det"],
        ["Reference density",            "rho_0",  "g/cm3",  "Must match blend density"],
        ["Source reference",             "—",      "Text",   "Citation or 'Measured — [date]'"],
    ],
    [2.5, 0.8, 0.8, 2.2],
)

heading2("7.3 Validation Checks on Custom JWL Entry")
for v in [
    "R1 > R2 enforced with inline UI warning if violated; R2 >= R1 blocks export until corrected.",
    "omega out of range triggers amber warning (export still permitted).",
    "E0 cross-checked against Q_det from BKW module; >20% discrepancy flags a data consistency warning.",
    "All six parameters must be non-null before the record is saved.",
]:
    bullet(v)

heading2("7.4 Cylinder Test Import (Experimental JWL)")
body("For organisations with cylinder test infrastructure (LLNL cylinder test / Sternberg cylinder test):")
for item in [
    "Import measured R(t) wall displacement data as CSV.",
    "Detonex fits the JWL release isentrope to the cylinder wall velocity profile.",
    "Fitted parameters saved with 'Experimental — [date] — [operator]' provenance tag.",
    "Comparison view: fitted vs. computed JWL parameters side-by-side with discrepancy percentage.",
]:
    bullet(item)

# ═══════════════════════════════════════════════════════════════════════════════
# 8. SENSITIVITY & SAFETY SCREENING
# ═══════════════════════════════════════════════════════════════════════════════
heading1("8. SENSITIVITY AND SAFETY SCREENING")

heading2("8.1 Sensitivity Parameters")
add_table(
    ["Test", "Standard", "Output", "Higher = Safer"],
    [
        ["Impact sensitivity",           "UN Test 3a (Hammer test)", "H50 (cm)",   "Yes"],
        ["Friction sensitivity",         "BAM friction test",         "F50 (N)",    "Yes"],
        ["Electrostatic sensitivity",    "UN Test 3c",                "E50 (J)",    "Yes"],
        ["Shock sensitivity",            "Card gap test",             "Critical dia (mm)", "—"],
        ["Deflagration-to-detonation",  "MIL-STD-1751A",             "Time (microsec)", "—"],
        ["Vacuum stability",             "40 deg C / 40 h",           "Gas vol (mL/g)", "Lower = Stable"],
    ],
    [2.5, 1.8, 1.5, 1.0],
)

heading2("8.2 Insensitive Munition Compliance Screening")
body("Formulations screened against STANAG 4439 / AOP-39 IM requirements. The following stimuli are evaluated:")
for s in ["Bullet impact (BI)", "Fragment impact (FI)", "Slow heating (SH)", "Fast heating / fire (FH)", "Shaped charge jet attack (SCJA)", "Sympathetic reaction (SR)"]:
    bullet(s)

# ═══════════════════════════════════════════════════════════════════════════════
# 9. REPORTING AND EXPORT
# ═══════════════════════════════════════════════════════════════════════════════
heading1("9. REPORTING AND EXPORT")

heading2("9.1 Report Types")
add_table(
    ["Report Type", "Content Summary"],
    [
        ["Single-Formulation PDF",  "Full BKW outputs, P-t curve, Gurney analysis, JWL parameters with provenance, sensitivity table, shelf-life table, classification header/footer, project reference, operator signature block"],
        ["Comparison PDF",          "Side-by-side A vs. B table with winner column; Gurney velocity and energy; sensitivity comparison with STANAG thresholds; platform context in header"],
        ["Test Matrix PDF",         "Sensitivity test matrix for multiple candidates; laboratory worksheet layout; pass/warn/fail colour coding per STANAG"],
        ["Shared Report Link",      "Shareable URL encoding full result set; read-only view identical to engineer's screen; no account required; no external server transmission"],
    ],
    [2.2, 4.1],
)

heading2("9.2 Raw Data Export Formats")
add_table(
    ["Format", "Content"],
    [
        ["JSON",         "Complete physics result set with provenance tags"],
        ["CSV",          "Tabular performance comparison"],
        ["LS-DYNA .k",   "JWL *MAT_HIGH_EXPLOSIVE_BURN + *EOS_JWL keyword block"],
        ["AUTODYN CSV",  "JWL EOS table"],
        ["ABAQUS",       "Material card"],
        ["PNG / SVG",    "All charts: P-t curve, P-V diagram, energy partition bar, depletion curve"],
    ],
    [1.5, 4.8],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 10. USER INTERFACE
# ═══════════════════════════════════════════════════════════════════════════════
heading1("10. USER INTERFACE")

heading2("10.1 Design Modes")
add_table(
    ["Mode", "Description"],
    [
        ["Simple",  "Platform selection + composition input only; results in summary cards"],
        ["Advanced","Full physics settings visible; manual BKW parameter override available"],
        ["Expert",  "All calibration parameters exposed; JWL fitting controls; custom ingredient management; burn-rate calibration tool"],
    ],
    [1.2, 5.1],
)

heading2("10.2 Results Modal — Tab Structure")
add_table(
    ["Tab", "Content"],
    [
        ["Performance",      "Isp, C*, T_f, density, impetus, oxygen balance"],
        ["Ballistics Curve", "Interior ballistics P(t) chart; peak pressure; muzzle velocity"],
        ["Detonation",       "Full CJ parameter table + Gurney geometry calculator"],
        ["Sensitivity",      "Impact, friction, ESD, vacuum stability; IM compliance flags"],
        ["Shelf Life",       "Arrhenius kinetics; climate zone table; stabiliser depletion chart"],
        ["JWL Parameters",   "A, B, R1, R2, omega, E0; fit residual; provenance tag; export buttons"],
        ["P-V Diagram",      "Hugoniot shock adiabat + isentropic expansion dual-axis chart"],
        ["Candidates",       "Multi-candidate comparison + Composition Optimiser results grid"],
    ],
    [1.8, 4.5],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 11. SECURITY AND COMPLIANCE
# ═══════════════════════════════════════════════════════════════════════════════
heading1("11. SECURITY AND COMPLIANCE")

heading2("11.1 Data Security")
for item in [
    "All data stored on operator infrastructure; no external transmission at any time.",
    "AES-256 at-rest encryption at OS level; bcrypt password hashing; JWT in HTTP-only cookies.",
    "Default admin account seeded from environment variable at first launch; no hardcoded credentials.",
    "Complete audit log of all simulation runs and database modifications.",
]:
    bullet(item)

heading2("11.2 Air-Gap Compliance")
for item in [
    "No external API calls at runtime.",
    "No update checking or telemetry.",
    "Full offline installation package provided on encrypted USB or optical media.",
    "All thermodynamic data (NASA-7 polynomials, BKW parameters, compound database) bundled at install time.",
]:
    bullet(item)

heading2("11.3 Role-Based Access Control")
add_table(
    ["Role", "Permissions"],
    [
        ["Viewer",           "Read-only access to saved simulations and reports"],
        ["Engineer",         "Run simulations, save formulations, export reports"],
        ["Senior Engineer",  "All above + delete formulations, manage project references, add custom ingredients, upload custom JWL"],
        ["Administrator",    "All above + user management, database backup, system configuration, unlock restricted compounds (DU, Th)"],
    ],
    [1.8, 4.5],
)

heading2("11.4 Regulatory Compliance")
for item in [
    "CWC Schedule 1 flags with administrator-gated access restriction.",
    "REACH / Indian Chemical Weapons Convention Act flags for restricted precursors.",
    "SCOMET category flag for dual-use compounds.",
    "Export warning triggered if formulation contains Schedule 1 or ITAR-adjacent compounds.",
    "Regulatory notes field on every formulation record.",
]:
    bullet(item)

# ═══════════════════════════════════════════════════════════════════════════════
# 12. ACCURACY AND VALIDATION
# ═══════════════════════════════════════════════════════════════════════════════
heading1("12. ACCURACY AND VALIDATION")

heading2("12.1 Benchmark Suite")
body("Continuous integration test suite validates 18 CJ output fields per compound:")
add_table(
    ["Volume", "Compounds", "Status"],
    [
        ["Volume 1 — Primary",           "TNT, RDX, HMX, PETN, Composition B",     "Active"],
        ["Volume 2 — Insensitive / Advanced HE", "TATB, CL-20",                     "Active"],
        ["Volume 3 — IM-compliant",       "NTO, FOX-7, DNAN",                        "In development"],
    ],
    [2.0, 2.8, 1.5],
)

heading2("12.2 Validation Sources")
add_table(
    ["Source", "Usage"],
    [
        ["EXPLO5 V6 (OZM Research)",                        "Primary CJ parameter benchmark"],
        ["Dobratz & Crawford (LLNL Explosives Handbook)",   "Experimental D_CJ reference values"],
        ["Cooper (1996) — Engineering of High Explosives",  "Gurney model reference"],
        ["JANAF Thermochemical Tables, 4th ed.",             "NASA-7 polynomial source"],
        ["IME / Fraunhofer ICT literature",                  "Arrhenius stabiliser kinetics"],
        ["Kamlet & Jacobs (1968), J. Chem. Phys. 48, 23",  "Kamlet-Jacobs OB correlation reference"],
    ],
    [3.2, 3.1],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 13. PERFORMANCE SPECIFICATIONS
# ═══════════════════════════════════════════════════════════════════════════════
heading1("13. PERFORMANCE SPECIFICATIONS")
body("All timings measured on recommended hardware (8-core, 3.5 GHz, 16 GB RAM).")
add_table(
    ["Operation", "Typical Execution Time"],
    [
        ["BKW thermochemical solve (single compound)",       "< 2 seconds"],
        ["BKW thermochemical solve (5-component blend)",     "< 8 seconds"],
        ["Interior ballistics integration",                   "< 1 second"],
        ["JWL curve fitting",                                "< 3 seconds"],
        ["Shelf-life Arrhenius integration (5 zones)",        "< 0.5 seconds"],
        ["Full workflow (all modules, 5 components)",         "< 15 seconds"],
        ["Composition Optimiser (5 ingredients, 150 gen.)", "30–90 seconds"],
        ["Side-by-side comparison (2 candidates)",           "< 20 seconds total"],
        ["PDF report generation",                            "< 3 seconds"],
    ],
    [3.5, 2.8],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 14. INTEGRATION INTERFACES
# ═══════════════════════════════════════════════════════════════════════════════
heading1("14. INTEGRATION INTERFACES")

heading2("14.1 Hydrocode Export (Active)")
add_table(
    ["Software", "Export Format"],
    [
        ["LS-DYNA (Livermore Software Technology)", "*MAT_HIGH_EXPLOSIVE_BURN + *EOS_JWL keyword block (.k file)"],
        ["AUTODYN (ANSYS)",                          "EOS table (.csv)"],
        ["ABAQUS Explicit (Dassault Systemes)",      "Material card"],
    ],
    [2.8, 3.5],
)

heading2("14.2 Planned Integrations (Roadmap)")
for item in [
    "CAD geometry import (STEP/IGES) for automatic M/C ratio calculation from warhead geometry.",
    "Strand burner instrument CSV import for automated burn-rate calibration.",
    "VISAR / velocity probe data import for experimental D_CJ override and comparison vs. computed.",
]:
    bullet(item)

# ═══════════════════════════════════════════════════════════════════════════════
# 15. INSTALLATION AND DELIVERY
# ═══════════════════════════════════════════════════════════════════════════════
heading1("15. INSTALLATION AND DELIVERY")

heading2("15.1 Delivery Media")
for item in [
    "Encrypted USB drive (AES-256, VeraCrypt or BitLocker)",
    "Encrypted optical disc (DVD/BD)",
    "Secure SFTP over LAN (no internet required at destination)",
]:
    bullet(item)

heading2("15.2 Installation Times")
add_table(
    ["Deployment Mode", "Estimated Time"],
    [
        ["Standalone workstation",           "< 30 minutes"],
        ["LAN server + PostgreSQL",          "< 60 minutes"],
        ["Air-gapped isolated node (USB)",   "< 45 minutes"],
    ],
    [3.0, 3.3],
)

heading2("15.3 Installation Package Contents")
for item in [
    "Detonex application bundle (web application, API server, ballistics engine)",
    "Compound database (SQLite seed file, 2,100+ compounds)",
    "NASA-7 thermodynamic data (gas-phase species, 1,500+ entries)",
    "BKW calibration parameter set (calibrated to EXPLO5 V6)",
    "Documentation set (User Guide, Administration Guide, Physics Reference Manual)",
    "Validation suite and benchmark reference data",
]:
    bullet(item)

# ═══════════════════════════════════════════════════════════════════════════════
# 16. DOCUMENTATION
# ═══════════════════════════════════════════════════════════════════════════════
heading1("16. DOCUMENTATION PROVIDED")
add_table(
    ["Document", "Audience"],
    [
        ["User Guide",                                       "Engineer / Scientist"],
        ["System Administration Guide",                      "IT Administrator"],
        ["Physics Reference Manual (BKW, IB, Gurney, JWL, Arrhenius)", "Subject Matter Expert"],
        ["Custom Ingredient and JWL Management Guide",       "Senior Engineer"],
        ["Composition Optimiser Configuration Guide",        "Senior Engineer"],
        ["Burn-Rate Calibration Procedure",                  "Propellant Laboratory Engineer"],
        ["Validation Report (benchmark suite vs. EXPLO5 V6)","Quality Assurance"],
        ["Installation Checklist",                           "System Integrator"],
    ],
    [3.5, 2.8],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 17. PRODUCT ROADMAP
# ═══════════════════════════════════════════════════════════════════════════════
heading1("17. PRODUCT ROADMAP (INDICATIVE)")
add_table(
    ["Feature", "Target Version"],
    [
        ["4-candidate full grid comparison",                 "v1.1"],
        ["Pareto-front visualisation in optimiser",          "v1.1"],
        ["CAD geometry import for Gurney M/C",               "v1.2"],
        ["ANFO / emulsion explosive module",                 "v1.2"],
        ["Cylinder test JWL fitting (experimental)",         "v1.2"],
        ["Underwater blast energy model",                    "v1.3"],
        ["VOD probe data import",                            "v1.3"],
        ["Mobile companion app (iOS / Android)",             "v2.0"],
        ["Hindi / Arabic localisation",                      "v2.0"],
        ["Digital twin integration (live range data)",       "v2.1"],
        ["Extended element support to 80+ (full lanthanide series)", "v2.1"],
    ],
    [3.5, 1.8],
)

# ═══════════════════════════════════════════════════════════════════════════════
# 18. LICENSING AND CONTACTS
# ═══════════════════════════════════════════════════════════════════════════════
heading1("18. LICENSING AND CONTACTS")
add_table(
    ["Item", "Detail"],
    [
        ["Developed by",         "Valyris Systems"],
        ["Licensing model",      "Enterprise site licence — perpetual with annual maintenance"],
        ["Deployment model",     "Binary + encrypted database delivery; source code not provided"],
        ["Export classification","Subject to applicable national export control regulations; operator responsible for SCOMET / Wassenaar Arrangement compliance"],
    ],
    [2.0, 4.3],
)

# ── Footer note ───────────────────────────────────────────────────────────────
doc.add_paragraph()
footer_p = doc.add_paragraph()
footer_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = footer_p.add_run(
    "Revision 2.0 — July 2026  |  Technical parameters subject to revision without notice.  "
    "Valyris Systems reserves the right to modify specifications.  "
    "This document is provided for general evaluation and is not a binding commercial offer."
)
r.font.size      = Pt(8)
r.font.color.rgb = GRAY
r.italic         = True

# ── Save ─────────────────────────────────────────────────────────────────────
out = "exports/DETONEX_Specification_v2.0.docx"
doc.save(out)
print(f"Saved: {out}")
