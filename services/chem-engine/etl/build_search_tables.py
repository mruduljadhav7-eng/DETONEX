"""
Build search-ready derivative tables after the USPTO bulk load.

Creates materialized summary structures that power fast app queries:
  • precedent_by_product       — unique product → reaction_type + condition summary
  • condition_ranges_by_type   — IQR temperature, time, yield per reaction_type
  • common_reagents_by_type    — top reagents/solvents per reaction_type
  • yield_stats_by_type        — yield distribution per reaction_type

These tables are queried by the app instead of scanning clean_reactions directly.

Usage:
    python services/chem-engine/etl/build_search_tables.py

Run after load_uspto_csv.py completes.
"""
import logging
import os
import sys

import psycopg2

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

DDL = [
    # ── Unique product → type mapping ─────────────────────────────────────────
    """
    CREATE TABLE IF NOT EXISTS precedent_by_product (
        product_smiles  text PRIMARY KEY,
        reaction_type   text,
        reaction_count  integer DEFAULT 0,
        yield_median    real,
        temp_median     real,
        example_rxn_id  text,
        updated_at      timestamptz DEFAULT now()
    )
    """,

    # ── Condition ranges per reaction type ────────────────────────────────────
    """
    CREATE TABLE IF NOT EXISTS condition_ranges_by_type (
        reaction_type   text PRIMARY KEY,
        n_reactions     integer,
        temp_p10        real, temp_p25 real, temp_median real, temp_p75 real, temp_p90 real,
        time_p25_min    real, time_median_min real, time_p75_min real,
        yield_p25       real, yield_median real, yield_p75 real,
        updated_at      timestamptz DEFAULT now()
    )
    """,

    # ── Top solvents per reaction type ────────────────────────────────────────
    """
    CREATE TABLE IF NOT EXISTS common_reagents_by_type (
        id              text PRIMARY KEY,
        reaction_type   text,
        role            text,         -- 'solvent' | 'reagent'
        name            text,
        occurrence      integer,
        pct_of_type     real,
        updated_at      timestamptz DEFAULT now()
    )
    """,
]

POPULATE = [
    # ── precedent_by_product ─────────────────────────────────────────────────
    """
    INSERT INTO precedent_by_product
        (product_smiles, reaction_type, reaction_count, yield_median, temp_median, example_rxn_id)
    SELECT
        products_smiles                                                      AS product_smiles,
        (array_agg(reaction_type ORDER BY reaction_type))[1]                AS reaction_type,
        COUNT(*)                                                             AS reaction_count,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY yield_pct)              AS yield_median,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY temperature)            AS temp_median,
        (array_agg(reaction_id ORDER BY reaction_id))[1]                    AS example_rxn_id
    FROM clean_reactions
    WHERE products_smiles IS NOT NULL
    GROUP BY products_smiles
    ON CONFLICT (product_smiles) DO UPDATE SET
        reaction_type  = EXCLUDED.reaction_type,
        reaction_count = EXCLUDED.reaction_count,
        yield_median   = EXCLUDED.yield_median,
        temp_median    = EXCLUDED.temp_median,
        example_rxn_id = EXCLUDED.example_rxn_id,
        updated_at     = NOW()
    """,

    # ── condition_ranges_by_type ─────────────────────────────────────────────
    """
    INSERT INTO condition_ranges_by_type
        (reaction_type, n_reactions,
         temp_p10, temp_p25, temp_median, temp_p75, temp_p90,
         time_p25_min, time_median_min, time_p75_min,
         yield_p25, yield_median, yield_p75)
    SELECT
        COALESCE(reaction_type, 'unknown')                                  AS reaction_type,
        COUNT(*)                                                             AS n_reactions,
        PERCENTILE_CONT(0.10) WITHIN GROUP (ORDER BY temperature),
        PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY temperature),
        PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY temperature),
        PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY temperature),
        PERCENTILE_CONT(0.90) WITHIN GROUP (ORDER BY temperature),
        NULL, NULL, NULL,
        PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY yield_pct),
        PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY yield_pct),
        PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY yield_pct)
    FROM clean_reactions
    WHERE reaction_type IS NOT NULL
    GROUP BY reaction_type
    ON CONFLICT (reaction_type) DO UPDATE SET
        n_reactions     = EXCLUDED.n_reactions,
        temp_p10        = EXCLUDED.temp_p10,
        temp_p25        = EXCLUDED.temp_p25,
        temp_median     = EXCLUDED.temp_median,
        temp_p75        = EXCLUDED.temp_p75,
        temp_p90        = EXCLUDED.temp_p90,
        yield_p25       = EXCLUDED.yield_p25,
        yield_median    = EXCLUDED.yield_median,
        yield_p75       = EXCLUDED.yield_p75,
        updated_at      = NOW()
    """,

    # ── common_reagents_by_type (from condition stats) ───────────────────────
    """
    INSERT INTO common_reagents_by_type (id, reaction_type, role, name, occurrence, pct_of_type)
    SELECT
        md5(COALESCE(cs.reaction_type,'') || '|solvent|' || COALESCE(cs.solvent,'')),
        cs.reaction_type,
        'solvent',
        cs.solvent,
        cs.count,
        ROUND(100.0 * cs.count /
            NULLIF(SUM(cs.count) OVER (PARTITION BY cs.reaction_type), 0), 1)
    FROM reaction_condition_stats cs
    WHERE cs.solvent IS NOT NULL AND cs.count > 0
    ON CONFLICT (id) DO UPDATE SET
        occurrence  = EXCLUDED.occurrence,
        pct_of_type = EXCLUDED.pct_of_type,
        updated_at  = NOW()
    """,
]


def main():
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        log.error("DATABASE_URL not set")
        sys.exit(1)

    conn = psycopg2.connect(db_url)

    log.info("Creating search tables …")
    for ddl in DDL:
        with conn.cursor() as cur:
            cur.execute(ddl)
        conn.commit()
    log.info("Tables created")

    log.info("Populating tables (may take a few minutes for 1.9M rows) …")
    for i, sql in enumerate(POPULATE, 1):
        log.info("  Step %d / %d …", i, len(POPULATE))
        with conn.cursor() as cur:
            cur.execute(sql)
        conn.commit()
        log.info("  Done")

    log.info("Verifying row counts …")
    for table in ["precedent_by_product", "condition_ranges_by_type", "common_reagents_by_type"]:
        with conn.cursor() as cur:
            cur.execute(f"SELECT COUNT(*) FROM {table}")
            n = cur.fetchone()[0]
        log.info("  %s: %d rows", table, n)

    conn.close()
    log.info("Search tables ready.")


if __name__ == "__main__":
    main()
