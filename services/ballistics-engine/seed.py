"""
Seed script for ballistics-engine reference propellants.

Inserts six calibration reference rows:
  1. AP/HTPB/Al composite (74/14/12 by mass)
  2. NC/NG double-base (57/40/3 by mass)
  3. CL-20/GAP pressed (75/25 by mass)
  4. ADN-based aqueous gel (LMP-103S analogue, 63/17/20 ADN/water/methanol)
  5. GAP/AP composite (20/80 by mass)
  6. TAGN/Al composite (80/20 by mass)

Run:
  DATABASE_URL=postgresql://... python seed.py
"""

import os
import sys

from sqlalchemy import create_engine, text

DB_URL = os.environ.get("DATABASE_URL", "")
if not DB_URL:
    print("ERROR: DATABASE_URL not set", file=sys.stderr)
    sys.exit(1)

engine = create_engine(DB_URL)


def create_tables(conn):
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS propellants (
            id SERIAL PRIMARY KEY,
            name VARCHAR(200) NOT NULL UNIQUE,
            propellant_class VARCHAR(100) NOT NULL,
            platform VARCHAR(100) NOT NULL,
            source_note TEXT
        )
    """))
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS propellant_components (
            id SERIAL PRIMARY KEY,
            propellant_id INTEGER NOT NULL REFERENCES propellants(id) ON DELETE CASCADE,
            component_name VARCHAR(200) NOT NULL,
            role VARCHAR(100) NOT NULL,
            mass_fraction DOUBLE PRECISION NOT NULL,
            particle_size_um DOUBLE PRECISION
        )
    """))
    conn.execute(text("""
        CREATE TABLE IF NOT EXISTS regression_laws (
            id SERIAL PRIMARY KEY,
            propellant_id INTEGER NOT NULL UNIQUE REFERENCES propellants(id) ON DELETE CASCADE,
            law_form VARCHAR(50) NOT NULL DEFAULT 'r=a*p^n',
            a DOUBLE PRECISION NOT NULL,
            n DOUBLE PRECISION NOT NULL,
            pressure_min_mpa DOUBLE PRECISION,
            pressure_max_mpa DOUBLE PRECISION,
            reference TEXT
        )
    """))


