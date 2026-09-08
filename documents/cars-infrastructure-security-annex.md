# ANNEXURE-INFRA
## Infrastructure, Hardware & Security Plan for the DETONEX Secure Offline Deployment

**Supplementary Annexure to the Tripartite CARS-style Collaborative R&D Contract between HEMRL (Pune), DIAT (Pune), and Valyris Systems Pvt. Ltd.**

SECURITY CLASSIFICATION — Unclassified (internal, pre-decisional draft)

Prepared for the consideration of: **Director, HEMRL** · **Vice Chancellor, DIAT** · **Director, Valyris Systems Pvt. Ltd.** · **the DRDO Review Committee** · **Director General, Armament & Combat Engineering, DRDO HQ**

*Section numbers below refer to the numbered headings (0–12) in this document, not to any numbering in the Original Draft.*

---

## 0. Purpose and How This Annexure Relates to the Original Draft

This document supplements the tripartite CARS-style draft dated [original submission date] ("the Original Draft"). It does **not** replace Parts A, B, or D of the Original Draft. It does the following:

1. Expands the "Secure Infrastructure & Baseline Audit" milestone (Original Draft, Part C.1, M1) into a fully specified, costed hardware, network, civil, and security programme for a single secure site.
2. Formalises how the DETONEX codebase is developed by Valyris and how it is securely delivered into, and finally built within, HEMRL/DIAT's air-gapped deployment.
3. **Replaces Part C.3 (Indicative Budget) of the Original Draft in full.** The revised budget in Section 8 below is the only budget table that should be read against this project going forward.
4. Leaves Part C.1/C.2 milestone *titles* and Part C.4 (contract conditions) unchanged, but the activities under M1–M3 should now be read as including the expanded scope described here.

All costs are indicative, vendor-neutral, and drafted for correction by DIAT/HEMRL's finance and equipment-costing offices — consistent with the caveat already carried in the Original Draft. No hardware, software, or material has been procured, ordered, or contracted as a result of this document.

---

## 1. Executive Summary

- The Original Draft assumed a single air-gapped server environment costing an indicative Rs 40,00,000 within a Rs 5,18,21,000 total project budget.
- Based on explicit direction that (a) the platform must run on the requester's own secured server class ("Aryabhatta/Drona") at a single secure site, (b) the deployed, classified system must remain fully offline with no cloud dependency of any kind, (c) simulation runtime is not a constraint and physical/numerical accuracy is prioritised over speed, (d) HEMRL/DIAT will supply all analytical instrumentation and will independently own, fund, and operate the live-firing data-acquisition/sensor layer, so this budget does not duplicate either cost, (e) Valyris analyses the resulting datasets and results rather than operating instruments or performing hands-on experimental work itself, and (f) budget is explicitly not a limiting constraint subject to a floor of Rs 6,00,00,000, this annexure resizes the infrastructure programme accordingly.
- The revised programme totals **Rs 8,34,92,552 (~Rs 8.35 crore)**, against an original infrastructure-adjacent allocation of roughly Rs 1,58,00,000 (server + particle instruments + IT security lines only) — comfortably above the Rs 6 crore floor. The increase is driven by a dedicated single-site compute/storage/network/civil build-out sized for HEMRL's own secure deployment, plus a 36-month software-development subscription line that funds Valyris's own commercial tooling (a cloud development platform, an AI-assisted coding/analysis subscription, MATLAB, and image/diagram tooling) used to build the application and analyse results on Valyris's side ahead of secure delivery.
- **No AI capability of any kind is included in the deployed, classified environment** (Section 2.3) — this is unchanged from the first draft of this annexure. Separately, Valyris's own software-development process, which takes place outside HEMRL/DIAT's air gap, uses ordinary commercial cloud subscriptions, including an AI-assisted coding/analysis tool; delivered code is still reviewed and rebuilt inside the offline facility under Section 4's secure-delivery policy before it ever touches the classified deployment — see Section 2.3, Section 4, Section 8 Row 5, and Section 10 item 2. Any HEMRL/DIAT dataset that reaches those commercial subscriptions must first clear a named data-release officer's classification/sanitisation review (Section 3.3(b)) — raw or unreleased trial data is never uploaded to a third-party cloud or AI service.
- Manpower (Part C.3 row 1 of the Original Draft) is carried forward **unchanged** at Rs 2,01,24,000. The Chemistry and Physics specialist roles are re-scoped to data analysis, simulation validation, and software engineering using datasets and results that HEMRL/DIAT supply, rather than hands-on operation of instruments or handling of energetic-material samples — flagged in Section 10.
- **Instrumentation (Section 6) and live-firing data acquisition (Section 7) are provided and operated entirely by HEMRL/DIAT** and carry no procurement cost in this budget.
- **No disaster-recovery/mirror site is included in this revision** — the deployment is single-site.
- Every figure in Section 8 is traceable to a specific sizing decision in Sections 2–7. Every place an exact HEMRL-side fact was unknown (existing Aryabhatta/Drona specs, data hand-off formats, etc.) is listed explicitly in Section 10 rather than assumed.

