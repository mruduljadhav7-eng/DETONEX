import { CHEMICALS } from "./chemicals";
import { MATERIAL_CHEMICALS } from "./chemicals.materials";

// De-duplicate: materials/polymers take priority (they have richer synonym data)
const _materialIds = new Set(MATERIAL_CHEMICALS.map(m => m.id));
const _baseCleaned = CHEMICALS.filter(c => !_materialIds.has(c.id));

/** Full chemicals database — base compounds + polymers/nanomaterials */
export const ALL_CHEMICALS = [..._baseCleaned, ...MATERIAL_CHEMICALS];

export type { Chemical } from "./chemicals";
