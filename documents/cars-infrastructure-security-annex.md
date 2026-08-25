# ANNEXURE-INFRA
## Infrastructure, Hardware & Security Plan for the DETONEX Secure Offline Deployment

**Supplementary Annexure to the Tripartite CARS-style Collaborative R&D Contract between HEMRL (Pune), DIAT (Pune), and Valyris Systems Pvt. Ltd.**

SECURITY CLASSIFICATION — Unclassified (internal, pre-decisional draft)

Prepared for the consideration of: **Director, HEMRL** · **Vice Chancellor, DIAT** · **Director, Valyris Systems Pvt. Ltd.** · **the DRDO Review Committee** · **Director General, Armament & Combat Engineering, DRDO HQ**

*Section numbers below refer to the numbered headings (0–13) in this document, not to any numbering in the Original Draft.*

---

## 0. Purpose and How This Annexure Relates to the Original Draft

This document supplements the tripartite CARS-style draft dated [original submission date] ("the Original Draft"). It does **not** replace Parts A, B, or D of the Original Draft. It does the following:

1. Expands the "Secure Infrastructure & Baseline Audit" milestone (Original Draft, Part C.1, M1) into a fully specified, costed hardware, network, civil, and security programme.
2. Adds a fully mirrored offline disaster-recovery (DR) facility at a separate secure location, which was not present in the Original Draft.
3. Adds a formal offline software-development security policy governing how the DETONEX codebase itself is written, reviewed, and built.
4. **Replaces Part C.3 (Indicative Budget) of the Original Draft in full.** The revised budget in Section 9 below is the only budget table that should be read against this project going forward.
5. Leaves Part C.1/C.2 milestone *titles* and Part C.4 (contract conditions) unchanged, but the activities under M1–M3 should now be read as including the expanded scope described here.

All costs are indicative, vendor-neutral, and drafted for correction by DIAT/HEMRL's finance and equipment-costing offices — consistent with the caveat already carried in the Original Draft. No hardware, software, or material has been procured, ordered, or contracted as a result of this document.

---

## 1. Executive Summary

- The Original Draft assumed a single air-gapped server environment costing an indicative Rs 40,00,000 within a Rs 5,18,21,000 total project budget.
- Based on explicit direction that (a) the platform must run on the requester's own secured server class ("Aryabhatta/Drona"), (b) every component — compute, network, and the software development process itself — must be fully offline with no cloud dependency of any kind, (c) simulation runtime is not a constraint and physical/numerical accuracy is prioritised over speed, (d) a full mirrored disaster-recovery facility is required, and (e) budget is explicitly not a limiting constraint subject to a floor of Rs 6,00,00,000, this annexure resizes the infrastructure programme accordingly.
- The revised programme totals **Rs 21,60,18,352 (~Rs 21.60 crore)**, against an original infrastructure-adjacent allocation of roughly Rs 1,58,00,000 (server + particle instruments + IT security lines only) — comfortably above the Rs 6 crore floor. The increase is driven by four specific, itemised decisions, not a general markup: full-mirror DR hardware (including a DR-side AI inference server — see below), defence-grade civil/electrical works built from scratch at **two** sites instead of one, dedicated (not shared) high-accuracy analytical instrumentation to keep every sample and dataset inside the air gap, and a purpose-built offline software-development environment plus an on-premises AI inference server to replace the cloud AI dependency the current DETONEX software has for non-ballistics features.
- **DR parity is deliberate, not incidental.** If the AI-assisted analysis features are retained in the deployed system (Section 2.3), the DR site must be able to restore the *complete* secured deployment, not just the solver/data layer. Section 3 therefore budgets a DR-side AI inference server identical in capability to the primary site's (Row 10, Section 9). If HEMRL/DIAT later decide AI-assisted features are not required at all (see Section 11, item 3), both the primary (Row 3) and DR (Row 10) inference-server lines should be removed together — they are a single scope decision, not two independent ones.
- Manpower (Part C.3 row 1 of the Original Draft) is carried forward **unchanged** at Rs 2,01,24,000, since specialist pay-scale is a DIAT/HEMRL HR determination outside this annexure's scope — flagged in Section 11 as an item HEMRL/DIAT should still revisit given the security-cleared nature of the role.
- Every figure in Section 9 is traceable to a specific sizing decision in Sections 2–8. Every place an exact HEMRL-side fact was unknown (existing Aryabhatta/Drona specs, DR site location, etc.) is listed explicitly in Section 11 rather than assumed.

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