---

## 2. Primary-Site Compute Architecture

### 2.1 Workload characterisation (why these specs, not a generic server)

DETONEX's computational core solves chemical equilibrium (Gibbs free-energy minimisation) and detonation/ballistics equations of state (BKW, JWL) per formulation candidate. Milestone M2 of the Original Draft explicitly directs replacing any remaining convergence-based/curve-fit shortcuts with full first-principles thermochemistry, "accepting increased simulation time as an explicit trade-off for physical fidelity." In practice this means:

- Each individual candidate solve becomes slower (potentially minutes to hours) as it moves to finer equilibrium iteration, larger chemical species sets, and temperature-dependent property evaluation.
- Engineers need to sweep many candidates at once — composition variations, particle-size/morphology variants, and temperature conditions — which is an embarrassingly parallel batch workload across independent single-run solves, not a single large parallel computation.
- Six engineers must be able to do this concurrently without queueing delays that stall the validation programme.

This points to a **high-core-count batch compute cluster** (throughput-oriented) rather than a single very fast machine, plus dedicated interactive workstations for day-to-day authoring and analysis.

### 2.2 Solver Compute Cluster (the "Aryabhatta/Drona-class" system)

Minimum specification for HEMRL to size or match when allocating/procuring the compute nodes for this project:

| Component | Minimum specification | Quantity |
|---|---|---|
| Compute node CPU | Dual-socket, ≥64 physical cores per socket (≥128 cores/node), server-class x86-64 (AMD EPYC 9004-class / Intel Xeon Scalable 4th-gen class or equivalent) | 4 nodes |
| Node RAM | ≥512 GB DDR5 ECC per node | 4 nodes |
| Node local storage | ≥8 TB NVMe scratch (RAID-1 boot + striped scratch volume) | 4 nodes |
| Head / scheduler node | Dual-socket ≥32 cores, ≥256 GB RAM, runs the offline batch job scheduler, user authentication, and job queue | 1 node |
| Interconnect | ≥25 GbE (100 GbE if budget allows) low-latency fabric between nodes and head node, isolated VLAN | — |
| Job scheduling | Offline, self-hosted batch scheduler (e.g., Slurm-class) with no external dependency, queueing thousands of independent solver runs across the 4 nodes | — |

This gives approximately 512 physical compute cores dedicated to formulation sweeps, sized so that a full multi-thousand-candidate design-space sweep completes in a practical multi-hour to overnight window rather than days, while individual runs are allowed to take as long as first-principles accuracy requires.

### 2.3 No AI Capability in This Deployment

The existing DETONEX software uses a cloud-hosted, OpenAI-wire-compatible AI proxy for several non-solver features (AI-assisted analysis panels, retrosynthesis reasoning, SOP drafting). This secured offline deployment does **not** include any AI capability, on-premises or otherwise: no AI inference hardware is budgeted, no locally-hosted language model is provisioned, and the features that depend on the cloud AI proxy are out of scope for this environment. This is separate from, and unaffected by, the commercial AI-assisted development subscription Valyris uses in its own off-site development process (Section 4.1) — that subscription never runs inside, or has any access to, this classified deployment. If on-premises AI capability for the deployed system is needed in a future scope, HEMRL/DIAT should raise it as a separate, explicitly costed decision rather than assuming it is covered here — see Section 10, item 2.

### 2.4 Analyst Workstations (6 seats)

| Component | Minimum specification | Quantity |
|---|---|---|
| Workstation | ≥32-core workstation-class CPU, ≥128 GB RAM, ≥4 TB NVMe, workstation-class GPU for visualisation (not for solving), dual 4K displays | 6 |

