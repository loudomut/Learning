import * as THREE from 'three';

export interface SharedStylizedUniforms {
  uSunDirView: { value: THREE.Vector3 };
  uRimColor: { value: THREE.Color };
  uShadowTint: { value: THREE.Color };
  uWarmBounce: { value: THREE.Color };
  uRimStrength: { value: number };
  uBounceStrength: { value: number };
  uWaterTime: { value: number };
  uWaterSunIntensity: { value: number };
}

export function createSharedStylizedUniforms(): SharedStylizedUniforms {
  return {
    uSunDirView: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
    uRimColor: { value: new THREE.Color(0xdbeafe) },
    uShadowTint: { value: new THREE.Color(0x4b6a96) },
    uWarmBounce: { value: new THREE.Color(0xffe5b8) },
    uRimStrength: { value: 0.34 },
    uBounceStrength: { value: 0.16 },
    uWaterTime: { value: 0 },
    uWaterSunIntensity: { value: 1.0 },
  };
}

export interface SkyDomeRig {
  mesh: THREE.Mesh;
  uniforms: {
    uTopColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uSunGlow: { value: number };
    uCloudLitColor: { value: THREE.Color };
    uCloudShadowColor: { value: THREE.Color };
    uCloudCoverage: { value: number };
    uNightFactor: { value: number };
    uLightning: { value: number };
    uTime: { value: number };
  };
  updatePosition: (camX: number, camZ: number) => void;
  dispose: () => void;
}

