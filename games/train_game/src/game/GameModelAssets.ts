import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  clone as cloneSkinnedModel,
} from 'three/addons/utils/SkeletonUtils.js';
import maleModelUrl from '../assets/game-pack/characters/Character_01.fbx?url';
import femaleModelUrl from '../assets/game-pack/characters/Character_29_Female.fbx?url';
import babkaModelUrl from '../assets/game-pack/characters/Character_51_Female.fbx?url';
import gypsyFemaleModelUrl from '../assets/game-pack/characters/Character_55_Female.fbx?url';
import gypsyMaleModelUrl from '../assets/game-pack/characters/Character_Male_47.fbx?url';
import zombieOneModelUrl from '../assets/game-pack/characters/Character_Monster_06.fbx?url';
import zombieTwoModelUrl from '../assets/game-pack/characters/Character_Monster_07.fbx?url';
import maleTextureUrl from '../assets/game-pack/characters/Character_01.png?url';
import femaleTextureUrl from '../assets/game-pack/characters/Character_29_Female.png?url';
import babkaTextureUrl from '../assets/game-pack/characters/Character_51_Female.png?url';
import gypsyFemaleTextureUrl from '../assets/game-pack/characters/Character_55_Female.png?url';
import gypsyMaleTextureUrl from '../assets/game-pack/characters/Character_Male_47.png?url';
import zombieOneTextureUrl from '../assets/game-pack/characters/Character_Monster_06.png?url';
import zombieTwoTextureUrl from '../assets/game-pack/characters/Character_Monster_07.png?url';

export type CharacterModelKey =
  | 'civilianMale'
  | 'civilianFemale'
  | 'vdvMale'
  | 'babka'
  | 'gypsyMale'
  | 'gypsyFemale'
  | 'zombie';

export type CharacterModelCatalog = Partial<Record<CharacterModelKey, THREE.Group>>;

export type TrafficCarModelKey = 'sedan' | 'hatchback' | 'suv' | 'van' | 'police' | 'taxi';

export interface GameModelCatalog extends CharacterModelCatalog {
  zombieVariants?: THREE.Group[];
  trafficCars?: Partial<Record<TrafficCarModelKey, THREE.Group[]>>;
  trees?: THREE.Group[];
}

const modelSources: { key: CharacterModelKey; url: string; texture: string; textureStyle?: 'vdv' }[] = [
  { key: 'civilianMale', url: maleModelUrl, texture: maleTextureUrl },
  { key: 'civilianFemale', url: femaleModelUrl, texture: femaleTextureUrl },
  { key: 'vdvMale', url: maleModelUrl, texture: maleTextureUrl, textureStyle: 'vdv' },
  { key: 'babka', url: babkaModelUrl, texture: babkaTextureUrl },
  { key: 'gypsyFemale', url: gypsyFemaleModelUrl, texture: gypsyFemaleTextureUrl },
  { key: 'gypsyMale', url: gypsyMaleModelUrl, texture: gypsyMaleTextureUrl },
];

const zombieSources = [
  { url: zombieOneModelUrl, texture: zombieOneTextureUrl },
  { url: zombieTwoModelUrl, texture: zombieTwoTextureUrl },
];