### 2.5 Storage, Backup & Archival (Primary Site)

| Component | Minimum specification |
|---|---|
| Bulk storage | RAID-6/RAID-Z2 NAS/SAN, ≥200 TB usable, redundant power supplies and controllers |
| Backup | Offline backup to removable encrypted drives or LTO-9-class tape, air-gap-preserving (never network-synced) |
| Retention | Versioned snapshots plus a documented offline backup rotation and periodic restore-test procedure |

---

## 3. Offline Network & Physical Security Architecture (Primary Site)

### 3.1 Network isolation

- No internet connectivity at the site under any circumstance; no Wi-Fi or Bluetooth radios present on any device (removed or physically disabled at the hardware level, not just software-disabled).
- Isolated LAN segmented by VLAN into at least three zones: (a) solver compute cluster (Section 2.2), (b) secure delivery & final-build network, where Valyris-authored code arriving via the inbound transfer station (Section 3.3(a)) undergoes final review and is rebuilt (Section 4.2), and (c) administration and security-monitoring network — with managed switches enforcing 802.1X port security between zones.
- Default-deny, next-generation firewall at each zone boundary even though there is no external uplink, as defence-in-depth against any future physical network change.
- All endpoints run a hardened OS baseline with full-disk encryption, centrally managed (offline) endpoint security, and locked-down USB/removable-media policy enforced at the OS and BIOS level.

### 3.2 Physical access control

- Three-factor access (biometric + smart card + PIN) to the server room.
- CCTV coverage with an offline network video recorder (no cloud storage), retained per the facility's records-retention policy.
- Environmental monitoring (temperature, humidity, water leak, smoke) feeding a local, non-internet-connected monitoring station with audible/paged alerting.
- Tamper-evident seals on all chassis; a maintained asset register with periodic physical audit.

### 3.3 Secure data transfer: two separate, one-way procedures

Data crosses the boundary between Valyris and HEMRL/DIAT in two directions that must never be treated as the same process: code goes *into* the classified air gap; instrument and trial datasets come *out of* HEMRL/DIAT's custody to Valyris. Each direction is a distinct, one-way, logged procedure with its own controls.

**(a) Inbound — Valyris-authored code into the air gap.** A dedicated kiosk at the primary site (not networked to the production compute) receives Valyris-delivered software awaiting final review and build (Section 4.2). Write-once media only, multi-engine malware scanning, and a logged transfer register recording what was introduced, by whom, and why.

**(b) Outbound — HEMRL/DIAT datasets released to Valyris.** Instrument-characterisation data (Section 6) and live-firing trial data (Section 7) are generated and held in HEMRL/DIAT's custody — at their instrument labs and range, not necessarily at this compute site — and must clear a classification/release gate before Valyris ever receives them:

1. A HEMRL/DIAT-designated data-release officer reviews every proposed export against applicable classification and export-control rules, and explicitly approves, redacts, or rejects it. No dataset reaches Valyris without this named sign-off.
2. Only the sanitised, agreed export format (Section 10, item 3) is released — raw instrument/range telemetry, timing/synchronisation logs, site-location data, and anything beyond what DETONEX's analysis actually requires are stripped before export.
3. Each release is logged in a transfer register (separate from, but modelled on, the inbound register in item (a)), recording the dataset, the approving officer, the date, and that Valyris is the destination.
4. A dataset that fails this review is not released; Valyris analyses only what has been explicitly cleared. This is also the gate that determines what may subsequently be loaded into any of Valyris's own cloud subscriptions (Section 4.1, Section 8 Row 5) — unreleased or raw data must never be uploaded to a third-party cloud or AI service, cleared exports only.

### 3.4 Security audit cadence

Formal, DRDO-empanelled information-security audit at the end of each milestone (M1, M2, M3), consistent with the "security certification" deliverables already in the Original Draft's Part C.2, plus an internal quarterly self-audit in between.

---

## 4. Software Development & Secure Delivery Policy

This section formalises how the DETONEX codebase is developed and how it enters the classified deployment. Valyris owns application software development; HEMRL/DIAT own the final classified build and its offline, no-AI operating environment — the two are kept explicitly separate so that neither the "no vibe coding" mandate on the deployed system nor Valyris's need for ordinary commercial development tooling is compromised.

### 4.1 Valyris-side development (outside the air gap)

