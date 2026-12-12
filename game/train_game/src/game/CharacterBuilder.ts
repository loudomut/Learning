import * as THREE from 'three';
import {
  CharacterModelKey,
  CharacterModelCatalog,
  GameModelCatalog,
  cloneImportedHumanoid,
  getHeadlessCharacterGeometry,
} from './GameModelAssets';

export type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

export type CharacterRole =
  | 'vacationer'
  | 'swim'
  | 'bartender'
  | 'receptionist'
  | 'chef'
  | 'zombie'
  | 'gypsy'
  | 'babka'
  | 'priest'
  | 'parishioner'
  | 'postman';

export type CharacterAnimMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'swim'
  | 'sit'
  | 'volley'
  | 'bartend'
  | 'babka'
  | 'priest'
  | 'parishioner'
  | 'zombie'
  | 'zombie_knock'
  | 'headless'
  | 'supine';

export interface HumanoidOptions {
  role: CharacterRole;
  female?: boolean;
  skinColor?: number;
  topColor?: number;
  bottomColor?: number;
  accentColor?: number;
  hairColor?: number;
  hairStyle?: 'short' | 'bob' | 'long' | 'bun' | 'bald';
  modelKeyOverride?: CharacterModelKey;
  heightScale?: number;
  seed?: number;
  hasCane?: boolean;
  hasSeedsCone?: boolean;
  hasCandle?: boolean;
  hasCross?: boolean;
  hasSack?: boolean;
}

export interface HumanoidRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  hipPivot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  headGroup: THREE.Group;
  neckStump: THREE.Mesh;
  bloodPool: THREE.Mesh;
  armLPivot: THREE.Group;
  forearmLPivot: THREE.Group;
  armRPivot: THREE.Group;
  forearmRPivot: THREE.Group;
  legLPivot: THREE.Group;
  kneeLPivot: THREE.Group;
  legRPivot: THREE.Group;
  kneeRPivot: THREE.Group;
  candleFlame?: THREE.Mesh;
  role: CharacterRole;
  female: boolean;
  baseSkinColor: number;
  baseTopColor: number;
  skinMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  bottomMat: THREE.MeshStandardMaterial;
  eyeIrisMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  mouthMat: THREE.MeshStandardMaterial;
  importedModel?: THREE.Group;
  importedPose?: ImportedHumanoidPose;
  importedHeadMeshes?: { full: THREE.SkinnedMesh; headless: THREE.SkinnedMesh }[];
  importedMaterials?: { material: THREE.Material; color: THREE.Color; emissive?: THREE.Color }[];
  setZombieLook: (enabled: boolean) => void;
  setHeadless: (headless: boolean) => void;
  setCollapsed: (collapsed: boolean) => void;
}

export interface CharacterGeometryLibrary {
  importedModels?: GameModelCatalog;
  headGeo: THREE.LatheGeometry;
  neckGeo: THREE.CylinderGeometry;
  torsoMaleGeo: THREE.LatheGeometry;
  torsoFemaleGeo: THREE.LatheGeometry;
  torsoCoatGeo: THREE.LatheGeometry;
  skirtShortGeo: THREE.LatheGeometry;
  skirtLongGeo: THREE.LatheGeometry;
  pelvisGeo: THREE.SphereGeometry;
  upperLimbGeo: THREE.CapsuleGeometry;
  forearmGeo: THREE.CapsuleGeometry;
  handGeo: THREE.SphereGeometry;
  thighGeo: THREE.CapsuleGeometry;
  calfGeo: THREE.CapsuleGeometry;
  shoeGeo: THREE.LatheGeometry;
  shoulderCapGeo: THREE.SphereGeometry;
  eyeWhiteGeo: THREE.SphereGeometry;
  eyeIrisGeo: THREE.SphereGeometry;
  noseGeo: THREE.SphereGeometry;
  browGeo: THREE.CapsuleGeometry;
  mouthGeo: THREE.CapsuleGeometry;
  hairShortGeo: THREE.SphereGeometry;
  hairShortBackGeo: THREE.LatheGeometry;
  hairBobGeo: THREE.LatheGeometry;
  hairLongGeo: THREE.LatheGeometry;
  hairBunGeo: THREE.SphereGeometry;
  beardGeo: THREE.ConeGeometry;
  earGeo: THREE.SphereGeometry;
  envelopeGeo: THREE.BoxGeometry;
  shakerGeo: THREE.LatheGeometry;
  caneGeo: THREE.CylinderGeometry;
  caneHandleGeo: THREE.TorusGeometry;
  seedConeGeo: THREE.ConeGeometry;
  crossVertGeo: THREE.CapsuleGeometry;
  crossHorizGeo: THREE.CapsuleGeometry;
  candleGeo: THREE.CylinderGeometry;
  flameGeo: THREE.SphereGeometry;
  sackGeo: THREE.SphereGeometry;
  satchelGeo: THREE.CapsuleGeometry;
  earringGeo: THREE.TorusGeometry;
  neckStumpGeo: THREE.CylinderGeometry;
  bloodPoolGeo: THREE.CircleGeometry;
}

interface BonePoseTarget {
  bone: THREE.Bone;
  rest: THREE.Quaternion;
  parentRestInModel: THREE.Quaternion;
  weight: number;
}

export interface ImportedHumanoidPose {
  spine: BonePoseTarget[];
  neck: BonePoseTarget[];
  head: BonePoseTarget[];
  armL: BonePoseTarget[];
  forearmL: BonePoseTarget[];
  handL: BonePoseTarget[];
  armR: BonePoseTarget[];
  forearmR: BonePoseTarget[];
  handR: BonePoseTarget[];
  legL: BonePoseTarget[];
  kneeL: BonePoseTarget[];
  legR: BonePoseTarget[];
  kneeR: BonePoseTarget[];
}

