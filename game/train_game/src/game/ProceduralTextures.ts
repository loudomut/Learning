import * as THREE from 'three';
import retroRoadUrl from '../assets/game-pack/retro-world/road.png?url';
import retroRockUrl from '../assets/game-pack/retro-world/rock.png?url';
import retroWallUrl from '../assets/game-pack/retro-world/wall.png?url';
import retroPavementUrl from '../assets/game-pack/retro-world/pavement.png?url';
import retroRoofUrl from '../assets/game-pack/retro-world/roof.png?url';
import retroTentUrl from '../assets/game-pack/retro-world/tent.png?url';
import retroGrassUrl from '../assets/game-pack/retro-world/grass.png?url';

function hash2d(i: number, salt = 0): number {
  const s = Math.sin((i + salt) * 12.9898) * 43758.5453;
  return s - Math.floor(s);
}

type RetroMap = 'road' | 'rock' | 'wall' | 'pavement' | 'roof' | 'tent' | 'grass';

const retroMapUrls: Record<RetroMap, string> = {
  road: retroRoadUrl,
  rock: retroRockUrl,
  wall: retroWallUrl,
  pavement: retroPavementUrl,
  roof: retroRoofUrl,
  tent: retroTentUrl,
  grass: retroGrassUrl,
};

const retroMapCache = new Map<RetroMap, { image: HTMLImageElement; listeners: (() => void)[] }>();

function whenRetroMapReady(key: RetroMap, draw: (image: HTMLImageElement) => void): void {
  let entry = retroMapCache.get(key);
  if (!entry) {
    const image = new Image();
    entry = { image, listeners: [] };
    retroMapCache.set(key, entry);
    image.onload = () => {
      for (const listener of entry!.listeners.splice(0)) listener();
    };
    image.src = retroMapUrls[key];
  }
  if (entry.image.complete && entry.image.naturalWidth > 0) {
    draw(entry.image);
  } else {
    entry.listeners.push(() => draw(entry!.image));
  }
}

function createRetroPackTexture(
  key: RetroMap,
  crop: [number, number, number, number],
  repeatX: number,
  repeatY: number,
  maxAnisotropy = 4,
  tint?: { color: string; opacity: number },
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d')!;
  context.fillStyle = key === 'rock' ? '#554a3f' : '#53565a';
  context.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = maxAnisotropy;

  whenRetroMapReady(key, (image) => {
    context.clearRect(0, 0, size, size);
    context.drawImage(image, crop[0], crop[1], crop[2], crop[3], 0, 0, size, size);
    if (tint) {
      context.globalCompositeOperation = 'source-atop';
      context.globalAlpha = tint.opacity;
      context.fillStyle = tint.color;
      context.fillRect(0, 0, size, size);
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
    }
    texture.needsUpdate = true;
  });
  return texture;
}