- All application-layer development (the DETONEX user interface, reporting/export modules, formulation-comparison tooling, and the surrounding business-development collateral — guide, pamphlet, market analysis, and presentation decks) is carried out at Valyris's own facility, on Valyris's own equipment, using ordinary commercial software-development tooling.
- Valyris funds and administers its own subscriptions for this purpose (Section 8, Row 5): a cloud development & hosting platform used to build, test, and iterate on the application (e.g. Replit); an AI-assisted coding and dataset-analysis subscription (e.g. Claude), used both to accelerate development and to help Valyris's specialists interpret the characterisation and live-firing datasets HEMRL/DIAT release (Sections 6–7); a numerical-analysis package (MATLAB) for validating and visualising those datasets; and image/diagram-generation tooling (e.g. ComfyUI) for technical illustrations and presentation graphics across the deliverable suite.
- **Only data that has cleared HEMRL/DIAT's classification/release gate (Section 3.3(b)) may ever be loaded into these subscriptions.** Raw, unreleased, or full-fidelity HEMRL/DIAT trial data must never be uploaded to Replit, Claude, or any other third-party cloud service, regardless of convenience; the AI-assisted subscription in particular only ever sees the sanitised, explicitly-approved exports.
- Valyris never receives physical energetic-material samples or direct access to HEMRL/DIAT's instruments or range hardware — it receives processed data exports only (Section 10, item 3).
- Ordinary commercial-grade engineering practice applies at this layer: version control, code review, and testing, per Valyris's own internal standards. None of this development activity has any network path into HEMRL/DIAT's air gap.

### 4.2 Secure delivery into the classified deployment

1. **Secure, one-way transfer only.** Before any Valyris-authored code is used on the classified, deployed system, it is transferred into HEMRL/DIAT's air gap exclusively through the secure one-way inbound transfer/scanning station (Section 3.3(a)). No cloud service, and no direct network link of any kind, ever connects Valyris's development environment to the classified deployment.
2. **No AI tools inside the air gap.** The final review and build described below happens entirely offline, with no AI-assisted or automated code-generation tool of any kind used at this stage — consistent with this deployment having no AI capability at all (Section 2.3).
3. **Mandatory two-person, security-cleared review.** Every Valyris-delivered change is reviewed and signed off by a second named, security-cleared engineer before it is built for the classified deployment; review comments and approvals are retained as a permanent audit log.
4. **Offline package/dependency mirror.** Any third-party software library the codebase depends on is vetted once, scanned, and stored on an internal offline package mirror hosted on the existing solver head/scheduler node (Section 2.2) — the classified build process never reaches out to a public package registry or the internet.
5. **Build provenance.** Every classified release build is tagged, hashed, and logged with its reviewers and the exact Valyris-delivered commit/version it was built from, so any delivered result can be traced back to a specific, reviewed version of the code.
6. **Periodic internal code audit.** In addition to the security audits in Section 3.4, a quarterly internal code audit specifically reviews the classified build for any reintroduced convergence-based/curve-fit shortcuts, consistent with the Original Draft's M1 "solver architecture audit" deliverable.

No separate offline-development-hardware line is carried in this budget: the final-build step uses the existing solver head/scheduler node (Section 2.2) and the inbound transfer station (Section 3.3(a)). Valyris's own (off-site) development subscriptions are costed separately in Section 8, Row 5.

---

## 5. Civil & Electrical Works (Primary Site, Built From Scratch)

Confirmed as a from-scratch build at the primary site:

| Element | Specification |
|---|---|
| Server room construction | Vault-grade room: reinforced walls, secure door, no exterior windows, raised access flooring |
| Cooling | Precision (CRAC/CRAH-class) cooling sized to the heat load of the compute cluster (indicative design load ~30–38 kW with N+1 redundancy) |
| Power | Dedicated electrical feeder; double-conversion online UPS (≥60 kVA, N+1); diesel generator backup (≥125 kVA) with automatic transfer switch |
| Fire protection | Clean-agent (FM-200/Novec-class) suppression plus early-warning aspirating smoke detection; no water-based suppression in the server room |
| Cabling | Structured, labelled cabling plant consistent with the VLAN segmentation in Section 3.1 |
| Physical security shell | Access-controlled entry vestibule (Section 3.2); final TEMPEST/RF-shielding requirement to be confirmed against DRDO's applicable physical-security directorate guidance (see Section 10, item 6) |

