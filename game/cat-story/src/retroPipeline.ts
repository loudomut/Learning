import * as THREE from 'three';
import type { RetroResolution, RetroSettings } from './types';

export const DEFAULT_RETRO_SETTINGS: RetroSettings = {
  resolution: '640x480',
  vertexJitter: true,
  affineTextures: false,
  ditherIntensity: 1.0,
  crtNoise: 0.3,
  brightness: 1.0,
};

const RESOLUTION_HEIGHT: Record<RetroResolution, number> = {
  '320x240': 240,
  '480x360': 360,
  '640x480': 480,
};

export interface RetroSharedUniforms {
  uSnapRes: { value: THREE.Vector2 };
  uJitterStrength: { value: number };
  uAffineStrength: { value: number };
}

function patchRetroShader(material: THREE.Material, uniforms: RetroSharedUniforms, key: string): void {
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSnapRes = uniforms.uSnapRes;
    shader.uniforms.uJitterStrength = uniforms.uJitterStrength;
    shader.uniforms.uAffineStrength = uniforms.uAffineStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `uniform vec2 uSnapRes;
uniform float uJitterStrength;
uniform float uAffineStrength;
varying float vRetroW;
varying vec2 vAffineUv;
void main() {`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 retroClip = gl_Position;
float retroW = max(retroClip.w, 0.001);
vRetroW = mix(1.0, retroW, uAffineStrength);
if (uJitterStrength > 0.0 && retroClip.w > 0.001) {
  vec2 grid = uSnapRes * 0.5;
  vec3 ndc = retroClip.xyz / retroClip.w;
  ndc.xy = floor(ndc.xy * grid + 0.5) / grid;
  vec4 snapped = vec4(ndc * retroClip.w, retroClip.w);
  gl_Position = mix(retroClip, snapped, uJitterStrength);
}
#ifdef USE_MAP
  vAffineUv = vMapUv * vRetroW;
#else
  vAffineUv = vec2(0.0);
#endif`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform float uAffineStrength;
varying float vRetroW;
varying vec2 vAffineUv;
void main() {`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
  vec2 retroUv = vAffineUv / max(vRetroW, 0.001);
  vec4 sampledDiffuseColor = texture2D( map, retroUv );
  #ifdef DECODE_VIDEO_TEXTURE
    sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
  #endif
  diffuseColor *= sampledDiffuseColor;
#endif`,
      );
  };
}

export class RetroMaterialFactory {
  public readonly uniforms: RetroSharedUniforms = {
    uSnapRes: { value: new THREE.Vector2(640, 360) },
    uJitterStrength: { value: 1.0 },
    uAffineStrength: { value: 1.0 },
  };

  public lambert(params: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial {
    const mat = new THREE.MeshLambertMaterial({
      flatShading: true,
      dithering: false,
      ...params,
    });
    patchRetroShader(mat, this.uniforms, 'ps1-retro-lambert-v1');
    return mat;
  }

  public basic(params: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({
      ...params,
    });
    patchRetroShader(mat, this.uniforms, 'ps1-retro-basic-v1');
    return mat;
  }

  public applySettings(settings: RetroSettings, virtualW: number, virtualH: number): void {
    this.uniforms.uSnapRes.value.set(virtualW, virtualH);
    this.uniforms.uJitterStrength.value = settings.vertexJitter ? 1.0 : 0.0;
    this.uniforms.uAffineStrength.value = settings.affineTextures ? 1.0 : 0.0;
  }
}

export class RetroPostProcessor {
  private target: THREE.WebGLRenderTarget;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quadGeo = new THREE.PlaneGeometry(2, 2);
  private readonly postMat: THREE.ShaderMaterial;
  private readonly quadMesh: THREE.Mesh;

  public virtualWidth = 640;
  public virtualHeight = 360;

  private settings: RetroSettings = { ...DEFAULT_RETRO_SETTINGS };