export function createHorizonCurtainTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, width, height);

  // Soft atmospheric haze gradient above terrain
  const mistGrad = ctx.createLinearGradient(0, height * 0.36, 0, height);
  mistGrad.addColorStop(0, 'rgba(186, 210, 232, 0)');
  mistGrad.addColorStop(0.35, 'rgba(164, 188, 208, 0.28)');
  mistGrad.addColorStop(0.7, 'rgba(104, 128, 122, 0.65)');
  mistGrad.addColorStop(1, 'rgba(54, 72, 48, 0.96)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, height * 0.36, width, height * 0.64);

  // Far atmospheric blue-slate mountain range with subtle sunlit upper rim
  const farGrad = ctx.createLinearGradient(0, height * 0.44, 0, height * 0.82);
  farGrad.addColorStop(0, '#7892a4');
  farGrad.addColorStop(0.45, '#5b7280');
  farGrad.addColorStop(1, '#475c5e');
  ctx.fillStyle = farGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 12) {
    const t = (x / width) * Math.PI * 2;
    const y =
      height * 0.56 +
      Math.sin(t * 2 + 0.4) * 28 +
      Math.cos(t * 5 + 0.8) * 14 +
      Math.sin(t * 11) * 5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Warm sunlit crest highlight along far range
  ctx.strokeStyle = 'rgba(226, 236, 245, 0.32)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 12) {
    const t = (x / width) * Math.PI * 2;
    const y =
      height * 0.56 +
      Math.sin(t * 2 + 0.4) * 28 +
      Math.cos(t * 5 + 0.8) * 14 +
      Math.sin(t * 11) * 5;
    if (x === 0) ctx.moveTo(x, y + 1);
    else ctx.lineTo(x, y + 1);
  }
  ctx.stroke();

  // Mid-distance forested hill ridge with sunlit conifer tops
  const midGrad = ctx.createLinearGradient(0, height * 0.58, 0, height * 0.86);
  midGrad.addColorStop(0, '#4c6d52');
  midGrad.addColorStop(0.5, '#39553e');
  midGrad.addColorStop(1, '#2a412e');
  ctx.fillStyle = midGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 6) {
    const t = (x / width) * Math.PI * 2;
    const base =
      height * 0.67 +
      Math.sin(t * 3 + 1.2) * 17 +
      Math.cos(t * 7) * 8;
    const treeSpire = Math.abs(Math.sin(x * 0.19)) * 16 + Math.abs(Math.cos(x * 0.41)) * 9;
    ctx.lineTo(x, base - treeSpire);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Valley mist band separating mid ridge and foreground treeline
  const valleyMist = ctx.createLinearGradient(0, height * 0.66, 0, height * 0.82);
  valleyMist.addColorStop(0, 'rgba(195, 214, 224, 0)');
  valleyMist.addColorStop(0.55, 'rgba(195, 214, 224, 0.22)');
  valleyMist.addColorStop(1, 'rgba(40, 56, 36, 0)');
  ctx.fillStyle = valleyMist;
  ctx.fillRect(0, height * 0.66, width, height * 0.16);

  // Power transmission pylons & wires along the horizon
  ctx.strokeStyle = 'rgba(42, 50, 56, 0.72)';
  ctx.lineWidth = 2;
  const pylonCount = 12;
  const pylonXs: number[] = [];
  for (let i = 0; i < pylonCount; i++) {
    const px = (i / pylonCount) * width + 60;
    pylonXs.push(px);
    const pyBottom = height * 0.78;
    const pyTop = height * 0.46;
    ctx.beginPath();
    ctx.moveTo(px - 10, pyBottom);
    ctx.lineTo(px - 3, pyTop);
    ctx.lineTo(px + 3, pyTop);
    ctx.lineTo(px + 10, pyBottom);
    ctx.moveTo(px - 14, pyTop + 14);
    ctx.lineTo(px + 14, pyTop + 14);
    ctx.moveTo(px - 11, pyTop + 28);
    ctx.lineTo(px + 11, pyTop + 28);
    ctx.stroke();
  }

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(38, 45, 52, 0.48)';
  for (let i = 0; i < pylonCount; i++) {
    const x1 = pylonXs[i];
    const x2 = i === pylonCount - 1 ? pylonXs[0] + width : pylonXs[i + 1];
    const yArm = height * 0.46 + 14;
    ctx.beginPath();
    ctx.moveTo(x1 + 12, yArm);
    ctx.quadraticCurveTo((x1 + x2) / 2, yArm + 18, x2 - 12, yArm);
    ctx.stroke();
  }

  // Closer layered treeline silhouette at bottom edge
  const nearGrad = ctx.createLinearGradient(0, height * 0.7, 0, height);
  nearGrad.addColorStop(0, '#364d32');
  nearGrad.addColorStop(0.55, '#2a3d27');
  nearGrad.addColorStop(1, '#233321');
  ctx.fillStyle = nearGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 5) {
    const h =
      height * 0.76 -
      (Math.abs(Math.sin(x * 0.23)) * 22 +
        Math.abs(Math.cos(x * 0.49)) * 12 +
        Math.sin((x / width) * Math.PI * 8) * 6);
    ctx.lineTo(x, h);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createRoadTexture(): THREE.CanvasTexture {
  const texture = createRetroPackTexture('road', [0, 0, 256, 256], 1, 20, 8);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  return texture;
}

export function createRoadBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 6500; i++) {
    const x = hash2d(i, 41) * 256;
    const y = hash2d(i, 42) * 512;
    const v = 90 + Math.floor(hash2d(i, 43) * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#282828';
  ctx.lineWidth = 2;
  for (let c = 0; c < 6; c++) {
    let cx = 28 + hash2d(c, 11) * 200;
    let cy = hash2d(c, 12) * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (hash2d(c * 10 + s, 13) - 0.5) * 22;
      cy += 14 + hash2d(c * 10 + s, 14) * 22;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  return tex;
}

export function createBallastTexture(): THREE.CanvasTexture {
  return createRetroPackTexture('rock', [500, 390, 170, 170], 24, 2.5, 6, { color: '#aaa9a2', opacity: 0.14 });
}

export function createBallastBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 3300; i++) {
    const x = hash2d(i, 51) * 512;
    const y = hash2d(i, 52) * 512;
    const rx = 1.4 + hash2d(i, 53) * 4.8;
    const ry = 1.2 + hash2d(i, 54) * 3.5;
    const v = 92 + Math.floor(hash2d(i, 55) * 112);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (hash2d(i, 56) - 0.5) * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 2.5);
  return tex;
}