This is budgeted as a single-site build (Section 8, Row 7); there is no second-site (disaster-recovery) civil or electrical scope in this revision.

---

## 6. Characterisation & Analytical Instrumentation (Provided & Operated by HEMRL/DIAT)

All analytical instrumentation needed to characterise formulation candidates — particle size, morphology, surface area, density, chemical identity, and thermal behaviour — is provided and operated by HEMRL/DIAT from their own existing capability. This project does not procure, own, or operate any of this instrumentation, and it carries no cost in this budget.

The table below is retained for traceability only, so HEMRL/DIAT and Valyris share a common understanding of what data each instrument is expected to generate for Valyris's software-side analysis:

| Instrument | Purpose | Operated by |
|---|---|---|
| Laser diffraction particle-size analyser (wet + dry dispersion, ISO 13320-class) | Particle-size distribution, the Original Draft's headline new capability | HEMRL/DIAT |
| Dynamic image-analysis system | Particle shape, circularity, aspect ratio, agglomeration | HEMRL/DIAT |
| Scanning Electron Microscope with EDS attachment | Surface morphology, elemental screening | HEMRL/DIAT |
| BET surface-area & porosity analyser | Specific surface area feeding burn-rate/reaction-surface model inputs | HEMRL/DIAT |
| Helium pycnometer + bulk/tap density suite | True, bulk, and tap density | HEMRL/DIAT |
| Digital polarised-light optical microscope | Rapid morphology/agglomeration checks, calibrated imaging | HEMRL/DIAT |
| FTIR spectrometer | Chemical identity and contamination screening | HEMRL/DIAT |
| Raman spectrometer (with laser-safety enclosure) | Chemical identity, complementary to FTIR | HEMRL/DIAT |
| Simultaneous TGA-DSC thermal analysis system | Decomposition, moisture, onset temperature, heat flow | HEMRL/DIAT |
| Analytical balances, moisture analyser, sample-prep suite (fume hood/glovebox, drying oven, sieve set, non-sparking tools) | Sample handling and preparation | HEMRL/DIAT |

Valyris's role is limited to receiving the resulting datasets — released through the classification-reviewed procedure in Section 3.3(b), in a format agreed with HEMRL/DIAT (Section 10, item 3) — and analysing them in DETONEX. Valyris personnel do not operate this instrumentation and do not handle physical samples of energetic materials. Consumables, certified reference/calibration standards, and PPE for this instrumentation remain HEMRL/DIAT's responsibility and are not costed in Section 8.

---

## 7. Live-Firing Validation (HEMRL-Owned Data Acquisition)

HEMRL owns, funds, hosts, and operates the live-firing range, its core measurement systems (VOD probes, pressure transducers, high-speed/streak photography), and the secure data-acquisition/digitiser layer that captures sensor output during trials, including incremental redundant sensor sets and precision timing/synchronisation hardware. This project does **not** fund or integrate any DAQ hardware, sensors, calibration equipment, or range time — that entire scope is HEMRL's sole responsibility and budget, and it carries no cost here.

Valyris's role is limited to receiving the resulting trial datasets from HEMRL — released through the classification-reviewed procedure in Section 3.3(b), in a format agreed per Section 10, item 3 — and using DETONEX to validate its detonation/ballistics predictions against them. Valyris does not operate range instrumentation, does not attend live-firing trials in an operational capacity, and does not handle energetic-material samples.

---

## 8. Revised Annex II Budget (Replaces Part C.3 of the Original Draft in Full)

### 8.1 Costed Budget Table