### 2.3 Local Offline AI Inference Server (new requirement, security-driven)

The existing DETONEX software uses a cloud-hosted, OpenAI-wire-compatible AI proxy for several non-solver features (AI-assisted analysis panels, retrosynthesis reasoning, SOP drafting). This is incompatible with a genuinely air-gapped deployment. To keep these features available without any external network dependency:

| Component | Minimum specification |
|---|---|
| AI inference server | ≥4× data-centre-class AI accelerator GPUs (≥80 GB memory each, e.g. NVIDIA H100/H200-class or AMD MI300-class), dual-socket host CPU, ≥1 TB host RAM |
| Model hosting | Runs a locally-hosted, open-weight language model entirely within the air gap; no calls to any external AI API under any circumstance |
| Storage | ≥16 TB NVMe for model weights, embeddings, and inference logs |

**This is a paired scope decision with Row 10 in Section 9** (the identical DR-side inference server, Section 3): if this line is kept, the DR mirror must include the matching unit so a DR activation restores full capability, not a degraded system. If HEMRL/DIAT decide the AI-assisted analysis features are not required inside the classified environment at all, **both** this line (Row 3) and the DR inference line (Row 10) should be removed together — see Section 11, item 3.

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

## 3. Disaster-Recovery / Mirror Site

Per direction, a **full mirrored hardware set** is provided at a physically separate secure location (site to be confirmed by HEMRL/DIAT — see Section 11). "Full mirror" is defined here as: the DR site can restore the complete secured deployment described in Section 2, including AI-assisted features if those are retained — not just the solver/data layer:

| Component | Specification | Notes |
|---|---|---|
| Compute cluster | Same 4-node solver cluster specification as Section 2.2 | Full mirror, not a reduced standby |
| AI inference server | Same specification as Section 2.3 | Included so a DR activation restores AI-assisted features, not just the solver; remove together with Row 3 if AI features are dropped (Section 11, item 3) |
| Storage & backup | Same specification as Section 2.5, including capacity for AI model weights/checkpoints | Independent backup rotation from the primary site |
| Network equipment | Equivalent isolated LAN hardware to Section 4 | Physically and logically independent from the primary site's network |
| Administrative workstations | 2 seats, same spec as Section 2.4, for DR-site administration and periodic verification | Not for routine analyst use |
| UPS & power | Independent UPS sized per Section 6 | — |

### 3.1 Air-gap-preserving replication procedure

Because both sites are air-gapped, replication cannot use network synchronisation. The recommended procedure is:

1. Scheduled (e.g., weekly) export of validated datasets, model checkpoints (including the AI inference model weights, if retained), and code repository state to write-once encrypted removable media at the primary site.
2. Multi-engine malware scan of the export at a dedicated transfer station (Section 4.3) before the media leaves the primary facility.
3. Physical, logged, chain-of-custody transport to the DR site under an authorised-courier procedure consistent with the facility's classification level.
4. Import and integrity verification (checksum/hash comparison) at the DR site by DR-site administrative staff, logged in a transfer register.
5. Quarterly full DR activation drill that exercises **every** mirrored capability — solver cluster, storage, and AI inference if retained — to confirm the mirror can actually take over the complete deployment, not just receive data.

---

## 4. Offline Network & Physical Security Architecture (Both Sites)

### 4.1 Network isolation

- No internet connectivity at either site under any circumstance; no Wi-Fi or Bluetooth radios present on any device (removed or physically disabled at the hardware level, not just software-disabled).
- Isolated LAN segmented by VLAN into at least four zones: (a) solver compute cluster, (b) software-development network (Section 5), (c) instrument/DAQ network, (d) administration and security-monitoring network — with managed switches enforcing 802.1X port security between zones.
- Default-deny, next-generation firewall at each zone boundary even though there is no external uplink, as defence-in-depth against any future physical network change.
- All endpoints run a hardened OS baseline with full-disk encryption, centrally managed (offline) endpoint security, and locked-down USB/removable-media policy enforced at the OS and BIOS level.