export function createCharacterGeometryLibrary(
  track: TrackFn,
  importedModels?: GameModelCatalog,
): CharacterGeometryLibrary {
  const taperedCapsule = (topRadius: number, bottomRadius: number, length: number) => {
    const baseRadius = (topRadius + bottomRadius) * 0.5;
    const geometry = track(new THREE.CapsuleGeometry(baseRadius, length, 8, 16));
    const position = geometry.attributes.position;
    const halfSpan = length * 0.5 + baseRadius;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      const t = THREE.MathUtils.clamp((y + halfSpan) / (halfSpan * 2), 0, 1);
      const radius = THREE.MathUtils.lerp(bottomRadius, topRadius, t);
      const scale = radius / baseRadius;
      position.setX(i, position.getX(i) * scale);
      position.setZ(i, position.getZ(i) * scale);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    return geometry;
  };
  const headGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.115),
        new THREE.Vector2(0.055, -0.108),
        new THREE.Vector2(0.092, -0.068),
        new THREE.Vector2(0.106, -0.005),
        new THREE.Vector2(0.108, 0.055),
        new THREE.Vector2(0.095, 0.112),
        new THREE.Vector2(0.055, 0.148),
        new THREE.Vector2(0.0, 0.158),
      ],
      24,
    ),
  );
  headGeo.scale(0.86, 0.98, 0.98);

  const neckGeo = track(new THREE.CylinderGeometry(0.048, 0.058, 0.095, 10));

  const torsoMaleGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.132, 0.01),
        new THREE.Vector2(0.125, 0.13),
        new THREE.Vector2(0.158, 0.31),
        new THREE.Vector2(0.172, 0.43),
        new THREE.Vector2(0.125, 0.49),
        new THREE.Vector2(0.062, 0.51),
        new THREE.Vector2(0.0, 0.51),
      ],
      24,
    ),
  );
  torsoMaleGeo.scale(1.06, 1.0, 0.72);

  const torsoFemaleGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.128, 0.01),
        new THREE.Vector2(0.105, 0.15),
        new THREE.Vector2(0.145, 0.31),
        new THREE.Vector2(0.148, 0.42),
        new THREE.Vector2(0.105, 0.48),
        new THREE.Vector2(0.058, 0.5),
        new THREE.Vector2(0.0, 0.5),
      ],
      24,
    ),
  );
  torsoFemaleGeo.scale(1.02, 1.0, 0.72);

  const torsoCoatGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, -0.34),
        new THREE.Vector2(0.22, -0.34),
        new THREE.Vector2(0.195, -0.14),
        new THREE.Vector2(0.165, 0.04),
        new THREE.Vector2(0.155, 0.22),
        new THREE.Vector2(0.17, 0.39),
        new THREE.Vector2(0.13, 0.48),
        new THREE.Vector2(0.062, 0.51),
        new THREE.Vector2(0.0, 0.51),
      ],
      24,
    ),
  );
  torsoCoatGeo.scale(1.05, 1.0, 0.8);

  const skirtShortGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.195, -0.26),
        new THREE.Vector2(0.168, -0.12),
        new THREE.Vector2(0.142, 0.02),
        new THREE.Vector2(0.0, 0.03),
      ],
      16,
    ),
  );
  skirtShortGeo.scale(1.05, 1.0, 0.8);

  const skirtLongGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.26, -0.76),
        new THREE.Vector2(0.225, -0.45),
        new THREE.Vector2(0.185, -0.18),
        new THREE.Vector2(0.145, 0.02),
        new THREE.Vector2(0.0, 0.03),
      ],
      16,
    ),
  );
  skirtLongGeo.scale(1.04, 1.0, 0.84);

  const pelvisGeo = track(new THREE.SphereGeometry(0.145, 12, 10));
  pelvisGeo.scale(1.06, 0.78, 0.76);

  const upperLimbGeo = taperedCapsule(0.061, 0.042, 0.2);
  upperLimbGeo.translate(0, -0.15, 0);

  const forearmGeo = taperedCapsule(0.05, 0.033, 0.18);
  forearmGeo.translate(0, -0.12, 0);

  const handGeo = track(new THREE.SphereGeometry(0.047, 12, 10));
  handGeo.scale(0.78, 1.08, 0.72);

  const thighGeo = taperedCapsule(0.077, 0.051, 0.3);
  thighGeo.translate(0, -0.21, 0);

  const calfGeo = taperedCapsule(0.058, 0.034, 0.32);
  calfGeo.translate(0, -0.215, 0);

  const shoeGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.056, 0.005),
        new THREE.Vector2(0.058, 0.045),
        new THREE.Vector2(0.048, 0.082),
        new THREE.Vector2(0.0, 0.085),
      ],
      12,
    ),
  );
  shoeGeo.scale(0.9, 1.0, 1.65);

  const shoulderCapGeo = track(new THREE.SphereGeometry(0.068, 16, 12));
  const eyeWhiteGeo = track(new THREE.SphereGeometry(0.018, 12, 10));
  eyeWhiteGeo.scale(1.1, 0.88, 0.55);

  const eyeIrisGeo = track(new THREE.SphereGeometry(0.01, 12, 10));
  eyeIrisGeo.scale(1.0, 1.0, 0.65);

  const noseGeo = track(new THREE.SphereGeometry(0.017, 8, 8));
  noseGeo.scale(0.85, 1.25, 1.15);

  const browGeo = track(new THREE.CapsuleGeometry(0.007, 0.026, 4, 6));
  browGeo.rotateZ(Math.PI * 0.5);

  const mouthGeo = track(new THREE.CapsuleGeometry(0.006, 0.028, 4, 6));
  mouthGeo.rotateZ(Math.PI * 0.5);

  // Top hair crown tilted off the forehead so eyebrows & eyes are always completely clear
  const hairShortGeo = track(new THREE.SphereGeometry(0.111, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.41));
  hairShortGeo.scale(0.97, 0.94, 1.03);

  // Back/side nape curtain open in front (+Z)
  const hairShortBackGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.088, -0.052),
        new THREE.Vector2(0.106, -0.015),
        new THREE.Vector2(0.112, 0.045),
        new THREE.Vector2(0.106, 0.095),
        new THREE.Vector2(0.082, 0.128),
      ],
      14,
      Math.PI * 0.44,
      Math.PI * 1.12,
    ),
  );
  hairShortBackGeo.scale(0.99, 1.0, 1.05);

  // Female bob hair open across the front face (-65°..+65° around +Z)
  const hairBobGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.116, -0.092),
        new THREE.Vector2(0.124, -0.02),
        new THREE.Vector2(0.12, 0.06),
        new THREE.Vector2(0.096, 0.128),
        new THREE.Vector2(0.0, 0.16),
      ],
      16,
      Math.PI * 0.36,
      Math.PI * 1.28,
    ),
  );
  hairBobGeo.scale(1.01, 1.0, 1.06);

  // Long hair open across the front face (-68°..+68° around +Z)
  const hairLongGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.132, -0.22),
        new THREE.Vector2(0.124, -0.1),
        new THREE.Vector2(0.121, 0.045),
        new THREE.Vector2(0.098, 0.128),
        new THREE.Vector2(0.0, 0.162),
      ],
      16,
      Math.PI * 0.38,
      Math.PI * 1.24,
    ),
  );
  hairLongGeo.scale(1.01, 1.0, 1.06);

  const hairBunGeo = track(new THREE.SphereGeometry(0.054, 10, 8));

  const beardGeo = track(new THREE.ConeGeometry(0.064, 0.13, 10));
  beardGeo.rotateX(Math.PI);
  beardGeo.scale(0.95, 1.0, 0.65);

  const earGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
  earGeo.scale(0.46, 0.95, 0.72);

  const shakerGeo = track(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.032, 0.005),
        new THREE.Vector2(0.044, 0.11),
        new THREE.Vector2(0.034, 0.165),
        new THREE.Vector2(0.018, 0.185),
        new THREE.Vector2(0.02, 0.205),
        new THREE.Vector2(0.0, 0.21),
      ],
      12,
    ),
  );

  const caneGeo = track(new THREE.CylinderGeometry(0.016, 0.013, 0.86, 8));
  const caneHandleGeo = track(new THREE.TorusGeometry(0.042, 0.015, 6, 12, Math.PI));
  const seedConeGeo = track(new THREE.ConeGeometry(0.056, 0.16, 10));
  const crossVertGeo = track(new THREE.CapsuleGeometry(0.012, 0.16, 4, 6));
  const crossHorizGeo = track(new THREE.CapsuleGeometry(0.011, 0.09, 4, 6));
  crossHorizGeo.rotateZ(Math.PI * 0.5);

  const candleGeo = track(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8));
  const flameGeo = track(new THREE.SphereGeometry(0.022, 8, 8));
  flameGeo.scale(0.75, 1.65, 0.75);

  const sackGeo = track(new THREE.SphereGeometry(0.18, 12, 10));
  sackGeo.scale(0.95, 1.35, 0.82);

  const satchelGeo = track(new THREE.CapsuleGeometry(0.075, 0.12, 5, 8));
  satchelGeo.scale(0.65, 1.0, 1.25);
  const envelopeGeo = track(new THREE.BoxGeometry(0.11, 0.075, 0.004));
  const earringGeo = track(new THREE.TorusGeometry(0.02, 0.004, 6, 10));

  const neckStumpGeo = track(new THREE.CylinderGeometry(0.056, 0.062, 0.042, 10));
  const bloodPoolGeo = track(new THREE.CircleGeometry(0.62, 16));
  bloodPoolGeo.rotateX(-Math.PI * 0.5);

  return {
    importedModels,
    headGeo,
    neckGeo,
    torsoMaleGeo,
    torsoFemaleGeo,
    torsoCoatGeo,
    skirtShortGeo,
    skirtLongGeo,
    pelvisGeo,
    upperLimbGeo,
    forearmGeo,
    handGeo,
    thighGeo,
    calfGeo,
    shoeGeo,
    shoulderCapGeo,
    eyeWhiteGeo,
    eyeIrisGeo,
    noseGeo,
    browGeo,
    mouthGeo,
    hairShortGeo,
    hairShortBackGeo,
    hairBobGeo,
    hairLongGeo,
    hairBunGeo,
    beardGeo,
    earGeo,
    shakerGeo,
    caneGeo,
    caneHandleGeo,
    seedConeGeo,
    crossVertGeo,
    crossHorizGeo,
    candleGeo,
    flameGeo,
    sackGeo,
    satchelGeo,
    envelopeGeo,
    earringGeo,
    neckStumpGeo,
    bloodPoolGeo,
  };
}