REFERENCE_PROPELLANTS = [
    {
        "name": "AP/HTPB/Al 74/14/12 Composite (Reference)",
        "propellant_class": "ap_htpb_composite",
        "platform": "rocket",
        "source_note": (
            "Reference calibration row. Formulation analogous to PBAN/AP/Al "
            "Space Shuttle SRB propellant class. "
            "Burn rate law: Sutton & Biblarz (2016), Rocket Propulsion Elements, 9th ed., Table 12-2; "
            "Waesche & Wenograd (1969), AIAA Paper 69-507. "
            "Composition: Caveny & Glick (1975), AIAA Journal 13(10), 1368-1373."
        ),
        "components": [
            {"name": "Ammonium perchlorate", "role": "oxidiser", "mass_fraction": 0.74, "particle_size_um": 200.0},
            {"name": "HTPB", "role": "binder", "mass_fraction": 0.14, "particle_size_um": None},
            {"name": "Aluminum", "role": "fuel", "mass_fraction": 0.12, "particle_size_um": 40.0},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 5.0,
            "n": 0.35,
            "pressure_min_mpa": 2.0,
            "pressure_max_mpa": 20.0,
            "reference": (
                "Sutton & Biblarz (2016), Rocket Propulsion Elements 9th ed., Table 12-2; "
                "Waesche & Wenograd (1969), AIAA Paper 69-507."
            ),
        },
    },
    {
        "name": "NC/NG Double-Base 57/40/3 (Reference)",
        "propellant_class": "nc_ng_double_base",
        "platform": "artillery",
        "source_note": (
            "Reference calibration row. Analogous to M1 propellant class (single-base) and "
            "M2/M5 double-base propellants used in artillery. "
            "Burn rate law: Kubota, N. (2015), Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 3; "
            "Vandenburg & Stephens (1978), Propellants and Explosives 3(4), 127-135."
        ),
        "components": [
            {"name": "Nitrocellulose", "role": "oxidiser", "mass_fraction": 0.57, "particle_size_um": None},
            {"name": "Nitroglycerin", "role": "plasticiser", "mass_fraction": 0.40, "particle_size_um": None},
            {"name": "Diphenylamine", "role": "stabiliser", "mass_fraction": 0.03, "particle_size_um": None},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 8.0,
            "n": 0.28,
            "pressure_min_mpa": 0.5,
            "pressure_max_mpa": 30.0,
            "reference": (
                "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 3; "
                "Vandenburg & Stephens (1978), Propellants and Explosives 3(4), 127-135."
            ),
        },
    },
    {
        "name": "CL-20/GAP Pressed 75/25 (Reference)",
        "propellant_class": "cl20_gap_pressed",
        "platform": "rocket",
        "source_note": (
            "Reference calibration row. Pressed mixture of ε-CL-20 (hexanitrohexaazaisowurtzitane) "
            "and GAP (glycidyl azide polymer) binder at 75/25 mass ratio. "
            "Represents a high-energy nitramine/azide-binder formulation class. "
            "Burn rate law: Yan et al. (2012), ICT Annual Conference Proceedings; "
            "Qin et al. (2009), Prop. Explos. Pyrotech. 34(4), 329-335."
        ),
        "components": [
            {"name": "CL-20", "role": "oxidiser", "mass_fraction": 0.75, "particle_size_um": 100.0},
            {"name": "GAP", "role": "binder", "mass_fraction": 0.25, "particle_size_um": None},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 11.0,
            "n": 0.40,
            "pressure_min_mpa": 2.0,
            "pressure_max_mpa": 20.0,
            "reference": (
                "Yan et al. (2012), ICT Annual Conference Proceedings; "
                "Qin et al. (2009), Prop. Explos. Pyrotech. 34(4), 329-335."
            ),
        },
    },
    {
        "name": "ADN Aqueous Gel LMP-103S Analogue (Reference)",
        "propellant_class": "adn_aqueous_gel",
        "platform": "spacecraft",
        "source_note": (
            "Reference calibration row. ADN-based aqueous ionic liquid monopropellant analogous "
            "to HPGP/LMP-103S (63% ADN / 17% water / 20% methanol by mass). "
            "Used in green monopropellant thrusters as a hydrazine replacement. "
            "Burn rate law: Anflo & Möllerberg (2009), Acta Astronautica 65(9-10), 1238-1249; "
            "Larsson & Wingborg (2011), AIAA 2011-5996."
        ),
        "components": [
            {"name": "Ammonium dinitramide (ADN)", "role": "oxidiser", "mass_fraction": 0.63, "particle_size_um": None},
            {"name": "Water", "role": "solvent", "mass_fraction": 0.17, "particle_size_um": None},
            {"name": "Methanol", "role": "fuel", "mass_fraction": 0.20, "particle_size_um": None},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 3.8,
            "n": 0.50,
            "pressure_min_mpa": 0.4,
            "pressure_max_mpa": 2.5,
            "reference": (
                "Anflo & Möllerberg (2009), Acta Astronautica 65(9-10), 1238-1249; "
                "Larsson & Wingborg (2011), AIAA 2011-5996."
            ),
        },
    },
    {
        "name": "GAP/AP Composite 20/80 (Reference)",
        "propellant_class": "gap_ap_composite",
        "platform": "rocket",
        "source_note": (
            "Reference calibration row. Composite propellant using GAP (glycidyl azide polymer) "
            "as an energetic binder with ammonium perchlorate oxidiser at 20/80 mass ratio. "
            "GAP binder increases energy density compared to inert HTPB binders. "
            "Burn rate law: Kim et al. (2003), Combust. Flame 134(3), 261-272; "
            "Kubota, N. (2015), Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 4."
        ),
        "components": [
            {"name": "GAP", "role": "binder", "mass_fraction": 0.20, "particle_size_um": None},
            {"name": "Ammonium perchlorate", "role": "oxidiser", "mass_fraction": 0.80, "particle_size_um": 200.0},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 6.5,
            "n": 0.36,
            "pressure_min_mpa": 2.0,
            "pressure_max_mpa": 20.0,
            "reference": (
                "Kim et al. (2003), Combust. Flame 134(3), 261-272; "
                "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 4."
            ),
        },
    },
    {
        "name": "TAGN/Al Composite 80/20 (Reference)",
        "propellant_class": "tagn_al_composite",
        "platform": "rocket",
        "source_note": (
            "Reference calibration row. Composite propellant using TAGN "
            "(triaminoguanidinium nitrate) as an energetic oxidiser/fuel with aluminium "
            "metal fuel at 80/20 mass ratio. TAGN delivers high burn rates and low signature. "
            "Burn rate law: Ramakrishna et al. (2002), Prop. Explos. Pyrotech. 27(4), 230-236; "
            "Kubota, N. (2015), Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 6."
        ),
        "components": [
            {"name": "TAGN", "role": "oxidiser", "mass_fraction": 0.80, "particle_size_um": 150.0},
            {"name": "Aluminum", "role": "fuel", "mass_fraction": 0.20, "particle_size_um": 30.0},
        ],
        "regression_law": {
            "law_form": "r=a*p^n",
            "a": 9.5,
            "n": 0.45,
            "pressure_min_mpa": 3.0,
            "pressure_max_mpa": 20.0,
            "reference": (
                "Ramakrishna et al. (2002), Prop. Explos. Pyrotech. 27(4), 230-236; "
                "Kubota, N. (2015). Propellants and Explosives, 3rd ed., Wiley-VCH, Chapter 6."
            ),
        },
    },
]