const carObjUrls = import.meta.glob('../assets/game-pack/cars/*.obj', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>;
const carTextureUrls = import.meta.glob('../assets/game-pack/cars/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>;
const treeModelUrls = import.meta.glob('../assets/game-pack/trees/models/*.fbx', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>;
const treeTextureUrls = import.meta.glob('../assets/game-pack/trees/textures/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>;

const carSources: { key: TrafficCarModelKey; model: string; textures: string[]; length: number }[] = [
  {
    key: 'hatchback', model: 'Car01.obj', length: 3.65,
    textures: ['Car01_red.png', 'Car01_blue.png', 'Car01_gray.png'],
  },
  {
    key: 'suv', model: 'Car04.obj', length: 4.15,
    textures: ['Car04.png', 'Car04_grey.png', 'Car04_orange.png'],
  },
  {
    key: 'police', model: 'Car05_Police.obj', length: 3.95,
    textures: ['Car05_Police.png'],
  },
  {
    key: 'taxi', model: 'Car05_Taxi.obj', length: 3.95,
    textures: ['Car05_Taxi.png'],
  },
  {
    key: 'sedan', model: 'Car07.obj', length: 3.95,
    textures: ['Car07.png', 'Car07_red.png', 'Car07_brown.png', 'Car07_green.png', 'Car07_grey.png', 'Car07_black.png'],
  },
  {
    key: 'van', model: 'Car08.obj', length: 4.45,
    textures: ['Car08.png', 'Car08_grey.png', 'Car08_mail.png'],
  },
];

const treeSourceNames = ['tree01.fbx', 'tree07.fbx', 'tree12.fbx', 'tree20.fbx'];

const headlessGeometryCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
let gameCatalogPromise: Promise<GameModelCatalog> | undefined;

function basename(path: string): string {
  return decodeURIComponent(path).replaceAll('\\', '/').split('/').pop() ?? '';
}

async function loadTrafficCar(
  objLoader: OBJLoader,
  textureLoader: THREE.TextureLoader,
  source: (typeof carSources)[number],
  textureName: string,
): Promise<THREE.Group> {
  const objUrl = Object.entries(carObjUrls).find(([path]) => basename(path) === source.model)?.[1];
  const textureUrl = Object.entries(carTextureUrls).find(([path]) => basename(path) === textureName)?.[1];
  if (!objUrl || !textureUrl) throw new Error(`Missing car asset ${source.model} / ${textureName}`);
  const response = await fetch(objUrl);
  if (!response.ok) throw new Error(`Car model request failed (${response.status}): ${source.model}`);
  const model = objLoader.parse(await response.text());
  const texture = await textureLoader.loadAsync(textureUrl);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.62, metalness: 0.04 });
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.material = material;
    object.castShadow = true;
    object.receiveShadow = true;
  });
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = source.length / Math.max(size.z, 0.01);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.userData.modelLength = source.length;
  model.userData.modelHeight = size.y * scale;
  model.updateMatrixWorld(true);
  return model;
}

async function loadTree(
  loader: FBXLoader,
  textureLoader: THREE.TextureLoader,
  name: string,
): Promise<THREE.Group> {
  const url = Object.entries(treeModelUrls).find(([path]) => basename(path) === name)?.[1];
  const textureName = name.replace(/\.fbx$/i, '.png');
  const textureUrl = Object.entries(treeTextureUrls).find(([path]) => basename(path) === textureName)?.[1];
  if (!url || !textureUrl) throw new Error(`Missing tree model or texture ${name}`);
  const [model, texture] = await Promise.all([loader.loadAsync(url), textureLoader.loadAsync(textureUrl)]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const leafMaterial = new THREE.MeshStandardMaterial({
    map: texture,
    side: THREE.DoubleSide,
    alphaTest: 0.32,
    roughness: 0.92,
  });
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const original = Array.isArray(object.material) ? object.material : [object.material];
    original.forEach((material) => material.dispose());
    object.material = leafMaterial;
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false;
  });
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = 5.8 / Math.max(size.y, 0.01);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.updateMatrixWorld(true);
  return model;
}