function markHumanoidAccessory<T extends THREE.Object3D>(object: T): T {
  object.userData.humanoidAccessory = true;
  return object;
}

function characterModelKey(opts: HumanoidOptions, female: boolean): CharacterModelKey {
  if (opts.modelKeyOverride) return opts.modelKeyOverride;
  if (opts.role === 'zombie') return 'zombie';
  if (opts.role === 'babka') return 'babka';
  if (opts.role === 'gypsy') return female ? 'gypsyFemale' : 'gypsyMale';
  return female ? 'civilianFemale' : 'civilianMale';
}

function buildBoneTargets(
  bonesByName: Map<string, THREE.Bone>,
  importedModel: THREE.Group,
  specs: [string, number][],
): BonePoseTarget[] {
  const rootWorld = importedModel.getWorldQuaternion(new THREE.Quaternion()).invert();
  return specs.flatMap(([name, weight]) => {
    const bone = bonesByName.get(name);
    if (!bone) return [];
    const parentRestInModel = bone.parent
      ? rootWorld.clone().multiply(bone.parent.getWorldQuaternion(new THREE.Quaternion()))
      : new THREE.Quaternion();
    return [{ bone, rest: bone.quaternion.clone(), parentRestInModel, weight }];
  });
}

function attachImportedHumanoid(
  lib: CharacterGeometryLibrary,
  opts: HumanoidOptions,
  female: boolean,
  hipPivot: THREE.Group,
  root: THREE.Group,
  bloodPool: THREE.Mesh,
  neckStump: THREE.Mesh,
  track: TrackFn,
): Pick<HumanoidRig, 'importedModel' | 'importedPose' | 'importedHeadMeshes' | 'importedMaterials'> {
  const zombieVariants = lib.importedModels?.zombieVariants;
  const zombieVariant = opts.role === 'zombie' && zombieVariants?.length
    ? zombieVariants[Math.floor(Math.abs((opts.seed ?? 0) * 37)) % zombieVariants.length]
    : undefined;
  const source = zombieVariant ?? lib.importedModels?.[characterModelKey(opts, female)];
  if (!source) return {};

  const importedModel = cloneImportedHumanoid(source);
  importedModel.position.y -= hipPivot.position.y;
  hipPivot.add(importedModel);

  const materialClones = new Map<THREE.Material, THREE.Material>();
  const importedMaterials: { material: THREE.Material; color: THREE.Color; emissive?: THREE.Color }[] = [];
  importedModel.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const cloneMaterial = (material: THREE.Material) => {
      let clone = materialClones.get(material);
      if (!clone) {
        clone = track(material.clone());
        materialClones.set(material, clone);
        const colorMaterial = clone as THREE.Material & { color?: THREE.Color; emissive?: THREE.Color };
        importedMaterials.push({
          material: clone,
          color: colorMaterial.color?.clone() ?? new THREE.Color(0xffffff),
          emissive: colorMaterial.emissive?.clone(),
        });
        const physicalMaterial = colorMaterial as THREE.Material & { roughness?: number; metalness?: number };
        if (physicalMaterial.roughness !== undefined) physicalMaterial.roughness = Math.max(0.72, physicalMaterial.roughness);
        if (physicalMaterial.metalness !== undefined) physicalMaterial.metalness = Math.min(0.08, physicalMaterial.metalness);
      }
      return clone;
    };
    object.material = Array.isArray(object.material)
      ? object.material.map(cloneMaterial)
      : cloneMaterial(object.material);
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false;
  });

  const bonesByName = new Map<string, THREE.Bone>();
  importedModel.traverse((object) => {
    if (object instanceof THREE.Bone) {
      bonesByName.set(object.name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, ''), object);
    }
  });

  const importedHeadMeshes: { full: THREE.SkinnedMesh; headless: THREE.SkinnedMesh }[] = [];
  if (opts.role === 'zombie') importedModel.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    const headlessGeometry = getHeadlessCharacterGeometry(object.geometry);
    if (!headlessGeometry) return;
    const headless = new THREE.SkinnedMesh(headlessGeometry, object.material);
    headless.name = `${object.name || 'character'}_headless`;
    headless.position.copy(object.position);
    headless.quaternion.copy(object.quaternion);
    headless.scale.copy(object.scale);
    headless.bindMode = object.bindMode;
    headless.bind(object.skeleton, object.bindMatrix.clone());
    headless.castShadow = object.castShadow;
    headless.receiveShadow = object.receiveShadow;
    headless.frustumCulled = false;
    headless.visible = false;
    object.parent?.add(headless);
    importedHeadMeshes.push({ full: object, headless });
  });

  const importedPose: ImportedHumanoidPose = {
    spine: buildBoneTargets(bonesByName, importedModel, [['spine', 0.22], ['spine1', 0.32], ['spine2', 0.32]]),
    neck: buildBoneTargets(bonesByName, importedModel, [['neck', 0.35]]),
    head: buildBoneTargets(bonesByName, importedModel, [['head', 0.85]]),
    armL: buildBoneTargets(bonesByName, importedModel, [['leftshoulder', 0.25], ['leftarm', 0.75]]),
    forearmL: buildBoneTargets(bonesByName, importedModel, [['leftforearm', 1]]),
    handL: buildBoneTargets(bonesByName, importedModel, [['lefthand', 1]]),
    armR: buildBoneTargets(bonesByName, importedModel, [['rightshoulder', 0.25], ['rightarm', 0.75]]),
    forearmR: buildBoneTargets(bonesByName, importedModel, [['rightforearm', 1]]),
    handR: buildBoneTargets(bonesByName, importedModel, [['righthand', 1]]),
    legL: buildBoneTargets(bonesByName, importedModel, [['leftupleg', 1]]),
    kneeL: buildBoneTargets(bonesByName, importedModel, [['leftleg', 1]]),
    legR: buildBoneTargets(bonesByName, importedModel, [['rightupleg', 1]]),
    kneeR: buildBoneTargets(bonesByName, importedModel, [['rightleg', 1]]),
  };

  // Hide the old procedural mannequin; imported characters remain visible.
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || object === bloodPool || object === neckStump) return;
    if (!importedModel.getObjectById(object.id)) object.visible = false;
  });


  return { importedModel, importedPose, importedHeadMeshes, importedMaterials };
}