### 4.2 Physical access control

- Three-factor access (biometric + smart card + PIN) to the server rooms at both sites.
- CCTV coverage with an offline network video recorder (no cloud storage), retained per the facility's records-retention policy.
- Environmental monitoring (temperature, humidity, water leak, smoke) feeding a local, non-internet-connected monitoring station with audible/paged alerting.
- Tamper-evident seals on all chassis; a maintained asset register with periodic physical audit.

### 4.3 Secure one-way data transfer / scanning station

A dedicated kiosk (not networked to the production compute) for introducing vetted software updates, instrument export files, or DR-replication media into the air gap: write-once media only, multi-engine malware scanning, and a logged transfer register recording what was introduced, by whom, and why.

### 4.4 Security audit cadence

Formal, DRDO-empanelled information-security audit at the end of each milestone (M1, M2, M3), consistent with the "security certification" deliverables already in the Original Draft's Part C.2, plus an internal quarterly self-audit in between.

---

## 5. Offline Software-Development Security Policy

This section formalises the directive that "no vibe coding — only real offline coding" applies to the DETONEX codebase itself, not only to the deployment environment.

1. **Isolated development network.** All DETONEX solver/physics development happens exclusively on the software-development VLAN (Section 4.1), physically within the air gap. Development machines have no path to the internet at any layer.
2. **No cloud-based AI code-generation tools on the solver/physics codebase.** Code that computes detonation, ballistics, or thermochemical results is authored and reviewed by named, accountable engineers. Automated or AI-assisted code generation is not used for this codebase; any AI-assisted tooling used elsewhere in the organisation is explicitly out of scope for this project's compute.
3. **Offline version control.** A self-hosted, offline Git-class version-control server runs inside the air gap. No code for this project is ever pushed to, or pulled from, an internet-hosted repository.
4. **Mandatory two-person code review.** Every change to the solver codebase requires review and sign-off by a second named engineer before merge; review comments and approvals are retained as a permanent audit log.
5. **Build provenance.** Every release build is tagged, hashed, and logged with its reviewers and the exact commit it was built from; the build process is documented and reproducible so any delivered result can be traced back to an exact, reviewed version of the code.
6. **Offline package/dependency mirror.** Any third-party software library the codebase depends on is vetted once, scanned, and stored on an internal offline package mirror (funded under Section 9, Row 6) — the build process never reaches out to a public package registry.
7. **Periodic internal code audit.** In addition to the security audits in Section 4.4, a quarterly internal code audit specifically reviews the solver codebase for any reintroduced convergence-based/curve-fit shortcuts, consistent with the Original Draft's M1 "solver architecture audit" deliverable.

**Offline Software-Development Environment hardware** (funds items 1, 3, and 6 above): isolated developer workstations, an offline Git/version-control server, an offline continuous-integration/build server, and an offline package-mirror appliance — costed in Section 9, Row 6.

---

## 6. Civil & Electrical Works (Both Sites, Built From Scratch)

Confirmed as a from-scratch build at both the primary and DR sites:

| Element | Specification |
|---|---|
| Server room construction | Vault-grade room: reinforced walls, secure door, no exterior windows, raised access flooring |
| Cooling | Precision (CRAC/CRAH-class) cooling sized to the combined heat load of the compute cluster, AI inference server, and instruments (indicative design load ~35–45 kW per site with N+1 redundancy) |
| Power | Dedicated electrical feeder; double-conversion online UPS (≥60 kVA, N+1) at each site; diesel generator backup (≥125 kVA) with automatic transfer switch |
| Fire protection | Clean-agent (FM-200/Novec-class) suppression plus early-warning aspirating smoke detection; no water-based suppression in the server room |
| Cabling | Structured, labelled cabling plant consistent with the VLAN segmentation in Section 4.1 |
| Physical security shell | Access-controlled entry vestibule (Section 4.2); final TEMPEST/RF-shielding requirement to be confirmed against DRDO's applicable physical-security directorate guidance (see Section 11, item 6) |