export function createConcreteSlabTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return createRetroPackTexture('pavement', [0, 0, 128, 128], repeatX, repeatY, 6, { color: '#c4c1bb', opacity: 0.18 });
}

export function createConcreteSlabBumpTexture(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const x = hash2d(i, 64) * size;
    const y = hash2d(i, 65) * size;
    const v = 86 + Math.floor(hash2d(i, 66) * 98);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = '#323232';
  ctx.lineWidth = 4;
  ctx.strokeRect(1.5, 1.5, size - 3, size / 2 - 3);
  ctx.strokeRect(1.5, size / 2 + 1.5, size - 3, size / 2 - 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createGrassGroundTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#40583a';
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.MirroredRepeatWrapping;
  texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.repeat.set(24, 24);
  whenRetroMapReady('grass', (image) => {
    const patches: [number, number, number, number][] = [
      [260, 42, 500, 235], [45, 390, 430, 270], [588, 340, 410, 315],
      [45, 760, 420, 260], [580, 770, 425, 250],
    ];
    for (let i = 0; i < 28; i++) {
      const [sx, sy, sw, sh] = patches[i % patches.length];
      const width = 82 + hash2d(i, 381) * 96;
      const height = width * (sh / sw) * (0.55 + hash2d(i, 382) * 0.35);
      const x = hash2d(i, 383) * size - width * 0.25;
      const y = hash2d(i, 384) * size - height * 0.4;
      ctx.save();
      ctx.globalAlpha = 0.7 + hash2d(i, 385) * 0.25;
      ctx.translate(x + width / 2, y + height / 2);
      ctx.rotate((hash2d(i, 386) - 0.5) * 0.22);
      ctx.drawImage(image, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
      ctx.restore();
    }
    texture.needsUpdate = true;
  });
  return texture;
}

export function createGrassBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#747474';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5500; i++) {
    const x = hash2d(i, 83) * 512;
    const y = hash2d(i, 84) * 512;
    const v = 58 + Math.floor(hash2d(i, 85) * 125);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  for (let i = 0; i < 11000; i++) {
    const x = hash2d(i, 76) * 512;
    const y = hash2d(i, 77) * 512;
    const lean = (hash2d(i, 78) - 0.5) * 3.6;
    const len = 3 + hash2d(i, 79) * 5.2;
    const v = i % 3 === 0 ? 48 : 196 + Math.floor(hash2d(i, 86) * 54);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean, y - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  return tex;
}

export function createBarrierStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 64);

  ctx.fillStyle = '#dc2626';
  for (let x = -64; x < 576; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 16, 64);
    ctx.lineTo(x - 16, 64);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle top highlight & bottom shading along cylindrical bar
  const cyl = ctx.createLinearGradient(0, 0, 0, 64);
  cyl.addColorStop(0, 'rgba(255,255,255,0.2)');
  cyl.addColorStop(0.65, 'rgba(0,0,0,0)');
  cyl.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = cyl;
  ctx.fillRect(0, 0, 512, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWallTexture(tier: number): THREE.CanvasTexture {
  const tint = [
    { color: '#a38d76', opacity: 0.2 },
    { color: '#c5c0b6', opacity: 0.38 },
    { color: '#9a8061', opacity: 0.25 },
    { color: '#c4a77f', opacity: 0.3 },
  ][THREE.MathUtils.clamp(Math.floor(tier), 0, 3)];
  return createRetroPackTexture('wall', [0, 0, 256, 126], 2, 2, 6, tint);
}

export function createWallBumpTexture(tier: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const gx = hash2d(i, 121) * 512;
    const gy = hash2d(i, 122) * 512;
    const v = 104 + Math.floor(hash2d(i, 123) * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(gx, gy, 2, 2);
  }

  if (tier === 0) {
    ctx.strokeStyle = '#74716b';
    ctx.lineWidth = 0.8;
    for (let c = 0; c < 2; c++) {
      let cx = hash2d(c, 105) * 512;
      let cy = hash2d(c, 106) * 512;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (hash2d(c * 9 + s, 107) - 0.5) * 24;
        cy += hash2d(c * 9 + s, 108) * 26;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  } else if (tier >= 3) {
    ctx.fillStyle = '#404040';
    for (let x = 0; x < 512; x += 32) {
      ctx.fillRect(x, 320, 3, 192);
    }
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 310, 512, 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createFloorTexture(clean: boolean): THREE.CanvasTexture {
  return createRetroPackTexture(
    'pavement', [0, 0, 128, 128], 1, 1, 6,
    clean ? { color: '#d8cbb8', opacity: 0.32 } : { color: '#4d4036', opacity: 0.38 },
  );
}

export function createFloorBumpTexture(clean: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#929292';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1100; i++) {
    const gx = hash2d(i, 142) * 512;
    const gy = hash2d(i, 143) * 512;
    const len = 16 + hash2d(i, 144) * 48;
    const v = i % 2 === 0 ? 116 : 165;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(gx, gy, len, 1.5);
  }

  const plankH = 36;
  ctx.fillStyle = '#303030';
  for (let y = 0; y < 512; y += plankH) {
    ctx.fillRect(0, y, 512, 2.5);
  }
  const rows = Math.ceil(512 / plankH);
  for (let r = 0; r < rows; r++) {
    const jointX = Math.floor(((r * 173 + 64) % 512));
    ctx.fillRect(jointX, r * plankH, 2.5, plankH);
  }

  if (!clean) {
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(85, 85, 85, 0.35)';
      ctx.beginPath();
      ctx.arc(hash2d(i, 146) * 512, hash2d(i, 147) * 512, 8 + hash2d(i, 148) * 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return new THREE.CanvasTexture(canvas);
}

export function createPixelLandscapeTexture(): THREE.CanvasTexture {
  const w = 48;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const px = (x: number, y: number, pw: number, ph: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, pw, ph);
  };

  px(0, 0, w, 5, '#3b82f6');
  px(0, 5, w, 5, '#60a5fa');
  px(0, 10, w, 5, '#93c5fd');
  px(0, 15, w, 4, '#fde68a');

  px(35, 3, 5, 5, '#fef08a');
  px(36, 4, 3, 3, '#facc15');

  px(6, 4, 8, 2, '#f8fafc');
  px(8, 3, 4, 1, '#ffffff');
  px(20, 6, 7, 2, '#f8fafc');
  px(22, 5, 3, 1, '#ffffff');

  const peaks: [number, number, number][] = [
    [0, 18, 16],
    [12, 19, 20],
    [28, 19, 20],
  ];
  peaks.forEach(([sx, baseY, span]) => {
    const mid = sx + Math.floor(span / 2);
    for (let row = 0; row < Math.floor(span / 2); row++) {
      const y = baseY - row;
      const left = sx + row;
      const width = Math.max(1, span - row * 2);
      px(left, y, width, 1, row > span / 3 ? '#e2e8f0' : '#475569');
      if (row > 0 && row <= span / 3 && mid >= left) {
        px(mid, y, Math.max(1, Math.floor(width / 2)), 1, '#334155');
      }
    }
  });

  px(0, 19, w, 4, '#22c55e');
  px(0, 23, w, 9, '#16a34a');
  px(0, 27, w, 5, '#15803d');

  px(18, 21, 5, 2, '#38bdf8');
  px(16, 23, 6, 2, '#0ea5e9');
  px(13, 25, 7, 3, '#0284c7');
  px(10, 28, 9, 4, '#0369a1');

  const drawPine = (tx: number, ty: number) => {
    px(tx + 1, ty, 1, 2, '#14532d');
    px(tx, ty + 2, 3, 2, '#166534');
    px(tx - 1, ty + 4, 5, 2, '#14532d');
    px(tx + 1, ty + 6, 1, 2, '#78350f');
  };
  drawPine(3, 17);
  drawPine(8, 19);
  drawPine(41, 18);
  drawPine(37, 20);

  px(28, 21, 6, 4, '#92400e');
  px(27, 20, 8, 1, '#7f1d1d');
  px(28, 19, 6, 1, '#991b1b');
  px(30, 22, 2, 2, '#fde047');

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

export function createWoodTexture(
  tone: 'oak' | 'walnut' | 'birch' = 'oak',
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tint = tone === 'walnut'
    ? { color: '#51372b', opacity: 0.28 }
    : tone === 'birch'
      ? { color: '#d8bd91', opacity: 0.34 }
      : { color: '#bd9569', opacity: 0.22 };
  return createRetroPackTexture('wall', [0, 0, 256, 126], repeatX, repeatY, maxAnisotropy, tint);
}

export function createWoodBumpTexture(
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8a8a8a';
  ctx.fillRect(0, 0, size, size);

  const plankH = 64;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    for (let g = 0; g < 16; g++) {
      const gy = y + 2 + (g / 16) * (plankH - 4);
      const v = g % 3 === 0 ? 168 : 104;
      ctx.strokeStyle = `rgb(${v},${v},${v})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wave =
          Math.sin((x / size) * Math.PI * 2 + row * 1.4 + g * 0.4) * 3.2 +
          Math.cos((x / size) * Math.PI * 4 + g) * 1.4;
        if (x === 0) ctx.moveTo(x, gy + wave);
        else ctx.lineTo(x, gy + wave);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#363636';
    ctx.fillRect(0, y, size, 2);
  }

  for (let i = 0; i < 1400; i++) {
    const x = hash2d(i, 215) * size;
    const y = hash2d(i, 216) * size;
    const len = 10 + hash2d(i, 217) * 34;
    const v = i % 2 === 0 ? 105 : 162;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, len, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBrushedMetalTexture(
  baseHex = '#6c737d',
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  return createRetroPackTexture('roof', [272, 0, 112, 120], repeatX, repeatY, maxAnisotropy, { color: baseHex, opacity: 0.2 });
}

export function createBrushedMetalBumpTexture(
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1100; i++) {
    const x = hash2d(i, 231) * size;
    const y = hash2d(i, 232) * size;
    const len = 24 + hash2d(i, 233) * 86;
    const v = i % 2 === 0 ? 156 : 98;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, len, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlasticTexture(
  baseHex = '#2a2f38',
  knurled = false,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tint = knurled
    ? { color: '#292d34', opacity: 0.48 }
    : { color: baseHex, opacity: 0.32 };
  return createRetroPackTexture('roof', [272, 0, 112, 120], repeatX, repeatY, maxAnisotropy, tint);
}

export function createPlasticBumpTexture(
  knurled = false,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = knurled ? '#d8d8d8' : '#808080';
  ctx.fillRect(0, 0, size, size);

  if (knurled) {
    ctx.strokeStyle = '#303030';
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 14) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + size, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 3600; i++) {
      const x = hash2d(i, 241) * size;
      const y = hash2d(i, 242) * size;
      const v = 96 + Math.floor(hash2d(i, 243) * 76);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFloorTileTexture(
  clean: boolean,
  repeatX = 5,
  repeatY = 4,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tint = clean
    ? { color: '#ddd4c7', opacity: 0.36 }
    : { color: '#494139', opacity: 0.44 };
  return createRetroPackTexture('pavement', [0, 0, 128, 128], repeatX, repeatY, maxAnisotropy, tint);
}

export function createFloorTileBumpTexture(
  clean: boolean,
  repeatX = 5,
  repeatY = 4,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Deep recessed grout joints
  ctx.fillStyle = '#242424';
  ctx.fillRect(0, 0, size, size);

  const tilesPerSide = 2;
  const tileSpan = size / tilesPerSide;
  const grout = 6;
  for (let ty = 0; ty < tilesPerSide; ty++) {
    for (let tx = 0; tx < tilesPerSide; tx++) {
      const ox = tx * tileSpan + grout * 0.5;
      const oy = ty * tileSpan + grout * 0.5;
      const w = tileSpan - grout;
      const h = tileSpan - grout;
      ctx.fillStyle = clean ? '#c8c8c8' : '#b0b0b0';
      ctx.fillRect(ox, oy, w, h);
    }
  }

  for (let i = 0; i < 3200; i++) {
    const x = hash2d(i, 251) * size;
    const y = hash2d(i, 252) * size;
    const v = clean ? 186 + Math.floor(hash2d(i, 257) * 32) : 112 + Math.floor(hash2d(i, 257) * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRadioDialTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181410';
  ctx.fillRect(0, 0, 256, 96);

  // Subtle warm backlit glass tint
  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, 'rgba(255,245,215,0.18)');
  grad.addColorStop(0.5, 'rgba(255,235,190,0.06)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 96);

  // FM / AM Frequency bands
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('FM', 10, 26);
  ctx.fillText('AM', 10, 68);

  // Scale ticks
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
  ctx.lineWidth = 2;
  for (let x = 42; x <= 238; x += 12) {
    const tall = (x - 42) % 36 === 0;
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x, tall ? 18 : 24);
    ctx.moveTo(x, 74);
    ctx.lineTo(x, tall ? 60 : 66);
    ctx.stroke();
  }

  ctx.fillStyle = '#fde68a';
  ctx.font = '11px monospace';
  ['88', '94', '100', '104', '108'].forEach((label, idx) => {
    ctx.fillText(label, 38 + idx * 45, 48);
  });

  // Red tuning needle
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(142, 8, 4, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLightConeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 236, 178, 0.62)');
  grad.addColorStop(0.35, 'rgba(255, 224, 152, 0.28)');
  grad.addColorStop(0.75, 'rgba(255, 210, 130, 0.08)');
  grad.addColorStop(1, 'rgba(255, 200, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 232, 168, 0.95)');
  grad.addColorStop(0.45, 'rgba(255, 214, 130, 0.48)');
  grad.addColorStop(0.8, 'rgba(255, 196, 108, 0.12)');
  grad.addColorStop(1, 'rgba(255, 180, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSteamPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
  grad.addColorStop(0.5, 'rgba(241, 245, 249, 0.28)');
  grad.addColorStop(1, 'rgba(241, 245, 249, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPoolTileTexture(
  repeatX = 4,
  repeatY = 6,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  return createRetroPackTexture('pavement', [0, 0, 128, 128], repeatX, repeatY, maxAnisotropy, { color: '#4ea3c8', opacity: 0.46 });
}

export function createPoolTileBumpTexture(
  repeatX = 4,
  repeatY = 6,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, size, size);

  const cells = 8;
  const step = size / cells;
  ctx.fillStyle = '#d8d8d8';
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTreeBarkTexture(
  kind: 'spruce' | 'birch' | 'oak' | 'palm',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  if (kind === 'birch') {
    ctx.fillStyle = '#f1ede4';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 65; i++) {
      const y = hash2d(i, 321) * size;
      const x = hash2d(i, 322) * size;
      const w = 18 + hash2d(i, 323) * 44;
      const h = 3 + hash2d(i, 324) * 8;
      ctx.fillStyle = i % 3 === 0 ? '#292524' : '#44403c';
      ctx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = 'rgba(87,83,78,0.18)';
      ctx.fillRect(hash2d(i, 325) * size, hash2d(i, 326) * size, 8, 1.5);
    }
  } else if (kind === 'palm') {
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 22) {
      const g = ctx.createLinearGradient(0, y, 0, y + 22);
      g.addColorStop(0, '#a8764f');
      g.addColorStop(0.55, '#7c5132');
      g.addColorStop(1, '#4a2e1a');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, size, 22);
      ctx.fillStyle = 'rgba(30,18,10,0.45)';
      ctx.fillRect(0, y + 18, size, 3);
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(55,34,18,0.22)' : 'rgba(214,174,132,0.16)';
      ctx.fillRect(hash2d(i, 331) * size, hash2d(i, 332) * size, 2, 10);
    }
  } else {
    ctx.fillStyle = kind === 'spruce' ? '#573b28' : '#654935';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 190; i++) {
      const x = hash2d(i, 341) * size;
      const y = hash2d(i, 342) * size;
      const h = 24 + hash2d(i, 343) * 64;
      const w = 3 + hash2d(i, 344) * 6;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(36,22,14,0.34)' : 'rgba(138,102,74,0.24)';
      ctx.fillRect(x, y, w, h);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTreeBarkBumpTexture(
  kind: 'spruce' | 'birch' | 'oak' | 'palm',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (kind === 'palm') {
    for (let y = 0; y < size; y += 22) {
      const g = ctx.createLinearGradient(0, y, 0, y + 22);
      g.addColorStop(0, '#d8d8d8');
      g.addColorStop(0.75, '#787878');
      g.addColorStop(1, '#303030');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, size, 22);
    }
  } else {
    for (let i = 0; i < 240; i++) {
      const v = i % 2 === 0 ? 52 : 178;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(
        hash2d(i, 341) * size,
        hash2d(i, 342) * size,
        kind === 'birch' ? 18 : 4,
        kind === 'birch' ? 4 : 36,
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoofShingleTexture(
  baseHex = '#9a3412',
  repeatX = 3,
  repeatY = 2,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  return createRetroPackTexture('roof', [272, 0, 112, 120], repeatX, repeatY, maxAnisotropy, { color: baseHex, opacity: 0.42 });
}

export function createRoofShingleBumpTexture(
  repeatX = 3,
  repeatY = 2,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, size, size);

  const rowH = 32;
  const colW = 32;
  for (let row = 0; row < size / rowH; row++) {
    const off = (row % 2) * (colW * 0.5);
    for (let col = -1; col < size / colW + 1; col++) {
      const x = col * colW + off;
      const y = row * rowH;
      const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
      grad.addColorStop(0, '#9a9a9a');
      grad.addColorStop(0.82, '#e2e2e2');
      grad.addColorStop(1, '#303030');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createUmbrellaFabricTexture(
  colorA: string,
  colorB = '#fffbeb',
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  void colorB;
  return createRetroPackTexture('tent', [142, 148, 164, 166], 1, 1, maxAnisotropy, { color: colorA, opacity: 0.2 });
}

export function createStylizedSpeechBubbleTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 384, 112);

  // Soft shadow + smooth rounded pill bubble with neat tail
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 348, 72, 24);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(14, 8, 356, 70, 22);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(176, 76);
  ctx.lineTo(192, 102);
  ctx.lineTo(208, 76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cover interior stroke seam
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(174, 72, 36, 8);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 44, 326);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCaveRockTexture(
  repeatX = 6,
  repeatY = 4,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  return createRetroPackTexture('rock', [500, 390, 170, 170], repeatX, repeatY, maxAnisotropy, { color: '#9e9487', opacity: 0.24 });
}

export function createCaveRockBumpTexture(
  repeatX = 6,
  repeatY = 4,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1450; i++) {
    const x = hash2d(i, 211) * size;
    const y = hash2d(i, 227) * size;
    const r = 2 + hash2d(i, 239) * 11;
    const v = Math.floor(82 + hash2d(i, 251) * 100);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCaveFloorTexture(
  repeatX = 12,
  repeatY = 20,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  return createRetroPackTexture('rock', [500, 390, 170, 170], repeatX, repeatY, maxAnisotropy, { color: '#7c6650', opacity: 0.3 });
}

export function createCobwebTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.56)';
  ctx.lineWidth = 1.1;

  // Corner-anchored radial web spokes
  const spokes = 8;
  for (let i = 0; i <= spokes; i++) {
    const ang = (i / spokes) * (Math.PI * 0.52);
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(4 + Math.cos(ang) * 120, 4 + Math.sin(ang) * 120);
    ctx.stroke();
  }
  // Concentric sagging silk rings
  for (let r = 18; r <= 106; r += 16) {
    ctx.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const ang = (i / spokes) * (Math.PI * 0.52);
      const px = 4 + Math.cos(ang) * r;
      const py = 4 + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}