const _poseEuler = new THREE.Euler();
const _poseDelta = new THREE.Quaternion();
const _poseLocalDelta = new THREE.Quaternion();
const _poseIdentity = new THREE.Quaternion();

function applyBonePose(targets: BonePoseTarget[], x: number, y: number, z: number): void {
  if (!targets.length) return;
  for (const target of targets) {
    _poseEuler.set(x, y, z, 'XYZ');
    _poseDelta.setFromEuler(_poseEuler);
    _poseLocalDelta.copy(target.parentRestInModel).invert().multiply(_poseDelta).multiply(target.parentRestInModel);
    if (target.weight !== 1) _poseLocalDelta.slerp(_poseIdentity, 1 - target.weight);
    target.bone.quaternion.copy(target.rest).premultiply(_poseLocalDelta);
  }
}

function applyImportedHumanoidPose(rig: HumanoidRig): void {
  const pose = rig.importedPose;
  if (!pose) return;
  const torso = rig.torsoPivot.rotation;
  const head = rig.headPivot.rotation;
  applyBonePose(pose.spine, torso.x, torso.y, torso.z);
  applyBonePose(pose.neck, head.x * 0.35, head.y * 0.35, head.z * 0.35);
  applyBonePose(pose.head, head.x * 0.8, head.y * 0.8, head.z * 0.8);

  // Convert the original animation pivots from character space into each
  // imported bone's rest-parent space. This keeps left/right limbs symmetric.
  applyBonePose(pose.armL, rig.armLPivot.rotation.x, rig.armLPivot.rotation.y, rig.armLPivot.rotation.z);
  applyBonePose(pose.forearmL, rig.forearmLPivot.rotation.x, rig.forearmLPivot.rotation.y, rig.forearmLPivot.rotation.z);
  applyBonePose(pose.handL, 0, 0, 0);
  applyBonePose(pose.armR, rig.armRPivot.rotation.x, rig.armRPivot.rotation.y, rig.armRPivot.rotation.z);
  applyBonePose(pose.forearmR, rig.forearmRPivot.rotation.x, rig.forearmRPivot.rotation.y, rig.forearmRPivot.rotation.z);
  applyBonePose(pose.handR, 0, 0, 0);
  applyBonePose(pose.legL, rig.legLPivot.rotation.x, rig.legLPivot.rotation.y, rig.legLPivot.rotation.z);
  applyBonePose(pose.kneeL, rig.kneeLPivot.rotation.x, rig.kneeLPivot.rotation.y, rig.kneeLPivot.rotation.z);
  applyBonePose(pose.legR, rig.legRPivot.rotation.x, rig.legRPivot.rotation.y, rig.legRPivot.rotation.z);
  applyBonePose(pose.kneeR, rig.kneeRPivot.rotation.x, rig.kneeRPivot.rotation.y, rig.kneeRPivot.rotation.z);
}