Primary-site civil/electrical is budgeted separately from DR-site civil/electrical (Section 9, Rows 8 and 11) because the DR site is smaller in footprint (no analyst workstation floor, no instrumentation lab).

---

## 7. Characterisation & Analytical Instrumentation (High-Accuracy Tier)

Because budget is explicitly not the limiting factor and every sample must stay inside the air gap, this re-scopes the Original Draft's shared/budget-tier instrumentation list to **dedicated, production/reference-grade units housed inside the secure facility**, rather than relying on DIAT's shared general-purpose instruments (which would require samples or data to leave the classified environment).

| Instrument | Purpose | Tier decision |
|---|---|---|
| Laser diffraction particle-size analyser (wet + dry dispersion, ISO 13320-class) | Particle-size distribution, the Original Draft's headline new capability | Production-grade, NABL-traceable calibration standards included |
| Dynamic image-analysis system | Particle shape, circularity, aspect ratio, agglomeration | High-throughput production-grade |
| Scanning Electron Microscope with EDS attachment | Surface morphology, elemental screening | **Dedicated unit**, not shared — samples/images never leave the air gap |
| BET surface-area & porosity analyser | Specific surface area feeding burn-rate/reaction-surface model inputs | Dedicated |
| Helium pycnometer + bulk/tap density suite | True, bulk, and tap density | Dedicated |
| Digital polarised-light optical microscope | Rapid morphology/agglomeration checks, calibrated imaging | Dedicated |
| FTIR spectrometer | Chemical identity and contamination screening | Dedicated |
| Raman spectrometer (with laser-safety enclosure) | Chemical identity, complementary to FTIR | Dedicated |
| Simultaneous TGA-DSC thermal analysis system | Decomposition, moisture, onset temperature, heat flow | Dedicated |
| Analytical balances, moisture analyser, sample-prep suite (fume hood/glovebox, drying oven, sieve set, non-sparking tools) | Sample handling and preparation | Dedicated, defence-grade sample-handling controls |

Consumables, certified reference/calibration standards, and PPE for this instrumentation are costed separately in Section 9, Row 16.

---

## 8. Live-Firing Validation: Secure Data-Acquisition Integration

HEMRL continues to own and host the live-firing range and its core measurement systems (VOD probes, pressure transducers, high-speed/streak photography), as stated in the Original Draft. This project does **not** fund a duplicate range. It funds the secure, air-gap-compliant interface layer that gets HEMRL's trial data into DETONEX for validation:

- Secure, high-speed data-acquisition/digitiser hardware to capture sensor output without any network path outside the isolated DAQ VLAN (Section 4.1).
- Incremental redundant sensor sets (VOD probes, pressure transducers) so a single sensor failure does not lose an entire live-firing trial.
- Precision timing/synchronisation hardware across all measurement channels.
- Calibration equipment and traceable calibration certificates for all added sensors.
- Logistics and range time for the three validation campaigns already specified in the Original Draft's milestone table.

Before finalising this line item, HEMRL should confirm whether its existing VOD/pressure/camera systems already expose a data-export interface DETONEX's secure DAQ can consume, or whether specific adapter/replacement hardware is required (see Section 11, item 4).

---

## 9. Revised Annex II Budget (Replaces Part C.3 of the Original Draft in Full)

### 9.1 Costed Budget Table