def seed():
    with engine.begin() as conn:
        create_tables(conn)
        conn.commit()

    with engine.begin() as conn:
        for prop in REFERENCE_PROPELLANTS:
            res = conn.execute(
                text(
                    """
                    INSERT INTO propellants (name, propellant_class, platform, source_note)
                    VALUES (:name, :cls, :platform, :note)
                    ON CONFLICT (name) DO UPDATE
                        SET propellant_class = EXCLUDED.propellant_class,
                            source_note = EXCLUDED.source_note
                    RETURNING id
                    """
                ),
                {
                    "name": prop["name"],
                    "cls": prop["propellant_class"],
                    "platform": prop["platform"],
                    "note": prop["source_note"],
                },
            )
            prop_id = res.fetchone()[0]
            print(f"  Upserted propellant id={prop_id}: {prop['name']}")

            conn.execute(
                text("DELETE FROM propellant_components WHERE propellant_id = :pid"),
                {"pid": prop_id},
            )
            for comp in prop["components"]:
                conn.execute(
                    text(
                        """
                        INSERT INTO propellant_components
                            (propellant_id, component_name, role, mass_fraction, particle_size_um)
                        VALUES (:pid, :name, :role, :mf, :ps)
                        """
                    ),
                    {
                        "pid": prop_id,
                        "name": comp["name"],
                        "role": comp["role"],
                        "mf": comp["mass_fraction"],
                        "ps": comp.get("particle_size_um"),
                    },
                )

            rl = prop["regression_law"]
            conn.execute(
                text(
                    """
                    INSERT INTO regression_laws
                        (propellant_id, law_form, a, n, pressure_min_mpa, pressure_max_mpa, reference)
                    VALUES (:pid, :form, :a, :n, :pmin, :pmax, :ref)
                    ON CONFLICT (propellant_id) DO UPDATE
                        SET a = EXCLUDED.a, n = EXCLUDED.n, reference = EXCLUDED.reference
                    """
                ),
                {
                    "pid": prop_id,
                    "form": rl["law_form"],
                    "a": rl["a"],
                    "n": rl["n"],
                    "pmin": rl["pressure_min_mpa"],
                    "pmax": rl["pressure_max_mpa"],
                    "ref": rl["reference"],
                },
            )

        print("Seed complete.")


if __name__ == "__main__":
    seed()