async function loadCharacterModel(
  loader: FBXLoader,
  textureLoader: THREE.TextureLoader,
  url: string,
  textureUrl: string,
  textureStyle?: 'vdv',
): Promise<THREE.Group> {
  const [model, texture] = await Promise.all([loader.loadAsync(url), textureLoader.loadAsync(textureUrl)]);
  let characterTexture: THREE.Texture<any> = texture;
  if (textureStyle === 'vdv') {
    const image = texture.image as CanvasImageSource & { width: number; height: number };
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (context) {
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      const { data, width, height } = pixels;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const offset = (y * width + x) * 4;
          const alpha = data[offset + 3];
          if (alpha < 48) continue;
          const red = data[offset];
          const green = data[offset + 1];
          const blue = data[offset + 2];
          const luminance = red * 0.3 + green * 0.59 + blue * 0.11;
          if (y < height * 0.63 && red > 205 && green > 205 && blue > 205 && Math.max(red, green, blue) - Math.min(red, green, blue) < 28) {
            const stripe = Math.floor(y / Math.max(6, height / 24)) % 2 === 0;
            const factor = 0.72 + (luminance / 255) * 0.28;
            data[offset] = stripe ? Math.round(34 * factor) : Math.round(242 * factor);
            data[offset + 1] = stripe ? Math.round(83 * factor) : Math.round(242 * factor);
            data[offset + 2] = stripe ? Math.round(166 * factor) : Math.round(242 * factor);
          } else if (blue > red * 1.16 && blue > green * 1.08 && luminance < 175) {
            const shade = THREE.MathUtils.clamp(luminance / 116, 0.42, 1.35);
            data[offset] = Math.round(73 * shade);
            data[offset + 1] = Math.round(83 * shade);
            data[offset + 2] = Math.round(48 * shade);
          }
        }
      }
      context.putImageData(pixels, 0, 0);
      characterTexture = new THREE.CanvasTexture(canvas);
      characterTexture.colorSpace = THREE.SRGBColorSpace;
      characterTexture.flipY = texture.flipY;
      characterTexture.wrapS = texture.wrapS;
      characterTexture.wrapT = texture.wrapT;
      characterTexture.anisotropy = texture.anisotropy;
      texture.dispose();
    }
  }
  characterTexture.colorSpace = THREE.SRGBColorSpace;
  characterTexture.anisotropy = 4;
  const material = new THREE.MeshStandardMaterial({
    map: characterTexture,
    side: THREE.DoubleSide,
    alphaTest: 0.06,
    roughness: 0.84,
    metalness: 0.01,
  });
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const original = Array.isArray(object.material) ? object.material : [object.material];
    original.forEach((source) => source.dispose());
    object.material = material;
  });
  return prepareModel(model);
}

function cleanBoneName(name: string): string {
  return name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '');
}

function removeHeadTriangles(mesh: THREE.SkinnedMesh): THREE.BufferGeometry | null {
  const geometry = mesh.geometry;
  const skinIndices = geometry.getAttribute('skinIndex');
  const skinWeights = geometry.getAttribute('skinWeight');
  if (!skinIndices || !skinWeights || !geometry.getAttribute('position')) return null;

  const headBones = new Set<number>();
  mesh.skeleton.bones.forEach((bone, index) => {
    const name = cleanBoneName(bone.name);
    if (name === 'head' || name === 'headtopend' || name.startsWith('hair')) headBones.add(index);
  });
  if (headBones.size === 0) return null;

  const sourceIndex = geometry.index;
  const indexCount = sourceIndex?.count ?? geometry.getAttribute('position').count;
  const sourceGroups = geometry.groups.length
    ? geometry.groups
    : [{ start: 0, count: indexCount, materialIndex: 0 }];
  const filtered: number[] = [];
  const filteredGroups: { start: number; count: number; materialIndex: number }[] = [];

  for (const group of sourceGroups) {
    const groupStart = filtered.length;
    const groupEnd = Math.min(group.start + group.count, indexCount);
    for (let offset = group.start; offset + 2 < groupEnd; offset += 3) {
      const vertices = [0, 1, 2].map((corner) => sourceIndex?.getX(offset + corner) ?? offset + corner);
      const headVertexCount = vertices.reduce((count, vertex) => {
        let headWeight = 0;
        for (let influence = 0; influence < 4; influence++) {
          if (headBones.has(skinIndices.getComponent(vertex, influence))) {
            headWeight += skinWeights.getComponent(vertex, influence);
          }
        }
        return count + (headWeight > 0.22 ? 1 : 0);
      }, 0);
      if (headVertexCount >= 2) continue;
      filtered.push(...vertices);
    }
    if (filtered.length > groupStart) {
      filteredGroups.push({
        start: groupStart,
        count: filtered.length - groupStart,
        materialIndex: group.materialIndex ?? 0,
      });
    }
  }
  if (filtered.length < 3) return null;

  const bodyGeometry = geometry.clone();
  bodyGeometry.setIndex(filtered);
  bodyGeometry.clearGroups();
  filteredGroups.forEach((group) => bodyGeometry.addGroup(group.start, group.count, group.materialIndex));
  bodyGeometry.computeBoundingSphere();
  return bodyGeometry;
}