  constructor(viewportW: number, viewportH: number) {
    this.computeVirtualSize(viewportW, viewportH);

    this.target = this.createTarget(this.virtualWidth, this.virtualHeight);

    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uVirtualRes: { value: new THREE.Vector2(this.virtualWidth, this.virtualHeight) },
        uDitherIntensity: { value: this.settings.ditherIntensity },
        uCrtNoise: { value: this.settings.crtNoise },
        uBrightness: { value: this.settings.brightness },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec2 uVirtualRes;
        uniform float uDitherIntensity;
        uniform float uCrtNoise;
        uniform float uBrightness;
        uniform float uTime;
        varying vec2 vUv;

        // 4x4 Bayer ordered dithering threshold in [-0.5, +0.5]
        float bayer4x4(vec2 p) {
          float x = mod(floor(p.x), 4.0);
          float y = mod(floor(p.y), 4.0);
          float idx = 0.0;
          if (y < 0.5) {
            idx = x < 0.5 ? 0.0 : x < 1.5 ? 8.0 : x < 2.5 ? 2.0 : 10.0;
          } else if (y < 1.5) {
            idx = x < 0.5 ? 12.0 : x < 1.5 ? 4.0 : x < 2.5 ? 14.0 : 6.0;
          } else if (y < 2.5) {
            idx = x < 0.5 ? 3.0 : x < 1.5 ? 11.0 : x < 2.5 ? 1.0 : 9.0;
          } else {
            idx = x < 0.5 ? 15.0 : x < 1.5 ? 7.0 : x < 2.5 ? 13.0 : 5.0;
          }
          return (idx / 16.0) - 0.5;
        }

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        vec3 linearToSrgb(vec3 c) {
          vec3 lo = c * 12.92;
          vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
          return mix(lo, hi, step(vec3(0.0031308), c));
        }

        void main() {
          // Sample at exact virtual texel center
          vec2 pixCoord = floor(vUv * uVirtualRes);
          vec2 snappedUv = (pixCoord + 0.5) / uVirtualRes;
          vec3 col = texture2D(tDiffuse, snappedUv).rgb;
          vec3 srgb = clamp(linearToSrgb(col) * uBrightness, 0.0, 1.0);

          // 15-bit PS1 RGB quantization (32 levels/channel) + 4x4 Bayer dithering
          if (uDitherIntensity > 0.01) {
            float d = bayer4x4(pixCoord) * uDitherIntensity;
            srgb = clamp(floor(srgb * 31.0 + d + 0.5) / 31.0, 0.0, 1.0);
          } else {
            srgb = clamp(floor(srgb * 31.0 + 0.5) / 31.0, 0.0, 1.0);
          }

          // Subtle CRT scanlines, VHS film grain, and oppressive dark vignette
          if (uCrtNoise > 0.001) {
            float scan = 1.0 - (mod(pixCoord.y, 2.0) * 0.08 * uCrtNoise);
            float grain = (hash12(pixCoord + floor(uTime * 18.0)) - 0.5) * 0.09 * uCrtNoise;
            vec2 centered = vUv * 2.0 - 1.0;
            float vig = 1.0 - dot(centered, centered) * (0.24 * uCrtNoise);
            srgb = clamp((srgb * scan + grain) * vig, 0.0, 1.0);
          }

          gl_FragColor = vec4(srgb, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });

    this.quadMesh = new THREE.Mesh(this.quadGeo, this.postMat);
    this.quadScene.add(this.quadMesh);
  }

  private createTarget(w: number, h: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      stencilBuffer: false,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
    });
    return rt;
  }

  private computeVirtualSize(viewportW: number, viewportH: number): void {
    const aspect = Math.max(0.5, (viewportW || 1280) / (viewportH || 720));
    const vh = RESOLUTION_HEIGHT[this.settings.resolution];
    const vw = Math.max(160, Math.round(vh * aspect));
    this.virtualWidth = vw;
    this.virtualHeight = vh;
  }

  public updateSettings(
    next: RetroSettings,
    viewportW: number,
    viewportH: number,
    materials: RetroMaterialFactory,
  ): void {
    const prevW = this.virtualWidth;
    const prevH = this.virtualHeight;
    this.settings = { ...next };
    this.computeVirtualSize(viewportW, viewportH);

    if (this.virtualWidth !== prevW || this.virtualHeight !== prevH) {
      this.target.dispose();
      this.target = this.createTarget(this.virtualWidth, this.virtualHeight);
      this.postMat.uniforms.tDiffuse.value = this.target.texture;
      this.postMat.uniforms.uVirtualRes.value.set(this.virtualWidth, this.virtualHeight);
    }

    this.postMat.uniforms.uDitherIntensity.value = next.ditherIntensity;
    this.postMat.uniforms.uCrtNoise.value = next.crtNoise;
    this.postMat.uniforms.uBrightness.value = next.brightness;
    materials.applySettings(next, this.virtualWidth, this.virtualHeight);
  }

  public resize(viewportW: number, viewportH: number, materials: RetroMaterialFactory): void {
    const prevW = this.virtualWidth;
    const prevH = this.virtualHeight;
    this.computeVirtualSize(viewportW, viewportH);
    if (this.virtualWidth !== prevW || this.virtualHeight !== prevH) {
      this.target.dispose();
      this.target = this.createTarget(this.virtualWidth, this.virtualHeight);
      this.postMat.uniforms.tDiffuse.value = this.target.texture;
      this.postMat.uniforms.uVirtualRes.value.set(this.virtualWidth, this.virtualHeight);
      materials.applySettings(this.settings, this.virtualWidth, this.virtualHeight);
    }
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    timeSec: number,
  ): void {
    this.postMat.uniforms.uTime.value = timeSec;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }

  public dispose(): void {
    this.target.dispose();
    this.quadGeo.dispose();
    this.postMat.dispose();
  }
}