export function createHumanoid(
  lib: CharacterGeometryLibrary,
  opts: HumanoidOptions,
  track: TrackFn,
): HumanoidRig {
  const role = opts.role;
  const female = opts.female ?? (role === 'babka' || role === 'gypsy' || role === 'receptionist');
  const seed = opts.seed ?? Math.random() * 100;

  const skinPalette = [0xf2cbb2, 0xe8b99b, 0xdeb092, 0xf7d7c4, 0xd49d7a];
  const baseSkinColor =
    opts.skinColor ??
    (role === 'zombie'
      ? 0x8ea884
      : role === 'babka'
        ? 0xd6cfc8
        : skinPalette[Math.floor(Math.abs(Math.sin(seed * 3.1) * 97)) % skinPalette.length]);

  const baseTopColor =
    opts.topColor ??
    (role === 'bartender'
      ? 0xf8fafc
      : role === 'chef'
        ? 0xffffff
        : role === 'receptionist'
          ? 0x1e3a8a
          : role === 'priest'
            ? 0x111827
            : role === 'babka'
              ? 0x262933
              : role === 'postman'
                ? 0x1d4ed8
                : role === 'zombie'
                  ? 0x4b5563
                  : 0x38bdf8);

  const baseBottomColor =
    opts.bottomColor ??
    (role === 'bartender' || role === 'receptionist'
      ? 0x0f172a
      : role === 'priest'
        ? 0x0f172a
        : role === 'babka'
          ? 0x1e293b
          : role === 'postman'
            ? 0x1e293b
            : 0x334155);

  const baseHairColor =
    opts.hairColor ??
    (role === 'babka'
      ? 0xd1d5db
      : role === 'priest'
        ? 0x9ca3af
        : [0x291d14, 0x5c3a21, 0xd4a448, 0x1c1917, 0x854d27][Math.floor(seed * 7) % 5]);

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: baseSkinColor,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const topMat = track(
    new THREE.MeshStandardMaterial({
      color: baseTopColor,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const bottomMat = track(
    new THREE.MeshStandardMaterial({
      color: baseBottomColor,
      roughness: 0.8,
      metalness: 0.04,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.accentColor ?? (role === 'priest' ? 0xfbbf24 : role === 'gypsy' ? 0xf59e0b : 0x0f172a),
      roughness: 0.6,
      metalness: role === 'priest' || role === 'gypsy' ? 0.35 : 0.08,
    }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: baseHairColor,
      roughness: 0.78,
      side: THREE.DoubleSide,
    }),
  );
  const eyeWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
  const eyeIrisMat = track(
    new THREE.MeshStandardMaterial({
      color: role === 'zombie' ? 0xef4444 : role === 'babka' ? 0x1e293b : 0x1e293b,
      emissive: role === 'zombie' ? 0xb91c1c : 0x000000,
      emissiveIntensity: role === 'zombie' ? 1.1 : 0,
      roughness: 0.25,
    }),
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({
      color: role === 'babka' ? 0x7f6e68 : role === 'zombie' ? 0x450a0a : female ? 0xc06868 : 0x9f6458,
      roughness: 0.7,
    }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: role === 'swim' || role === 'vacationer' ? 0x5c5144 : 0x1c1917,
      roughness: 0.84,
    }),
  );

  const root = new THREE.Group();
  const statureSeed = (Math.sin(seed * 13.37) + 1) * 0.5;
  const hScale = (opts.heightScale ?? (female ? 0.96 : 1.01)) * (0.94 + statureSeed * 0.12);
  root.scale.setScalar(hScale);

  const bodyPivot = new THREE.Group();
  const hipPivot = new THREE.Group();
  hipPivot.position.set(0, 0.86, 0);

  // Pelvis / Skirt / Shorts
  const pelvis = new THREE.Mesh(lib.pelvisGeo, bottomMat);
  hipPivot.add(pelvis);

  if (role === 'gypsy' || role === 'priest' || role === 'babka') {
    const longSkirt = new THREE.Mesh(lib.skirtLongGeo, role === 'priest' ? topMat : bottomMat);
    longSkirt.position.y = 0.02;
    hipPivot.add(longSkirt);
  } else if (female && (role === 'vacationer' || role === 'swim')) {
    const shortSkirt = new THREE.Mesh(lib.skirtShortGeo, bottomMat);
    shortSkirt.position.y = 0.02;
    hipPivot.add(shortSkirt);
  }

  // Legs with knee pivots so seated characters bend knees naturally
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.105, -0.02, 0);
  const kneeLPivot = new THREE.Group();
  kneeLPivot.position.set(0, -0.37, 0);
  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.105, -0.02, 0);
  const kneeRPivot = new THREE.Group();
  kneeRPivot.position.set(0, -0.37, 0);

  const isBareLeg = role === 'swim' || role === 'vacationer';
  const thighMat = isBareLeg ? skinMat : bottomMat;
  const calfMat = isBareLeg ? skinMat : bottomMat;

  for (const [legPivot, kneePivot, side] of [
    [legLPivot, kneeLPivot, -1],
    [legRPivot, kneeRPivot, 1],
  ] as const) {
    const thigh = new THREE.Mesh(lib.thighGeo, thighMat);
    const calf = new THREE.Mesh(lib.calfGeo, calfMat);
    const shoe = new THREE.Mesh(lib.shoeGeo, shoeMat);
    shoe.position.set(0, -0.46, 0.028);
    if (isBareLeg) shoe.scale.set(0.92, 0.62, 0.9);
    const knee = new THREE.Mesh(lib.shoulderCapGeo, thighMat);
    knee.scale.set(0.55, 0.62, 0.62);
    knee.position.y = -0.37;
    kneePivot.add(calf, shoe);
    if (side === -1 && role === 'gypsy') {
      // Subtle gold hem trim
      const trim = new THREE.Mesh(lib.shoulderCapGeo, accentMat);
      trim.scale.set(0.6, 0.4, 0.6);
      trim.position.set(0, -0.41, 0);
      kneePivot.add(trim);
    }
    legPivot.add(thigh, knee, kneePivot);
  }
  hipPivot.add(legLPivot, legRPivot);

  // Torso
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.04, 0);

  const torsoGeo =
    role === 'babka' || role === 'parishioner' || role === 'postman'
      ? lib.torsoCoatGeo
      : female
        ? lib.torsoFemaleGeo
        : lib.torsoMaleGeo;
  const torsoMesh = new THREE.Mesh(torsoGeo, topMat);
  torsoPivot.add(torsoMesh);

  // Role torso accents (vests, aprons, priest stole, necktie)
  if (role === 'bartender' || role === 'gypsy' || role === 'chef') {
    const vestMesh = new THREE.Mesh(
      female ? lib.torsoFemaleGeo : lib.torsoMaleGeo,
      accentMat,
    );
    vestMesh.scale.set(1.04, role === 'chef' ? 0.56 : 0.78, 1.06);
    vestMesh.position.y = role === 'chef' ? 0.02 : 0.1;
    torsoPivot.add(vestMesh);
  } else if (role === 'priest') {
    const stole = new THREE.Mesh(lib.crossVertGeo, accentMat);
    stole.scale.set(2.2, 3.2, 0.6);
    stole.position.set(0, 0.08, 0.13);
    torsoPivot.add(stole);
  } else if (role === 'babka') {
    // Draped dark apron over coat
    const apron = new THREE.Mesh(lib.skirtShortGeo, accentMat);
    apron.scale.set(0.84, 1.5, 0.92);
    apron.position.set(0, 0.14, 0.03);
    torsoPivot.add(apron);
  } else if (role === 'postman') {
    const satchel = new THREE.Mesh(lib.satchelGeo, track(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 })));
    satchel.position.set(0.19, 0.06, 0.03);
    torsoPivot.add(markHumanoidAccessory(satchel));
  }

  if (role === 'gypsy' && (opts.hasSack ?? true)) {
    // Sack carried on shoulder/back
    const sack = new THREE.Mesh(lib.sackGeo, track(new THREE.MeshStandardMaterial({ color: 0xa17c50, roughness: 0.9 })));
    sack.position.set(-0.18, 0.34, -0.15);
    sack.rotation.z = 0.25;
    torsoPivot.add(markHumanoidAccessory(sack));
  }

  // Neck & Head
  const neckMesh = new THREE.Mesh(lib.neckGeo, skinMat);
  neckMesh.position.set(0, 0.535, 0);
  torsoPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.61, 0);

  const neckStump = new THREE.Mesh(
    lib.neckStumpGeo,
    track(new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 })),
  );
  neckStump.position.y = -0.05;
  neckStump.visible = false;
  headPivot.add(neckStump);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.065, 0);
  headGroup.scale.setScalar(0.9 + statureSeed * 0.04);

  const headMesh = new THREE.Mesh(lib.headGeo, skinMat);
  headGroup.add(headMesh);

  // Face features (+Z forward) positioned cleanly proud of headGeo surface
  const nose = new THREE.Mesh(lib.noseGeo, skinMat);
  nose.position.set(0, -0.004, 0.115);
  headGroup.add(nose);

  for (const sx of [-0.098, 0.098]) {
    const ear = new THREE.Mesh(lib.earGeo, skinMat);
    ear.position.set(sx, 0.006, -0.002);
    headGroup.add(ear);
  }

  const eyeL = new THREE.Group();
  eyeL.position.set(-0.036, 0.022, 0.104);
  const eyeWhiteL = new THREE.Mesh(lib.eyeWhiteGeo, eyeWhiteMat);
  const eyeIrisL = new THREE.Mesh(lib.eyeIrisGeo, eyeIrisMat);
  eyeIrisL.position.z = 0.008;
  eyeL.add(eyeWhiteL, eyeIrisL);

  const eyeR = new THREE.Group();
  eyeR.position.set(0.036, 0.022, 0.104);
  const eyeWhiteR = new THREE.Mesh(lib.eyeWhiteGeo, eyeWhiteMat);
  const eyeIrisR = new THREE.Mesh(lib.eyeIrisGeo, eyeIrisMat);
  eyeIrisR.position.z = 0.008;
  eyeR.add(eyeWhiteR, eyeIrisR);
  headGroup.add(eyeL, eyeR);

  // Eyebrows (babka gets sunken stern furrowed brows)
  const browL = new THREE.Mesh(lib.browGeo, hairMat);
  browL.position.set(-0.036, 0.048, 0.107);
  browL.rotation.z = role === 'babka' ? -0.22 : 0.05;
  const browR = new THREE.Mesh(lib.browGeo, hairMat);
  browR.position.set(0.036, 0.048, 0.107);
  browR.rotation.z = role === 'babka' ? 0.22 : -0.05;
  headGroup.add(browL, browR);

  // Mouth (babka has NO smile — stern neutral/downturned elderly mouth; zero creepy grin!)
  const mouth = new THREE.Mesh(lib.mouthGeo, mouthMat);
  mouth.position.set(0, -0.048, 0.104);
  if (role === 'babka') {
    mouth.scale.set(0.85, 0.72, 0.8);
  }
  headGroup.add(mouth);

  // Optional Babka sunken cheekbone shadows (natural gaunt elder look, NO red eyes!)
  if (role === 'babka') {
    const hollowMat = track(new THREE.MeshStandardMaterial({ color: 0xa89f97, roughness: 0.9 }));
    for (const sx of [-0.042, 0.042]) {
      const hollow = new THREE.Mesh(lib.eyeWhiteGeo, hollowMat);
      hollow.scale.set(1.25, 0.65, 0.4);
      hollow.position.set(sx, 0.002, 0.095);
      headGroup.add(hollow);
    }
  }

  // Priest beard (sculpted below chin/mouth, never covering upper face)
  if (role === 'priest') {
    const beard = new THREE.Mesh(lib.beardGeo, hairMat);
    beard.position.set(0, -0.105, 0.068);
    headGroup.add(beard);
  }

  // Gypsy hoop earrings
  if (role === 'gypsy') {
    for (const sx of [-0.105, 0.105]) {
      const ring = new THREE.Mesh(lib.earringGeo, accentMat);
      ring.position.set(sx, -0.02, 0.01);
      ring.rotation.y = Math.PI * 0.5;
      headGroup.add(markHumanoidAccessory(ring));
    }
  }

  // Hair style for the bareheaded character silhouette.
  const hairStyle =
    opts.hairStyle ??
    (role === 'babka'
      ? 'bun'
      : role === 'priest'
        ? 'long'
        : female
          ? role === 'gypsy'
            ? 'long'
            : 'bob'
          : 'short');

  if (hairStyle === 'short') {
    const crown = new THREE.Mesh(lib.hairShortGeo, hairMat);
    crown.position.set(0, 0.048, -0.01);
    crown.rotation.x = -0.22;
    const back = new THREE.Mesh(lib.hairShortBackGeo, hairMat);
    back.position.set(0, 0.02, -0.012);
    headGroup.add(crown, back);
  } else if (hairStyle === 'bob') {
    const h = new THREE.Mesh(lib.hairBobGeo, hairMat);
    h.position.set(0, 0.015, -0.014);
    headGroup.add(h);
  } else if (hairStyle === 'long') {
    const h = new THREE.Mesh(lib.hairLongGeo, hairMat);
    h.position.set(0, 0.015, -0.016);
    headGroup.add(h);
  } else if (hairStyle === 'bun') {
    const crown = new THREE.Mesh(lib.hairShortGeo, hairMat);
    crown.position.set(0, 0.048, -0.01);
    crown.rotation.x = -0.22;
    const back = new THREE.Mesh(lib.hairShortBackGeo, hairMat);
    back.position.set(0, 0.02, -0.012);
    headGroup.add(crown, back);
    const bun = new THREE.Mesh(lib.hairBunGeo, hairMat);
    bun.position.set(0, 0.065, -0.114);
    headGroup.add(bun);
  }

  headPivot.add(headGroup);
  torsoPivot.add(headPivot);

  // Arms
  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.16, 0.42, 0);
  const forearmLPivot = new THREE.Group();
  forearmLPivot.position.set(0, -0.245, 0);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.16, 0.42, 0);
  const forearmRPivot = new THREE.Group();
  forearmRPivot.position.set(0, -0.245, 0);

  const sleeveMat = role === 'swim' || role === 'vacationer' ? skinMat : topMat;
  for (const [armPivot, forearmPivot] of [
    [armLPivot, forearmLPivot],
    [armRPivot, forearmRPivot],
  ] as const) {
    const shoulderCap = new THREE.Mesh(lib.shoulderCapGeo, sleeveMat);
    shoulderCap.scale.set(0.5, 0.64, 0.68);
    const upperArm = new THREE.Mesh(lib.upperLimbGeo, sleeveMat);
    const forearm = new THREE.Mesh(
      lib.forearmGeo,
      role === 'babka' || role === 'priest' || role === 'parishioner' || role === 'postman' ? topMat : skinMat,
    );
    const hand = new THREE.Mesh(lib.handGeo, skinMat);
    hand.position.y = -0.255;
    forearmPivot.add(forearm, hand);
    armPivot.add(shoulderCap, upperArm, forearmPivot);
  }

  // Hand-held role props
  let candleFlame: THREE.Mesh | undefined;
  if (role === 'bartender') {
    const shakerMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.2 }));
    const shaker = new THREE.Mesh(lib.shakerGeo, shakerMat);
    shaker.position.set(0, -0.25, 0.06);
    shaker.rotation.x = Math.PI * 0.35;
    forearmRPivot.add(markHumanoidAccessory(shaker));
  } else if (role === 'babka') {
    if (opts.hasCane ?? true) {
      const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }));
      const cane = new THREE.Mesh(lib.caneGeo, woodMat);
      cane.position.set(0, -0.62, 0.09);
      cane.rotation.x = 0.14;
      const handle = new THREE.Mesh(lib.caneHandleGeo, woodMat);
      handle.position.set(0, -0.2, 0.06);
      handle.rotation.y = Math.PI * 0.5;
      forearmRPivot.add(markHumanoidAccessory(cane), markHumanoidAccessory(handle));
    }

    if (opts.hasSeedsCone ?? true) {
      const paperMat = track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 }));
      const cone = new THREE.Mesh(lib.seedConeGeo, paperMat);
      cone.position.set(0, -0.24, 0.06);
      cone.rotation.x = -Math.PI * 0.72;
      forearmLPivot.add(markHumanoidAccessory(cone));
    }
  } else if (role === 'priest' && (opts.hasCross ?? true)) {
    const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.28 }));
    const cv = new THREE.Mesh(lib.crossVertGeo, goldMat);
    const ch = new THREE.Mesh(lib.crossHorizGeo, goldMat);
    ch.position.y = 0.035;
    const crossGrp = new THREE.Group();
    crossGrp.add(cv, ch);
    crossGrp.position.set(0, -0.26, 0.08);
    crossGrp.rotation.x = 0.35;
    forearmRPivot.add(markHumanoidAccessory(crossGrp));
  } else if (role === 'parishioner' && (opts.hasCandle ?? true)) {
    const waxMat = track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }));
    const candle = new THREE.Mesh(lib.candleGeo, waxMat);
    candle.position.set(0, -0.22, 0.07);
    const flameMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
    );
    candleFlame = new THREE.Mesh(lib.flameGeo, flameMat);
    candleFlame.position.set(0, -0.11, 0.07);
    forearmRPivot.add(markHumanoidAccessory(candle), markHumanoidAccessory(candleFlame));
  } else if (role === 'postman') {
    const envMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
    const envelope = new THREE.Mesh(lib.envelopeGeo, envMat);
    envelope.scale.set(0.6, 0.5, 0.85);
    envelope.position.set(0, -0.24, 0.06);
    forearmRPivot.add(markHumanoidAccessory(envelope));
  }

  torsoPivot.add(armLPivot, armRPivot);
  hipPivot.add(torsoPivot);

  const bloodPool = new THREE.Mesh(
    lib.bloodPoolGeo,
    track(
      new THREE.MeshStandardMaterial({
        color: 0x7f1d1d,
        roughness: 0.2,
        metalness: 0.05,
        transparent: true,
        opacity: 0.88,
      }),
    ),
  );
  bloodPool.position.y = 0.022;
  bloodPool.visible = false;

  bodyPivot.add(hipPivot);
  root.add(bodyPivot, bloodPool);

  const imported = attachImportedHumanoid(lib, opts, female, hipPivot, root, bloodPool, neckStump, track);

  const setZombieLook = (enabled: boolean) => {
    if (enabled) {
      skinMat.color.setHex(0x88a47c);
      topMat.color.setHex(baseTopColor).lerp(new THREE.Color(0x4b5548), 0.45);
      eyeIrisMat.color.setHex(0xef4444);
      eyeIrisMat.emissive.setHex(0xdc2626);
      eyeIrisMat.emissiveIntensity = 1.25;
      mouthMat.color.setHex(0x450a0a);
    } else {
      skinMat.color.setHex(baseSkinColor);
      topMat.color.setHex(baseTopColor);
      eyeIrisMat.color.setHex(0x1e293b);
      eyeIrisMat.emissive.setHex(0x000000);
      eyeIrisMat.emissiveIntensity = 0;
      mouthMat.color.setHex(role === 'babka' ? 0x7f6e68 : female ? 0xc06868 : 0x9f6458);
    }
    imported.importedMaterials?.forEach(({ material, color, emissive }) => {
      const texturedMaterial = material as THREE.Material & {
        color?: THREE.Color;
        emissive?: THREE.Color;
        emissiveIntensity?: number;
      };
      if (texturedMaterial.color) {
        texturedMaterial.color.copy(color);
        if (enabled) texturedMaterial.color.multiply(new THREE.Color(0x87947c));
      }
      if (texturedMaterial.emissive && emissive) {
        texturedMaterial.emissive.copy(emissive);
        texturedMaterial.emissiveIntensity = 0;
      }
    });
  };

  const setHeadless = (headless: boolean) => {
    headGroup.visible = !headless;
    neckStump.visible = headless;
    imported.importedHeadMeshes?.forEach(({ full, headless: bodyOnly }) => {
      full.visible = !headless;
      bodyOnly.visible = headless;
    });
  };

  const setCollapsed = (collapsed: boolean) => {
    if (collapsed) {
      bodyPivot.position.set(0, 0.15, 0);
      bodyPivot.rotation.set(-Math.PI * 0.48, 0, 0.14);
      armLPivot.rotation.set(-0.6, 0, -0.45);
      armRPivot.rotation.set(-0.4, 0, 0.55);
      legLPivot.rotation.set(0.18, 0, -0.1);
      legRPivot.rotation.set(-0.12, 0, 0.12);
      bloodPool.visible = true;
    } else {
      bodyPivot.position.set(0, 0, 0);
      bodyPivot.rotation.set(0, 0, 0);
      bloodPool.visible = false;
    }
  };

  return {
    root,
    bodyPivot,
    hipPivot,
    torsoPivot,
    headPivot,
    headGroup,
    neckStump,
    bloodPool,
    armLPivot,
    forearmLPivot,
    armRPivot,
    forearmRPivot,
    legLPivot,
    kneeLPivot,
    legRPivot,
    kneeRPivot,
    candleFlame,
    role,
    female,
    baseSkinColor,
    baseTopColor,
    skinMat,
    topMat,
    bottomMat,
    eyeIrisMat,
    hairMat,
    mouthMat,
    ...imported,
    setZombieLook,
    setHeadless,
    setCollapsed,
  };
}