function prepareModel(model: THREE.Group): THREE.Group {
  model.traverse((object) => {
    if (object instanceof THREE.SkinnedMesh) {
      const headlessGeometry = removeHeadTriangles(object);
      if (headlessGeometry) headlessGeometryCache.set(object.geometry, headlessGeometry);
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;
    }
  });

  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const height = Math.max(size.y, 0.01);
  const scale = 1.75 / height;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  model.updateMatrixWorld(true);
  return model;
}

export function getHeadlessCharacterGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry | undefined {
  return headlessGeometryCache.get(source);
}

export function cloneImportedHumanoid(model: THREE.Group): THREE.Group {
  return cloneSkinnedModel(model) as THREE.Group;
}

export function loadGameModelCatalog(): Promise<GameModelCatalog> {
  if (!gameCatalogPromise) {
    gameCatalogPromise = (async () => {
      const textureByBasename = new Map(
        [
          ...modelSources.map(({ texture }) => [basename(texture), texture] as const),
          ...zombieSources.map(({ texture }) => [basename(texture), texture] as const),
          ...Object.entries(treeTextureUrls).map(([path, url]) => [basename(path), url] as const),
        ],
      );
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((url) => {
        return textureByBasename.get(basename(url)) ?? url;
      });
      const loader = new FBXLoader(manager);
      const textureLoader = new THREE.TextureLoader();
      const objLoader = new OBJLoader();
      const [loadedCharacters, loadedZombies, loadedTrees, loadedCars] = await Promise.all([
        Promise.allSettled(
          modelSources.map(async ({ key, url, texture, textureStyle }) => [
            key,
            await loadCharacterModel(loader, textureLoader, url, texture, textureStyle),
          ] as const),
        ),
        Promise.allSettled(zombieSources.map(({ url, texture }) => loadCharacterModel(loader, textureLoader, url, texture))),
        Promise.allSettled(treeSourceNames.map((name) => loadTree(loader, textureLoader, name))),
        Promise.allSettled(
          carSources.flatMap((source) => source.textures.map(async (textureName) => ({
            key: source.key,
            model: await loadTrafficCar(objLoader, textureLoader, source, textureName),
          }))),
        ),
      ]);
      const catalog: GameModelCatalog = { trafficCars: {}, trees: [], zombieVariants: [] };
      loadedCharacters.forEach((result) => {
        if (result.status === 'fulfilled') catalog[result.value[0]] = result.value[1];
        else console.warn('A character model could not be loaded; the procedural fallback will be used.', result.reason);
      });
      loadedZombies.forEach((result) => {
        if (result.status === 'fulfilled') catalog.zombieVariants?.push(result.value);
        else console.warn('A zombie model could not be loaded; the built-in character fallback will be used.', result.reason);
      });
      loadedTrees.forEach((result) => {
        if (result.status === 'fulfilled') catalog.trees?.push(result.value);
        else console.warn('A tree model could not be loaded; the built-in tree will be used.', result.reason);
      });
      loadedCars.forEach((result) => {
        if (result.status === 'fulfilled') catalog.trafficCars?.[result.value.key]?.push(result.value.model)
          ?? (catalog.trafficCars![result.value.key] = [result.value.model]);
        else console.warn('A traffic car model could not be loaded; the built-in car will be used.', result.reason);
      });
      return catalog;
    })();
  }
  return gameCatalogPromise;
}