| Sr | Description | Amount (Rs) |
|---|---|---:|
| 1 | Manpower — 2 Chemistry + 2 Physics + 2 Computer Science specialists (36 months, base + 30% HRA) — **unchanged from Original Draft**; Chemistry/Physics specialists' role is data analysis and simulation validation on HEMRL/DIAT-supplied datasets, not hands-on experimental work | 2,01,24,000 |
| 2 | Primary Site — Solver Compute Cluster (4 nodes + head/scheduler node) | 1,05,00,000 |
| 3 | Primary Site — Analyst Workstations (6 seats) | 30,00,000 |
| 4 | Primary Site — Bulk Storage, Backup & Archival | 38,00,000 |
| 5 | Valyris Software Development Subscriptions & Tooling (36 months) — see breakdown below | 35,00,000 |
| 6 | Network, Endpoint & Physical Security — Primary Site | 50,00,000 |
| 7 | Civil & Electrical Works — Primary Site (built from scratch) | 90,00,000 |
| 8 | IT Security Audit, Certification & Offline Software Licensing (single site) | 18,00,000 |
| 9 | Training & Capacity Building (security procedures, software-tool onboarding) | 8,00,000 |
| 10 | Industrial Collaboration & Partnership Expenses (Valyris engineering/development support) | 38,00,000 |
| 11 | Three-Year AMC/Warranty Reserve for Critical Systems | 18,00,000 |
| 12 | Travel & Contingency | 12,00,000 |
| | **Subtotal (1–12)** | **6,43,24,000** |
| 13 | Overhead @ 10% | 64,32,400 |
| | **Total before GST** | **7,07,56,400** |
| 14 | GST @ 18% | 1,27,36,152 |
| | **Grand Total** | **≈ 8,34,92,552** |

**Row 5 breakdown (indicative, 36 months):**

| Item | Amount (Rs) | Justification |
|---|---:|---|
| Cloud development & hosting platform (e.g. Replit), ~4 seats | 15,00,000 | Builds, tests, and hosts live-preview environments for DETONEX's non-classified application layers (UI, reporting/export, formulation-comparison tooling) and maintains the guide/pamphlet/market-analysis/deck collateral suite — all before code is delivered to HEMRL/DIAT under Section 4.2 |
| AI-assisted coding & dataset-analysis subscription (e.g. Claude), ~4 seats + usage | 10,00,000 | Accelerates application development and helps Valyris specialists interpret HEMRL/DIAT-supplied characterisation (Section 6) and live-firing (Section 7) datasets |
| MATLAB (2 licenses with toolboxes) | 7,00,000 | Statistical validation, curve-fitting, and signal-processing of datasets received from HEMRL/DIAT |
| Image/diagram-generation tooling (e.g. ComfyUI) + associated cloud compute | 2,00,000 | Technical diagrams and presentation graphics for the deliverable suite |
| Contingency for additional software identified during development | 1,00,000 | — |
| **Total** | **35,00,000** | |

### 8.2 Comparison to the Original Draft

| Category | Original Draft (Rs) | Revised (Rs) | Rows | Driver of change |
|---|---:|---:|---|---|
| Manpower | 2,01,24,000 | 2,01,24,000 | 1 | Unchanged pay; role re-scoped to analysis/software work |
| Server/compute infrastructure | 40,00,000 | 1,73,00,000 | 2–4 | Own high-core-count cluster, workstations, and storage (no AI hardware) |
| Software subscriptions (Valyris) | Not present | 35,00,000 | 5 | New — Valyris's own commercial dev/analysis tooling (cloud platform, AI-assisted coding, MATLAB, image tooling) |
| Network & security | (bundled) | 50,00,000 | 6 | Dedicated network/physical-security build-out, single site |
| Civil & electrical | Not present | 90,00,000 | 7 | New — built from scratch, single site (no disaster-recovery site) |
| Particle/materials instrumentation | 35,00,000 | Not in this budget | — | Removed — HEMRL/DIAT provide and operate all instrumentation (Section 6) |
| Live-firing trials/instrumentation | 60,00,000 | Not in this budget | — | Removed — HEMRL solely owns and funds range DAQ/sensors (Section 7) |
| IT security/licensing | 8,00,000 | 18,00,000 | 8 | Single-site audits and licensing |
| Training | Not present | 8,00,000 | 9 | Reduced — no instrument-operation or offline-dev-environment training required |
| Industrial collaboration | 25,00,000 | 38,00,000 | 10 | Expanded scope |
| AMC/warranty reserve | Not present | 18,00,000 | 11 | Reduced — only primary-site compute/storage/workstation hardware under AMC |
| Travel & contingency | 15,00,000 | 12,00,000 | 12 | Reduced — single site, no live-firing field trips for Valyris |
| **Grand Total** | **5,18,21,000** | **8,34,92,552** | 1–14 | ~1.61× — see Section 1 |

---

## 9. Three-Year Phased Delivery Plan (Mapped to Original Milestones M1–M3)

### 9.1 Row-by-year schedule (every row from Section 8.1 traced to a year)