export function animateHumanoid(
  rig: HumanoidRig,
  mode: CharacterAnimMode,
  phase: number,
  speedFactor = 1.0,
  elapsedSec = 0,
): void {
  animateHumanoidProcedural(rig, mode, phase, speedFactor, elapsedSec);
  applyImportedHumanoidPose(rig);
}

function animateHumanoidProcedural(
  rig: HumanoidRig,
  mode: CharacterAnimMode,
  phase: number,
  speedFactor = 1.0,
  elapsedSec = 0,
): void {
  rig.kneeLPivot.rotation.set(0, 0, 0);
  rig.kneeRPivot.rotation.set(0, 0, 0);

  if (mode === 'supine') {
    rig.bodyPivot.position.set(0, 0.12, -0.35);
    rig.bodyPivot.rotation.set(-Math.PI * 0.48, 0, 0);
    rig.torsoPivot.rotation.set(0, 0, 0);
    rig.headPivot.rotation.set(0.18, Math.sin(phase * 0.25) * 0.06, 0);
    rig.armLPivot.rotation.set(0.1, 0, -0.16);
    rig.armRPivot.rotation.set(0.1, 0, 0.16);
    rig.forearmLPivot.rotation.set(-0.15, 0, 0);
    rig.forearmRPivot.rotation.set(-0.15, 0, 0);
    rig.legLPivot.rotation.set(0.06, 0, -0.05);
    rig.legRPivot.rotation.set(0.06, 0, 0.05);
    return;
  }

  if (mode === 'sit') {
    const breath = Math.sin(phase * 0.45);
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.bodyPivot.position.set(0, -0.76, -0.04);
    rig.torsoPivot.rotation.set(0.05 + breath * 0.015, Math.sin(phase * 0.22) * 0.07, 0);
    rig.headPivot.rotation.set(Math.sin(phase * 0.3) * 0.04, Math.sin(phase * 0.42) * 0.16, 0);
    rig.armLPivot.rotation.set(-0.48 + breath * 0.03, 0, -0.14);
    rig.armRPivot.rotation.set(-0.48 - breath * 0.03, 0, 0.14);
    rig.forearmLPivot.rotation.set(-0.72, 0, 0);
    rig.forearmRPivot.rotation.set(-0.72, 0, 0);
    rig.legLPivot.rotation.set(-1.48, 0, -0.06);
    rig.legRPivot.rotation.set(-1.48, 0, 0.06);
    rig.kneeLPivot.rotation.set(1.42, 0, 0);
    rig.kneeRPivot.rotation.set(1.42, 0, 0);
    return;
  }

  if (mode === 'swim') {
    const waveBob = Math.sin(phase * 0.72) * 0.025;
    const armPaddle = Math.sin(phase * 0.9) * 0.14;
    rig.bodyPivot.position.set(0, -1.16 + waveBob, 0);
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.torsoPivot.rotation.set(0.03, Math.sin(phase * 0.42) * 0.14, 0);
    rig.headPivot.rotation.set(-0.04 + Math.sin(phase * 0.35) * 0.05, Math.sin(phase * 0.5) * 0.24, 0);
    rig.armLPivot.rotation.set(-0.42 + armPaddle, 0, -0.36);
    rig.armRPivot.rotation.set(-0.42 - armPaddle, 0, 0.36);
    rig.forearmLPivot.rotation.set(-0.68, 0, 0);
    rig.forearmRPivot.rotation.set(-0.68, 0, 0);
    rig.legLPivot.rotation.set(Math.sin(phase * 0.8) * 0.08, 0, 0);
    rig.legRPivot.rotation.set(-Math.sin(phase * 0.8) * 0.08, 0, 0);
    return;
  }

  // Upright modes
  rig.bodyPivot.rotation.set(0, 0, 0);

  if (mode === 'idle') {
    const breath = Math.sin(phase * 0.55);
    rig.bodyPivot.position.set(0, breath * 0.012, 0);
    rig.torsoPivot.rotation.set(0.02 + breath * 0.015, Math.sin(phase * 0.22) * 0.05, 0);
    rig.headPivot.rotation.set(Math.sin(phase * 0.3) * 0.04, Math.sin(phase * 0.4) * 0.12, 0);
    rig.armLPivot.rotation.set(0.05 + breath * 0.03, 0, -0.07);
    rig.armRPivot.rotation.set(0.05 - breath * 0.03, 0, 0.07);
    rig.forearmLPivot.rotation.set(-0.18, 0, 0);
    rig.forearmRPivot.rotation.set(-0.18, 0, 0);
    rig.legLPivot.rotation.set(0, 0, 0);
    rig.legRPivot.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'bartend') {
    const shake = Math.sin(phase * 3.8);
    rig.bodyPivot.position.set(0, Math.abs(shake) * 0.02, 0);
    rig.torsoPivot.rotation.set(0.06, Math.sin(phase * 0.9) * 0.14, 0);
    rig.headPivot.rotation.set(0.04, Math.sin(phase * 0.65) * 0.16, 0);
    rig.armLPivot.rotation.set(-0.55, 0, -0.15);
    rig.forearmLPivot.rotation.set(-0.65, 0, 0);
    rig.armRPivot.rotation.set(-0.95 + shake * 0.35, 0, 0.15);
    rig.forearmRPivot.rotation.set(-0.85 + shake * 0.45, 0, 0);
    rig.legLPivot.rotation.set(0, 0, 0);
    rig.legRPivot.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'volley') {
    const hop = Math.max(0, Math.sin(phase * 1.4));
    rig.bodyPivot.position.set(0, hop * 0.24, 0);
    rig.torsoPivot.rotation.set(0.14 - hop * 0.18, Math.sin(phase * 0.7) * 0.18, 0);
    rig.headPivot.rotation.set(-0.16, 0, 0);
    rig.armLPivot.rotation.set(-0.85 - hop * 1.35, 0, -0.25);
    rig.armRPivot.rotation.set(-0.85 - hop * 1.45, 0, 0.25);
    rig.forearmLPivot.rotation.set(-0.45, 0, 0);
    rig.forearmRPivot.rotation.set(-0.45, 0, 0);
    rig.legLPivot.rotation.set(hop * 0.24, 0, 0);
    rig.legRPivot.rotation.set(-hop * 0.24, 0, 0);
    return;
  }

  if (mode === 'babka') {
    const stride = Math.sin(phase) * 0.38 * speedFactor;
    rig.bodyPivot.position.set(0, Math.abs(Math.sin(phase)) * 0.025 * speedFactor, 0);
    rig.torsoPivot.rotation.set(0.36, 0, Math.sin(phase) * 0.04);
    rig.headPivot.rotation.set(-0.24, Math.sin(phase * 0.45) * 0.1, 0);
    rig.legLPivot.rotation.set(stride, 0, 0);
    rig.legRPivot.rotation.set(-stride, 0, 0);
    rig.armLPivot.rotation.set(-0.35 - stride * 0.3, 0, -0.06);
    rig.forearmLPivot.rotation.set(-0.52, 0, 0);
    rig.armRPivot.rotation.set(-0.42 + stride * 0.45, 0, 0.06);
    rig.forearmRPivot.rotation.set(-0.35, 0, 0);
    return;
  }

  if (mode === 'priest') {
    const sway = Math.sin(phase * 0.7);
    rig.bodyPivot.position.set(0, Math.abs(sway) * 0.012, 0);
    rig.torsoPivot.rotation.set(0.04, sway * 0.12, 0);
    rig.headPivot.rotation.set(0.05, Math.sin(phase * 0.35) * 0.12, 0);
    rig.armLPivot.rotation.set(-0.3, 0, -0.1);
    rig.forearmLPivot.rotation.set(-0.5, 0, 0);
    rig.armRPivot.rotation.set(-0.72 + Math.sin(phase * 1.1) * 0.14, 0, 0.1);
    rig.forearmRPivot.rotation.set(-0.55, 0, 0);
    rig.legLPivot.rotation.set(0, 0, 0);
    rig.legRPivot.rotation.set(0, 0, 0);
    return;
  }

  if (mode === 'parishioner') {
    const sway = Math.sin(phase * 0.65);
    rig.bodyPivot.position.set(0, Math.abs(sway) * 0.01, 0);
    rig.torsoPivot.rotation.set(0.06, sway * 0.06, 0);
    rig.headPivot.rotation.set(0.14, sway * 0.05, 0);
    rig.armLPivot.rotation.set(-0.1, 0, -0.06);
    rig.armRPivot.rotation.set(-0.62, 0, -0.08);
    rig.forearmRPivot.rotation.set(-0.65, 0, 0);
    rig.legLPivot.rotation.set(0, 0, 0);
    rig.legRPivot.rotation.set(0, 0, 0);
    if (rig.candleFlame) {
      const f = 0.85 + Math.sin(elapsedSec * 14 + phase) * 0.22;
      rig.candleFlame.scale.set(0.75 * f, 1.65 * f, 0.75 * f);
    }
    return;
  }

  if (mode === 'zombie' || mode === 'zombie_knock' || mode === 'headless') {
    const stride = mode === 'zombie_knock' ? 0.12 : Math.sin(phase) * 0.62 * speedFactor;
    const lurch = Math.sin(phase * 0.5) * 0.12;
    rig.bodyPivot.position.set(0, Math.abs(Math.sin(phase)) * 0.04 * speedFactor, 0);
    rig.torsoPivot.rotation.set(
      mode === 'headless' ? -0.12 : 0.18 + Math.sin(phase * 2) * 0.05,
      mode === 'headless' ? Math.sin(phase * 1.4) * 0.35 : 0,
      lurch,
    );
    rig.headPivot.rotation.set(0.08 + Math.sin(phase * 1.3) * 0.12, lurch * 1.3, lurch * 0.8);
    rig.legLPivot.rotation.set(stride, 0, 0);
    rig.legRPivot.rotation.set(-stride, 0, 0);

    if (mode === 'zombie_knock') {
      const poundL = -1.35 + Math.sin(phase * 2.2) * 0.45;
      const poundR = -1.35 - Math.sin(phase * 2.2) * 0.45;
      rig.armLPivot.rotation.set(poundL, 0, -0.08);
      rig.armRPivot.rotation.set(poundR, 0, 0.08);
      rig.forearmLPivot.rotation.set(-0.45, 0, 0);
      rig.forearmRPivot.rotation.set(-0.45, 0, 0);
    } else if (mode === 'headless') {
      rig.armLPivot.rotation.set(-0.9 + Math.sin(phase * 2.3) * 0.8, 0, -0.45);
      rig.armRPivot.rotation.set(-0.9 - Math.sin(phase * 2.3) * 0.8, 0, 0.45);
      rig.forearmLPivot.rotation.set(-0.5, 0, 0);
      rig.forearmRPivot.rotation.set(-0.5, 0, 0);
    } else {
      rig.armLPivot.rotation.set(-1.28 + Math.sin(phase * 0.9) * 0.14, 0, -0.1);
      rig.armRPivot.rotation.set(-1.28 - Math.sin(phase * 0.9) * 0.14, 0, 0.1);
      rig.forearmLPivot.rotation.set(-0.22, 0, 0);
      rig.forearmRPivot.rotation.set(-0.22, 0, 0);
    }
    return;
  }

  // 'walk' or 'run'
  const isRun = mode === 'run';
  const amp = (isRun ? 0.86 : 0.56) * speedFactor;
  const stride = Math.sin(phase) * amp;
  rig.bodyPivot.position.set(0, Math.abs(Math.sin(phase)) * (isRun ? 0.075 : 0.032) * speedFactor, 0);
  rig.torsoPivot.rotation.set(isRun ? 0.14 : 0.04, -stride * 0.14, Math.cos(phase) * 0.03);
  rig.headPivot.rotation.set(isRun ? -0.08 : 0.02, stride * 0.08, 0);
  rig.legLPivot.rotation.set(stride, 0, 0);
  rig.legRPivot.rotation.set(-stride, 0, 0);
  rig.armLPivot.rotation.set(-stride * 0.85, 0, -0.07);
  rig.armRPivot.rotation.set(stride * 0.85, 0, 0.07);
  rig.forearmLPivot.rotation.set(isRun ? -0.92 : -0.32 - Math.max(0, stride) * 0.25, 0, 0);
  rig.forearmRPivot.rotation.set(isRun ? -0.92 : -0.32 - Math.max(0, -stride) * 0.25, 0, 0);
}