export function createSkyDome(scene: THREE.Scene): SkyDomeRig {
  const uniforms = {
    uTopColor: { value: new THREE.Color(0x2768cf) },
    uMidColor: { value: new THREE.Color(0x5fa9f2) },
    uHorizonColor: { value: new THREE.Color(0xb2d8f8) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.55, -0.7).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9b8) },
    uSunGlow: { value: 1.0 },
    uCloudLitColor: { value: new THREE.Color(0xfffdf8) },
    uCloudShadowColor: { value: new THREE.Color(0x88a7d0) },
    uCloudCoverage: { value: 0.44 },
    uNightFactor: { value: 0.0 },
    uLightning: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const geo = new THREE.SphereGeometry(188, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    vertexShader: /* glsl */ `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunGlow;
      uniform vec3 uCloudLitColor;
      uniform vec3 uCloudShadowColor;
      uniform float uCloudCoverage;
      uniform float uNightFactor;
      uniform float uLightning;
      uniform float uTime;

      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float amp = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += amp * noise2D(p);
          p = rot * p * 2.05 + vec2(13.7, 7.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Smooth 3-stop atmospheric sky curve matched seamlessly to fog horizon
        vec3 skyCol = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, pow(h, 0.68)));
        skyCol = mix(skyCol, uTopColor, smoothstep(0.18, 0.92, h));
        if (dir.y < 0.0) {
          skyCol = uHorizonColor;
        }

        // Warm atmospheric scattering around the sun + soft horizon glow
        vec3 sunD = normalize(uSunDir);
        float sunDot = max(0.0, dot(dir, sunD));
        float mieWide = pow(sunDot, 4.0) * 0.24;
        float mieCore = pow(sunDot, 28.0) * 0.42;
        skyCol += uSunColor * (mieWide + mieCore) * uSunGlow * smoothstep(-0.08, 0.22, dir.y);

        // Drifting stylized anime cumulus clouds above the horizon haze
        float cloudHorizonFade = smoothstep(0.025, 0.26, dir.y);
        if (cloudHorizonFade > 0.005) {
          vec2 domeUv = dir.xz / (max(dir.y, 0.0) + 0.16);
          vec2 drift = vec2(uTime * 0.011, uTime * 0.004);
          float baseN = fbmClouds(domeUv * 0.85 + drift);
          float detailN = fbmClouds(domeUv * 2.1 - drift * 0.6 + vec2(4.2, 9.1));
          float density = baseN * 0.72 + detailN * 0.28;

          float thresh = mix(0.68, 0.34, clamp(uCloudCoverage, 0.0, 1.0));
          float cloudAlpha = smoothstep(thresh, thresh + 0.18, density) * cloudHorizonFade;

          // Subtle directional shading inside cloud puffs
          float litN = fbmClouds((domeUv + sunD.xz * 0.055) * 0.85 + drift);
          float puffShade = clamp((density - litN) * 4.2 + 0.58 + sunDot * 0.25, 0.0, 1.0);
          vec3 cloudCol = mix(uCloudShadowColor, uCloudLitColor, puffShade);
          // Warm sun-kissed rim on clouds near sun direction
          cloudCol += uSunColor * pow(sunDot, 6.0) * 0.24 * uSunGlow;
          float cloudMix = cloudAlpha * mix(0.86, 0.42, uNightFactor);
          skyCol = mix(skyCol, cloudCol, clamp(cloudMix, 0.0, 0.92));
        }

        // Storm lightning sky flash
        if (uLightning > 0.005) {
          skyCol = mix(skyCol, vec3(0.86, 0.92, 1.0), clamp(uLightning * 0.55, 0.0, 0.7));
        }

        // Micro dither to eliminate 8-bit sky gradient banding
        float dither = (hash21(gl_FragCoord.xy + fract(uTime) * 31.0) - 0.5) / 255.0;
        gl_FragColor = vec4(max(vec3(0.0), skyCol + dither), 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  scene.add(mesh);

  return {
    mesh,
    uniforms,
    updatePosition: (camX: number, camZ: number) => {
      mesh.position.set(camX, 0, camZ);
    },
    dispose: () => {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}

const DEFAULT_ON_BEFORE_COMPILE = THREE.Material.prototype.onBeforeCompile;
const DEFAULT_CACHE_KEY = THREE.Material.prototype.customProgramCacheKey;

export function stylizeMaterial(
  mat: THREE.Material,
  uniforms: SharedStylizedUniforms,
  mode: 'rim' | 'surface',
): void {
  if (mat.userData.__stylizedApplied || mat.userData.__skipStylized) return;
  if (
    !(mat instanceof THREE.MeshStandardMaterial) &&
    !(mat instanceof THREE.MeshLambertMaterial)
  ) {
    return;
  }
  // Never overwrite custom shaders such as TrainManager's horizon evaporation
  if (
    mat.onBeforeCompile !== DEFAULT_ON_BEFORE_COMPILE ||
    mat.customProgramCacheKey !== DEFAULT_CACHE_KEY
  ) {
    return;
  }

  mat.userData.__stylizedApplied = true;
  mat.customProgramCacheKey = () => (mode === 'rim' ? 'stylized-rim-v1' : 'stylized-surface-v1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirView = uniforms.uSunDirView;
    shader.uniforms.uRimColor = uniforms.uRimColor;
    shader.uniforms.uShadowTint = uniforms.uShadowTint;
    shader.uniforms.uWarmBounce = uniforms.uWarmBounce;
    shader.uniforms.uRimStrength = uniforms.uRimStrength;
    shader.uniforms.uBounceStrength = uniforms.uBounceStrength;

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uSunDirView;
         uniform vec3 uRimColor;
         uniform vec3 uShadowTint;
         uniform vec3 uWarmBounce;
         uniform float uRimStrength;
         uniform float uBounceStrength;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        mode === 'rim'
          ? `#include <lights_fragment_end>
             {
               float sNdl = dot(geometryNormal, normalize(uSunDirView));
               float sWrap = smoothstep(-0.45, 0.85, sNdl);
               float sNdv = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
               float sRim = pow(1.0 - sNdv, 3.15);
               float sRimMask = smoothstep(-0.28, 0.58, sNdl);
               vec3 sBounceCol = mix(uShadowTint, uWarmBounce, sWrap);
               reflectedLight.indirectDiffuse += diffuseColor.rgb * sBounceCol * (uBounceStrength * (0.42 + 0.58 * sWrap));
               float sRimAmt = min(sRim * (0.24 + 0.76 * sRimMask) * uRimStrength, 0.28);
               reflectedLight.indirectDiffuse += mix(vec3(1.0), diffuseColor.rgb, 0.36) * uRimColor * sRimAmt;
             }`
          : `#include <lights_fragment_end>
             {
               float sNdl = dot(geometryNormal, normalize(uSunDirView));
               float sWrap = smoothstep(-0.45, 0.85, sNdl);
               vec3 sBounceCol = mix(uShadowTint, uWarmBounce, sWrap);
               reflectedLight.indirectDiffuse += diffuseColor.rgb * sBounceCol * (uBounceStrength * 0.82 * (0.38 + 0.62 * sWrap));
             }`,
      );
  };
  mat.needsUpdate = true;
}

export function stylizeWaterMaterial(
  mat: THREE.MeshStandardMaterial,
  uniforms: SharedStylizedUniforms,
  variant: 'sea' | 'pool' = 'sea',
): void {
  if (mat.userData.__stylizedApplied) return;
  if (
    mat.onBeforeCompile !== DEFAULT_ON_BEFORE_COMPILE ||
    mat.customProgramCacheKey !== DEFAULT_CACHE_KEY
  ) {
    return;
  }

  mat.userData.__stylizedApplied = true;
  mat.userData.__skipStylized = true;
  mat.customProgramCacheKey = () => (variant === 'sea' ? 'stylized-sea-v2' : 'stylized-pool-v2');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirView = uniforms.uSunDirView;
    shader.uniforms.uWaterTime = uniforms.uWaterTime;
    shader.uniforms.uWaterSunIntensity = uniforms.uWaterSunIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWaterTime;
         varying vec3 vWaterWorldPos;
         varying float vWaveCrest;`,
      )
      .replace(
        '#include <begin_vertex>',
        variant === 'sea'
          ? `#include <begin_vertex>
             {
               vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
               float shoreAtten = smoothstep(0.55, -7.5, wp0.z);
               float sw1 = sin(wp0.z * 0.42 + uWaterTime * 1.65 + sin(wp0.x * 0.14) * 1.1);
               float sw2 = sin(wp0.x * 0.34 - wp0.z * 0.56 + uWaterTime * 2.05);
               float sw3 = cos(wp0.x * 0.72 + wp0.z * 0.88 - uWaterTime * 2.6);
               float h = (sw1 * 0.095 + sw2 * 0.052 + sw3 * 0.025) * (0.28 + 0.72 * shoreAtten);
               transformed.z += h;
               vWaveCrest = clamp((sw1 * 0.5 + sw2 * 0.35 + sw3 * 0.22 + 0.35) * 0.6, 0.0, 1.0);
             }`
          : `#include <begin_vertex>
             {
               vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
               float pw = sin(wp0.x * 3.8 + uWaterTime * 2.6) * cos(wp0.z * 4.2 - uWaterTime * 2.1);
               transformed.z += pw * 0.014;
               vWaveCrest = clamp(pw * 0.5 + 0.5, 0.0, 1.0);
             }`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWaterWorldPos;
         varying float vWaveCrest;
         uniform vec3 uSunDirView;
         uniform float uWaterTime;
         uniform float uWaterSunIntensity;`,
      )
      .replace(
        '#include <color_fragment>',
        variant === 'sea'
          ? `#include <color_fragment>
             {
               // Depth & shoreline clarity transition from crystal turquoise shallows to deep Black Sea azure
               float depthMix = smoothstep(-0.2, -24.0, vWaterWorldPos.z);
               vec3 shallowCol = vec3(0.18, 0.84, 0.86);
               vec3 midCol = vec3(0.05, 0.58, 0.84);
               vec3 deepCol = vec3(0.02, 0.30, 0.56);
               vec3 seaCol = mix(shallowCol, midCol, smoothstep(0.0, 0.45, depthMix));
               seaCol = mix(seaCol, deepCol, smoothstep(0.35, 1.0, depthMix));

               // Gentle translucent edge over sandy shore & submerged swimmers
               float edgeAlpha = smoothstep(0.85, -5.5, vWaterWorldPos.z);
               diffuseColor.a *= mix(0.28, 0.88, edgeAlpha);

               // Animated surf swash + multi-band white foam hugging the beach shoreline
               float shoreSwash = sin(uWaterTime * 1.45 + vWaterWorldPos.x * 0.22) * 0.38
                                + sin(uWaterTime * 2.1 - vWaterWorldPos.x * 0.41) * 0.14;
               float shoreLineZ = vWaterWorldPos.z - shoreSwash;
               float foamNoise = sin(vWaterWorldPos.x * 1.9 + shoreLineZ * 3.1 - uWaterTime * 2.3) * 0.5
                               + cos(vWaterWorldPos.x * 4.3 - shoreLineZ * 5.2 + uWaterTime * 1.7) * 0.35;
               float band1 = 1.0 - smoothstep(0.0, 0.58, abs(shoreLineZ + 0.15 + foamNoise * 0.16));
               float band2 = 1.0 - smoothstep(0.0, 0.42, abs(shoreLineZ + 1.45 - foamNoise * 0.18));
               float offshoreCrest = smoothstep(0.76, 0.96, vWaveCrest + foamNoise * 0.14) * smoothstep(-3.0, -14.0, vWaterWorldPos.z) * 0.45;
               float foamMask = clamp(band1 * 0.95 + band2 * 0.55 + offshoreCrest, 0.0, 1.0);

               diffuseColor.rgb = mix(seaCol, vec3(0.95, 0.99, 1.0), foamMask);
               diffuseColor.a = max(diffuseColor.a, foamMask * 0.92);
             }`
          : `#include <color_fragment>
             {
               vec2 p = vWaterWorldPos.xz;
               float c1 = sin(p.x * 5.2 + uWaterTime * 2.3) * cos(p.y * 5.8 - uWaterTime * 1.9);
               float c2 = cos(p.x * 8.4 - p.y * 7.6 + uWaterTime * 2.9);
               float gleam = smoothstep(0.45, 0.98, (c1 + c2) * 0.5 + 0.25);
               diffuseColor.rgb = mix(vec3(0.08, 0.78, 0.88), vec3(0.48, 0.94, 0.98), gleam * 0.45);
             }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        variant === 'sea'
          ? `#include <normal_fragment_maps>
             {
               vec2 wp = vWaterWorldPos.xz;
               float w1 = sin(wp.x * 1.35 + uWaterTime * 1.85) * cos(wp.y * 1.8 - uWaterTime * 1.35);
               float w2 = sin(wp.x * 3.1 - wp.y * 2.5 + uWaterTime * 2.4);
               float w3 = cos(wp.x * 5.4 + wp.y * 4.7 - uWaterTime * 3.1);
               vec3 rippleOffset = vec3((w1 * 0.055 + w2 * 0.03 + w3 * 0.016), 0.0, (w2 * 0.044 - w1 * 0.025 + w3 * 0.015));
               normal = normalize(normal + rippleOffset);
             }`
          : `#include <normal_fragment_maps>
             {
               vec2 wp = vWaterWorldPos.xz;
               float w1 = sin(wp.x * 6.2 + uWaterTime * 2.4) * cos(wp.y * 6.8 - uWaterTime * 2.0);
               float w2 = sin(wp.x * 11.4 - wp.y * 9.8 + uWaterTime * 3.1);
               vec3 rippleOffset = vec3((w1 * 0.05 + w2 * 0.028), 0.0, (w2 * 0.045 - w1 * 0.025));
               normal = normalize(normal + rippleOffset);
             }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           float wNdv = clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
           float wFresnel = pow(1.0 - wNdv, 3.2);
           vec3 skySheen = vec3(0.42, 0.84, 1.0) * wFresnel * (0.28 + 0.36 * uWaterSunIntensity);
           vec3 halfVec = normalize(normalize(uSunDirView) + geometryViewDir);
           float specAngle = max(0.0, dot(geometryNormal, halfVec));
           float sparkle = pow(specAngle, 130.0) * 1.65 * uWaterSunIntensity;
           float broadSheen = pow(specAngle, 22.0) * 0.26 * uWaterSunIntensity;
           reflectedLight.directSpecular += vec3(1.0, 0.96, 0.86) * (sparkle + broadSheen) + skySheen;
         }`,
      );
  };
  mat.needsUpdate = true;
}

