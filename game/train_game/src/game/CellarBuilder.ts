// Compatibility entry point used by GameEngine; the actual level lives in CellarLevel.
export {
  buildCellarWorld,
  CELLAR_CORRIDORS,
  CELLAR_FINDS,
  CELLAR_PROP_OBSTACLES,
  sampleCellarSdf,
} from './CellarLevel';
export type { CellarFindSpec, CellarPropObstacle, CellarRig, CellarSegment } from './CellarLevel';