| Sr | Description | Amount (Rs) |
|---|---|---:|
| 1 | Manpower — 2 Chemistry + 2 Physics + 2 Computer Science specialists (36 months, base + 30% HRA) — **unchanged from Original Draft** | 2,01,24,000 |
| 2 | Primary Site — Solver Compute Cluster (4 nodes + head/scheduler node) | 1,05,00,000 |
| 3 | Primary Site — Local Offline AI Inference Server | 48,00,000 |
| 4 | Primary Site — Analyst Workstations (6 seats) | 30,00,000 |
| 5 | Primary Site — Bulk Storage, Backup & Archival | 38,00,000 |
| 6 | Offline Software-Development Environment (dev workstations, offline Git/CI server, offline package mirror) | 42,00,000 |
| 7 | Network, Endpoint & Physical Security — Primary Site | 50,00,000 |
| 8 | Civil & Electrical Works — Primary Site (built from scratch) | 90,00,000 |
| 9 | DR/Mirror Site — Compute, Storage & Network (full mirror) | 1,55,00,000 |
| 10 | DR/Mirror Site — Local Offline AI Inference Server (mirrors Row 3; remove together if AI scope is dropped) | 48,00,000 |
| 11 | DR/Mirror Site — Civil, Electrical & Physical Security (built from scratch) | 95,00,000 |
| 12 | Particle-Size, Morphology & Materials Characterisation Instrumentation (dedicated, production-grade) | 4,60,00,000 |
| 13 | Live-Firing Validation — Secure DAQ Integration & Incremental Sensors (3 campaigns) | 1,05,00,000 |
| 14 | IT Security Audit, Certification & Offline Software Licensing (perpetual/offline licenses only, both sites) | 38,00,000 |
| 15 | Training & Capacity Building (instrument operation, offline-dev-environment onboarding, security procedures) | 22,00,000 |
| 16 | Consumables, Calibration Standards & Reference Materials | 28,00,000 |
| 17 | Industrial Collaboration & Partnership Expenses (Valyris engineering/development support) | 38,00,000 |
| 18 | Three-Year AMC/Warranty Reserve for Critical Systems | 45,00,000 |
| 19 | Travel & Contingency | 26,00,000 |
| | **Subtotal (1–19)** | **16,64,24,000** |
| 20 | Overhead @ 10% | 1,66,42,400 |
| | **Total before GST** | **18,30,66,400** |
| 21 | GST @ 18% | 3,29,51,952 |
| | **Grand Total** | **≈ 21,60,18,352** |

### 9.2 Comparison to the Original Draft

| Category | Original Draft (Rs) | Revised (Rs) | Rows | Driver of change |
|---|---:|---:|---|---|
| Manpower | 2,01,24,000 | 2,01,24,000 | 1 | Unchanged — outside this annexure's scope |
| Server/compute infrastructure | 40,00,000 | 2,63,00,000 | 2–6 | Own high-core-count cluster, AI inference server, workstations, offline dev environment |
| Network & security | (bundled) | 50,00,000 | 7 | Dedicated network/physical-security build-out |
| Civil & electrical | Not present | 1,85,00,000 | 8, 11 | New — built from scratch at two sites |
| Disaster recovery (compute + AI mirror) | Not present | 2,03,00,000 | 9, 10 | New — full mirror, including AI inference parity |
| Particle/materials instrumentation | 35,00,000 | 4,60,00,000 | 12 | Dedicated production-grade instruments incl. SEM |
| Live-firing trials/instrumentation | 60,00,000 | 1,05,00,000 | 13 | Secure DAQ integration + redundant sensors |
| IT security/licensing | 8,00,000 | 38,00,000 | 14 | Two-site audits, offline licensing |
| Training | Not present | 22,00,000 | 15 | New requirement |
| Consumables | 15,00,000 | 28,00,000 | 16 | Larger instrument base |
| Industrial collaboration | 25,00,000 | 38,00,000 | 17 | Expanded scope |
| AMC/warranty reserve | Not present | 45,00,000 | 18 | New requirement |
| Travel & contingency | 15,00,000 | 26,00,000 | 19 | Larger, two-site programme |
| **Grand Total** | **5,18,21,000** | **21,60,18,352** | 1–21 | ~4.17× — see Section 1 |

---

## 10. Three-Year Phased Delivery Plan (Mapped to Original Milestones M1–M3)

| Phase | Timeframe | Milestone (Original Draft) | Indicative spend (pre-overhead/GST) | Scope delivered |
|---|---|---|---:|---|
| Phase 1 | Month 0–12 | M1 — Secure Infrastructure & Baseline Audit | ≈ 10,50,00,000 | Civil/electrical at both sites; primary + DR compute clusters and storage; network & physical security at both sites; offline development environment; first tranche of instrumentation (laser diffraction, image analysis, optical microscopy, density suite); baseline DAQ integration and first live-firing campaign; first security audit; first training round |
| Phase 2 | Month 13–24 | M2 — Solver Hardening & Particle Data Integration | ≈ 4,53,00,000 | Remaining instrumentation (SEM+EDS, BET, FTIR, Raman, TGA-DSC); primary and DR AI inference servers (Rows 3 and 10, delivered together); second live-firing campaign sensors; second security audit; second training round |
| Phase 3 | Month 25–36 | M3 — Extended Validation & Certification | ≈ 1,61,24,000 | Third live-firing campaign consumables; spares; Year-3 AMC; final security/air-gap certification (including a DR activation drill exercising the AI inference mirror, if retained); contingency drawdown |
| | | | **16,64,24,000** (matches Section 9.1 subtotal) | |