export function stylizePoolFloorMaterial(
  mat: THREE.MeshStandardMaterial,
  uniforms: SharedStylizedUniforms,
): void {
  if (mat.userData.__stylizedApplied) return;
  if (
    mat.onBeforeCompile !== DEFAULT_ON_BEFORE_COMPILE ||
    mat.customProgramCacheKey !== DEFAULT_CACHE_KEY
  ) {
    return;
  }

  mat.userData.__stylizedApplied = true;
  mat.userData.__skipStylized = true;
  mat.customProgramCacheKey = () => 'stylized-pool-floor-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirView = uniforms.uSunDirView;
    shader.uniforms.uShadowTint = uniforms.uShadowTint;
    shader.uniforms.uWarmBounce = uniforms.uWarmBounce;
    shader.uniforms.uBounceStrength = uniforms.uBounceStrength;
    shader.uniforms.uWaterTime = uniforms.uWaterTime;
    shader.uniforms.uWaterSunIntensity = uniforms.uWaterSunIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCausticWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vCausticWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vCausticWorldPos;
         uniform vec3 uSunDirView;
         uniform vec3 uShadowTint;
         uniform vec3 uWarmBounce;
         uniform float uBounceStrength;
         uniform float uWaterTime;
         uniform float uWaterSunIntensity;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         {
           float sNdl = dot(geometryNormal, normalize(uSunDirView));
           float sWrap = smoothstep(-0.45, 0.85, sNdl);
           vec3 sBounceCol = mix(uShadowTint, uWarmBounce, sWrap);
           reflectedLight.indirectDiffuse += diffuseColor.rgb * sBounceCol * (uBounceStrength * 0.72);

           vec2 cp = vCausticWorldPos.xz * 4.4;
           float t = uWaterTime * 1.45;
           float v1 = abs(sin(cp.x + sin(cp.y * 1.3 + t)) + cos(cp.y + cos(cp.x * 1.2 - t * 0.9)));
           float v2 = abs(sin(cp.x * 1.6 - cp.y * 1.1 - t * 1.2) + cos(cp.y * 1.7 + cp.x * 0.8 + t));
           float caustics = pow(1.0 - clamp(min(v1, v2) * 0.52, 0.0, 1.0), 4.0);
           reflectedLight.indirectDiffuse += vec3(0.45, 0.94, 1.0) * caustics * (0.48 + 0.65 * uWaterSunIntensity);
         }`,
      );
  };
  mat.needsUpdate = true;
}

const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();

function isGroundLikeMesh(mesh: THREE.Mesh): boolean {
  if (mesh.userData.isGroundSurface) return true;
  if (mesh.userData.isTerrainMesh) return true;

  const geo = mesh.geometry;
  if (!geo) return false;
  if (!geo.boundingBox) {
    geo.computeBoundingBox();
  }
  const bb = geo.boundingBox;
  if (!bb) return false;
  bb.getSize(_tmpSize);

  // Detect flat horizontal planes/circles (e.g. PlaneGeometry/CircleGeometry rotated -PI/2)
  const localAreaXZ = Math.max(_tmpSize.x * _tmpSize.y, _tmpSize.x * _tmpSize.z);
  const minLocalDim = Math.min(_tmpSize.x, _tmpSize.y, _tmpSize.z);

  // Measure approximate world AABB size if static
  if (minLocalDim < 0.14 && localAreaXZ > 18) {
    // Exclude vertical walls & curtains: check world up alignment
    mesh.updateWorldMatrix(true, false);
    _tmpBox.setFromObject(mesh);
    _tmpBox.getSize(_tmpSize);
    if (_tmpSize.y < 0.45 && Math.max(_tmpSize.x, _tmpSize.z) > 6.5) {
      return true;
    }
  }
  return false;
}

function isTinyPropMesh(mesh: THREE.Mesh): boolean {
  const geo = mesh.geometry;
  if (!geo) return false;
  if (!geo.boundingBox) {
    geo.computeBoundingBox();
  }
  const bb = geo.boundingBox;
  if (!bb) return false;
  bb.getSize(_tmpSize);
  const maxDim = Math.max(_tmpSize.x, _tmpSize.y, _tmpSize.z);
  return maxDim < 0.18;
}

export function applySceneShadowsAndStylized(
  root: THREE.Object3D,
  uniforms: SharedStylizedUniforms,
  enableShadows: boolean,
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData.__skipStylizedTree) return;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const primaryMat = mats[0];
    if (!primaryMat || primaryMat.visible === false) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }

    if (primaryMat instanceof THREE.MeshBasicMaterial || primaryMat instanceof THREE.ShaderMaterial) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      return;
    }

    if (obj.userData.__poolWater && primaryMat instanceof THREE.MeshStandardMaterial) {
      obj.castShadow = false;
      obj.receiveShadow = enableShadows;
      stylizeWaterMaterial(primaryMat, uniforms, 'pool');
      return;
    }
    if (obj.userData.__poolFloor && primaryMat instanceof THREE.MeshStandardMaterial) {
      obj.castShadow = false;
      obj.receiveShadow = enableShadows;
      stylizePoolFloorMaterial(primaryMat, uniforms);
      return;
    }

    const isTranslucent = primaryMat.transparent && primaryMat.opacity < 0.88;
    const isGround = isGroundLikeMesh(obj);
    const isCutoutOrDouble = primaryMat.alphaTest > 0 || primaryMat.side === THREE.DoubleSide;

    if (isGround) {
      obj.castShadow = false;
      obj.receiveShadow = enableShadows;
    } else if (isTranslucent) {
      obj.castShadow = false;
      obj.receiveShadow = enableShadows;
    } else {
      obj.castShadow = enableShadows && !isTinyPropMesh(obj);
      obj.receiveShadow = enableShadows;
    }

    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m || m.visible === false) continue;
      if (m.transparent && m.opacity < 0.88) continue;
      stylizeMaterial(m, uniforms, isGround || isCutoutOrDouble ? 'surface' : 'rim');
    }
  });
}

function createBalloonEnvelopeTexture(colors: [string, string, string]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const stripes = 12;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }
  // Equatorial decorative accent band + seam shading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, 56, canvas.width, 14);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * stripeW, 0, 2, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createHotAirBalloonMesh(
  colors: [string, string, string],
  track: <T extends { dispose: () => void }>(obj: T) => T,
): THREE.Group {
  const grp = new THREE.Group();

  // Teardrop envelope lathe profile (neck at y=0, dome crown at y=5.2)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.68, 0.45),
    new THREE.Vector2(1.22, 1.15),
    new THREE.Vector2(1.85, 2.05),
    new THREE.Vector2(2.22, 3.05),
    new THREE.Vector2(2.14, 3.85),
    new THREE.Vector2(1.68, 4.55),
    new THREE.Vector2(0.95, 5.02),
    new THREE.Vector2(0.0, 5.22),
  ];
  const envGeo = track(new THREE.LatheGeometry(pts, 20));
  const envTex = track(createBalloonEnvelopeTexture(colors));
  const envMat = track(
    new THREE.MeshStandardMaterial({
      map: envTex,
      roughness: 0.62,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const envelope = new THREE.Mesh(envGeo, envMat);
  grp.add(envelope);

  const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.5 }));
  const throatRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.46, 0.045, 8, 16)), rimMat);
  throatRing.rotation.x = Math.PI / 2;
  grp.add(throatRing);

  const basketMat = track(new THREE.MeshStandardMaterial({ color: 0x9a6534, roughness: 0.88 }));
  const basketRimMat = track(new THREE.MeshStandardMaterial({ color: 0x5c3718, roughness: 0.82 }));
  const basket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.36, 0.68, 10)), basketMat);
  basket.position.y = -1.65;
  const basketRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.47, 0.045, 7, 14)), basketRimMat);
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = -1.31;
  grp.add(basket, basketRim);

  // 4 suspension ropes connecting basket corners to envelope throat
  const ropeMat = track(new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.78 }));
  const ropeGeo = track(new THREE.CylinderGeometry(0.018, 0.018, 1.36, 5));
  [
    [-0.36, -0.36],
    [0.36, -0.36],
    [-0.36, 0.36],
    [0.36, 0.36],
  ].forEach(([rx, rz]) => {
    const rope = new THREE.Mesh(ropeGeo, ropeMat);
    rope.position.set(rx * 0.95, -0.66, rz * 0.95);
    rope.rotation.z = rx * 0.14;
    rope.rotation.x = -rz * 0.14;
    grp.add(rope);
  });

  // Warm burner flame glow inside throat
  const flameMat = track(new THREE.MeshBasicMaterial({ color: 0xff9f1c }));
  const flame = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 8, 6)), flameMat);
  flame.scale.set(0.9, 1.5, 0.9);
  flame.position.y = -0.35;
  grp.add(flame);

  return grp;
}