Manpower (Row 1) and the software-subscription line (Row 5) run continuously across all 36 months and are split evenly across the three years; capital items (Rows 2–4, 6, 7) are one-time Year-1 purchases; the remaining recurring lines (Rows 8–12) are phased against milestone activity. Every row sums exactly to its Section 8.1 total.

| Row | Description | Year 1 | Year 2 | Year 3 | Row total |
|---|---|---:|---:|---:|---:|
| 1 | Manpower | 67,08,000 | 67,08,000 | 67,08,000 | 2,01,24,000 |
| 2–4 | Compute cluster + workstations + storage (Year-1 procurement) | 1,73,00,000 | — | — | 1,73,00,000 |
| 5 | Valyris software subscriptions | 11,66,000 | 11,67,000 | 11,67,000 | 35,00,000 |
| 6 | Network & physical security build-out (Year-1) | 50,00,000 | — | — | 50,00,000 |
| 7 | Civil & electrical works (Year-1) | 90,00,000 | — | — | 90,00,000 |
| 8 | IT security audit & licensing (one audit per milestone) | 6,00,000 | 6,00,000 | 6,00,000 | 18,00,000 |
| 9 | Training (front-loaded onboarding, then per-milestone refreshers) | 4,00,000 | 2,00,000 | 2,00,000 | 8,00,000 |
| 10 | Industrial collaboration & partnership | 10,00,000 | 14,00,000 | 14,00,000 | 38,00,000 |
| 11 | AMC/warranty reserve (accrues once Year-1 hardware's initial vendor warranty lapses) | 2,00,000 | 8,00,000 | 8,00,000 | 18,00,000 |
| 12 | Travel & contingency | 5,00,000 | 4,00,000 | 3,00,000 | 12,00,000 |
| | **Year total** | **4,18,74,000** | **1,12,75,000** | **1,11,75,000** | **6,43,24,000** |

### 9.2 Phase summary

| Phase | Timeframe | Milestone (Original Draft) | Indicative spend (pre-overhead/GST) | Scope delivered |
|---|---|---|---:|---|
| Phase 1 | Month 0–12 | M1 — Secure Infrastructure & Baseline Audit | 4,18,74,000 | Civil/electrical works at the primary site; solver compute cluster, storage, and analyst workstations; network & physical security build-out; Year-1 tranche of Valyris's software-development subscriptions; first security audit; onboarding/training; Year-1 manpower |
| Phase 2 | Month 13–24 | M2 — Solver Hardening & Particle Data Integration | 1,12,75,000 | Year-2 tranche of Valyris software-development subscriptions; second security audit; refresher training; industrial collaboration & partnership activities; AMC/warranty reserve build-up; Year-2 manpower |
| Phase 3 | Month 25–36 | M3 — Extended Validation & Certification | 1,11,75,000 | Year-3 tranche of Valyris software-development subscriptions; final security/air-gap certification; industrial collaboration & partnership activities; AMC/warranty reserve; travel & contingency drawdown; Year-3 manpower |
| | | | **6,43,24,000** (matches Section 8.1 subtotal) | |

Long-lead items to order first: the solver compute cluster and the primary-site civil works — these typically carry the longest procurement-to-commissioning lead times.

---

## 10. Assumptions & Items Requiring HEMRL/DIAT Confirmation

These are open items, not assumptions quietly baked into the budget. Each should be confirmed before this annexure is finalised for submission:

1. **Aryabhatta/Drona baseline specification.** The requester confirmed these servers exist in some HEMRL labs, but it is not yet known whether they will be reallocated to this project or whether new units will be procured. Section 2.2's specification should be treated as the minimum HEMRL should match, not as a description of existing hardware.
2. **No AI capability in the classified deployment.** This annexure deliberately excludes any AI inference hardware or hosted model from the deployed system, and the existing cloud-based AI-assisted analysis features of DETONEX are not available in this secured environment (Section 2.3). Separately, Valyris's own off-site development process uses a commercial AI-assisted coding/analysis subscription (Section 4.1, Section 8 Row 5); HEMRL/DIAT should confirm they are comfortable with this split, since it does not add any AI capability to the classified deployment itself. If on-premises AI capability for the deployed system is later required, that should be raised and costed as a distinct, separate scope addition.
3. **Data hand-off format, cadence, and release authority.** HEMRL/DIAT should confirm the export format and transfer cadence for (a) instrument-characterisation data (Section 6) and (b) live-firing trial data (Section 7) that will be released to Valyris for analysis, so DETONEX's analysis tooling can be configured to ingest it directly — and should name the data-release officer(s) who will perform the classification/release review in Section 3.3(b) for each dataset.
4. **Valyris development / HEMRL secure-delivery split.** HEMRL/DIAT should confirm they are comfortable with the two-layer model in Section 4 — Valyris developing application software off-site using its own commercial subscriptions, with a secure one-way transfer, final security-cleared review, and offline rebuild before any code touches the classified deployment — and with any additional vetting or clearance implications of reviewing externally-developed code.
5. **Applicable pay-scale/HRA norms for security-cleared specialists.** Manpower (Row 1) is unchanged from the Original Draft; DIAT/HEMRL HR should confirm whether the security-cleared, classified-facility nature of the role — now scoped to analysis and software engineering rather than hands-on experimental work — requires a scale adjustment.
6. **Facility classification level and TEMPEST/RF-shielding requirement.** Section 5's civil works do not include a specific TEMPEST-grade shielding cost, pending DRDO's physical-security directorate confirming the applicable classification level for this facility.
7. **DRDO-empanelled vendor list / GeM catalogue availability.** All costs in Section 8 are vendor-neutral indicative figures for the compute, storage, workstation, network, and civil hardware retained in this budget; final pricing will depend on which vendors are available through DRDO's approved procurement channels for each category.
8. **Land/floor-space availability.** Civil costing (Row 7) assumes shell space is available for fit-out at the site; if new construction or leased space is required, this line will increase further.

---

## 11. Compliance, Certification & Acceptance Checklist

- [ ] Air-gap verification test at the site before go-live (physical inspection + network scan confirming no external connectivity path).
- [ ] TEMPEST/RF-emission assessment per DRDO's applicable electromagnetic security norms (scope pending Section 10, item 6).
- [ ] NABL-accredited calibration certificates for every analytical instrument in Section 6 before first use.
- [ ] Explosive-safety clearance for all controlled-material handling, per applicable DGQA/PESO/Factories Act norms, obtained before any energetic reference material enters a facility — applies to HEMRL/DIAT personnel only, since Valyris does not handle physical energetic-material samples.
- [ ] Fire-safety NOC for the clean-agent suppression system at the site.
- [ ] Electrical-safety certification for the new power/UPS/DG installation at the site.
- [ ] Cybersecurity certification aligned to DRDO's information-security guidelines, at each of the M1/M2/M3 milestones.
- [ ] Documented data-destruction / media-sanitisation SOP for end-of-life storage media and instrument data.
- [ ] Factory/Site Acceptance Test (FAT/SAT) procedure and sign-off for every major system before it is counted as delivered against a milestone.
- [ ] Signed data hand-off / chain-of-custody register confirming the format and volume of every HEMRL/DIAT dataset (Sections 6–7) released to Valyris for analysis, each bearing the data-release officer's classification-review sign-off (Section 3.3(b)).
- [ ] Written policy, acknowledged by all Valyris personnel with cloud-subscription access, prohibiting upload of raw or unreleased HEMRL/DIAT data to Replit, Claude, or any other third-party cloud/AI service — only exports that have cleared Section 3.3(b)'s classification/release gate may be used with those subscriptions (Section 8, Row 5).

---

## 12. Submission

This annexure is submitted for joint review and, on concurrence, is intended to replace Part C.3 of the Original Draft in the final contract package placed before the competent authorities of HEMRL, DIAT, and Valyris Systems Pvt. Ltd.

**Signatures**

| | |
|---|---|
| PI — Valyris Systems Pvt. Ltd. | ______________________ |
| HOD/Scientist-in-Charge — HEMRL | ______________________ |
| Dean/HOD, Dept. of Applied Chemistry, Energy & Environment — DIAT | ______________________ |
| Finance Officer — DIAT | ______________________ |
| Director — HEMRL | ______________________ |
| Vice Chancellor — DIAT | ______________________ |
| Director — Valyris Systems Pvt. Ltd. | ______________________ |
| For information/approval per applicable DRDO delegated financial powers — Director General, Armament & Combat Engineering, DRDO HQ | ______________________ |

*This is a pre-decisional working draft prepared to support internal review. It is not a filed DRDO/DIAT contract instrument and has not been through DIAT's noting-sheet/RSQR numbering or DRDO's contract-numbering process.*
