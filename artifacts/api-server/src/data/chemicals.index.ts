import { CHEMICALS } from "./chemicals";
import { MATERIAL_CHEMICALS } from "./chemicals.materials";
import { CATALYST_CHEMICALS } from "./chemicals.catalysts";

// De-duplicate: materials/polymers take priority (they have richer synonym data)
const _materialIds = new Set(MATERIAL_CHEMICALS.map(m => m.id));
const _catalystIds = new Set(CATALYST_CHEMICALS.map(c => c.id));
const _baseCleaned = CHEMICALS.filter(c => !_materialIds.has(c.id) && !_catalystIds.has(c.id));

/** Full chemicals database — base compounds + polymers/nanomaterials + catalysts */
export const ALL_CHEMICALS = [..._baseCleaned, ...MATERIAL_CHEMICALS, ...CATALYST_CHEMICALS];

export type { Chemical } from "./chemicals";