Long-lead items to order first: the compute clusters (primary + DR), civil works at both sites, and the SEM+EDS system — these typically carry the longest procurement-to-commissioning lead times.

---

## 11. Assumptions & Items Requiring HEMRL/DIAT Confirmation

These are open items, not assumptions quietly baked into the budget. Each should be confirmed before this annexure is finalised for submission:

1. **Aryabhatta/Drona baseline specification.** The requester confirmed these servers exist in some HEMRL labs, but it is not yet known whether they will be reallocated to this project or whether new units will be procured. Section 2.2's specification should be treated as the minimum HEMRL should match, not as a description of existing hardware.
2. **DR site location and current facility condition.** No site has been identified yet. Row 11's civil/electrical costing assumes a comparable from-scratch build to the primary site; if a partially-fitted facility is available, this line can reduce.
3. **Whether the in-app AI-assisted analysis features must remain available inside the classified environment.** This annexure assumes yes and budgets matched primary and DR inference servers accordingly (Section 9, Rows 3 and 10, Rs 48,00,000 each). If HEMRL/DIAT decide these features are not required in the classified deployment, **both** rows should be removed together — keeping only one would leave the DR site unable to restore full capability, contradicting the full-mirror requirement.
4. **HEMRL's existing range instrumentation export interface.** Row 13 assumes HEMRL's VOD/pressure/camera systems can feed a secure DAQ layer; if they require replacement rather than interfacing, this line will need revision.
5. **Applicable pay-scale/HRA norms for security-cleared specialists.** Manpower (Row 1) is unchanged from the Original Draft; DIAT/HEMRL HR should confirm whether the security-cleared, classified-facility nature of this role requires a scale adjustment.
6. **Facility classification level and TEMPEST/RF-shielding requirement.** Section 6's civil works do not include a specific TEMPEST-grade shielding cost, pending DRDO's physical-security directorate confirming the applicable classification level for this facility.
7. **DRDO-empanelled vendor list / GeM catalogue availability.** All costs in Section 9 are vendor-neutral indicative figures; final pricing will depend on which vendors are available through DRDO's approved procurement channels for each hardware category.
8. **Land/floor-space availability.** Civil costing (Rows 8, 11) assumes shell space is available for fit-out at both sites; if new construction or leased space is required, these lines will increase further.

---

## 12. Compliance, Certification & Acceptance Checklist

- [ ] Air-gap verification test at both sites before go-live (physical inspection + network scan confirming no external connectivity path).
- [ ] TEMPEST/RF-emission assessment per DRDO's applicable electromagnetic security norms (scope pending Section 11, item 6).
- [ ] NABL-accredited calibration certificates for every analytical instrument in Section 7 before first use.
- [ ] Explosive-safety clearance for all controlled-material handling, per applicable DGQA/PESO/Factories Act norms, obtained before any energetic reference material enters the facility.
- [ ] Fire-safety NOC for the clean-agent suppression system at both sites.
- [ ] Electrical-safety certification for the new power/UPS/DG installation at both sites.
- [ ] Cybersecurity certification aligned to DRDO's information-security guidelines, at each of the M1/M2/M3 milestones.
- [ ] Documented data-destruction / media-sanitisation SOP for end-of-life storage media and instrument data.
- [ ] Factory/Site Acceptance Test (FAT/SAT) procedure and sign-off for every major system before it is counted as delivered against a milestone.
- [ ] DR activation drill that specifically exercises the AI inference mirror (Row 10), not just the solver/storage mirror, if AI scope is retained — starting from the first full quarter after DR commissioning, and quarterly thereafter.

---

## 13. Submission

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
