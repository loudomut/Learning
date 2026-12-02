import * as THREE from 'three';

export interface ApartmentTextures {
  woodFloor: THREE.CanvasTexture;
  kitchenTile: THREE.CanvasTexture;
  bathTile: THREE.CanvasTexture;
  livingRug: THREE.CanvasTexture;
  bedroomRug: THREE.CanvasTexture;
  wallPlaster: THREE.CanvasTexture;
  exteriorBrick: THREE.CanvasTexture;
  doorPanel: THREE.CanvasTexture;
  cabinetDrawer: THREE.CanvasTexture;
  sisal: THREE.CanvasTexture;
  litter: THREE.CanvasTexture;
  soilTunnel: THREE.CanvasTexture;
  brushedSteel: THREE.CanvasTexture;
  cageGrate: THREE.CanvasTexture;
  sofaFabric: THREE.CanvasTexture;
  duvetFabric: THREE.CanvasTexture;
  curtainFabric: THREE.CanvasTexture;
  grassYard: THREE.CanvasTexture;
  ownerHoodie: THREE.CanvasTexture;
  ownerFace: THREE.CanvasTexture;
  ownerJeans: THREE.CanvasTexture;
  brideFur: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  // Level 2 textures
  barnWood: THREE.CanvasTexture;
  cardboardBox: THREE.CanvasTexture;
  asphaltRoad: THREE.CanvasTexture;
  houseSiding: THREE.CanvasTexture;
  dumpsterMetal: THREE.CanvasTexture;
  houseWindowLit: THREE.CanvasTexture;
  houseWindowDog: THREE.CanvasTexture;
  deadTree2D: THREE.CanvasTexture;
  pineTree2D: THREE.CanvasTexture;
  dirtTrail: THREE.CanvasTexture;
  bloodPuddle: THREE.CanvasTexture;
  // Level 4 textures
  picnicBlanket: THREE.CanvasTexture;
  wickerBasket: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

/** Quantize canvas pixels to 15-bit PS1/Quake RGB (32 steps/channel) + subtle ordered grime */
function quantizeCanvas(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, keepAlpha = false): void {
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (keepAlpha && d[i + 3] < 128) {
      d[i + 3] = 0;
      continue;
    }
    if (keepAlpha) d[i + 3] = 255;
    d[i] = Math.min(255, Math.round(d[i] / 8) * 8);
    d[i + 1] = Math.min(255, Math.round(d[i + 1] / 8) * 8);
    d[i + 2] = Math.min(255, Math.round(d[i + 2] / 8) * 8);
  }
  ctx.putImageData(img, 0, 0);
}

/** Deterministic pixel noise helper */
function hash2(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function finalizeRetroTexture(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  repeatX = 1,
  repeatY = 1,
  keepAlpha = false,
): THREE.CanvasTexture {
  quantizeCanvas(canvas, ctx, keepAlpha);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  // CRITICAL: Pure nearest-neighbor crisp texels, zero mipmaps, zero blur
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 1;
  tex.needsUpdate = true;
  return tex;
}

export function createApartmentTextures(_renderer: THREE.WebGLRenderer): ApartmentTextures {
  // 1. Dark Grimy Oak Parquet (128x128)
  const [woodC, woodCtx] = makeCanvas(128, 128);
  woodCtx.fillStyle = '#4a3322';
  woodCtx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) {
    const y = r * 16;
    const off = (r % 2) * 24;
    for (let c = -1; c < 4; c++) {
      const x = c * 42 + off;
      const base = 78 + ((r * 19 + c * 29) % 20) - 10;
      woodCtx.fillStyle = `rgb(${base}, ${Math.round(base * 0.67)}, ${Math.round(base * 0.42)})`;
      woodCtx.fillRect(x + 1, y + 1, 40, 14);
      // Pixel wood grain & scuffs
      for (let px = 2; px < 39; px += 2) {
        for (let py = 2; py < 14; py += 2) {
          const n = hash2(x + px, y + py, 1);
          if (n > 0.78) {
            woodCtx.fillStyle = 'rgba(22, 12, 6, 0.28)';
            woodCtx.fillRect(x + px, y + py, 3, 1);
          } else if (n < 0.1) {
            woodCtx.fillStyle = 'rgba(138, 102, 68, 0.2)';
            woodCtx.fillRect(x + px, y + py, 2, 1);
          }
        }
      }
    }
    woodCtx.fillStyle = '#1f130b';
    woodCtx.fillRect(0, y, 128, 1);
  }
  const woodFloor = finalizeRetroTexture(woodC, woodCtx, 4, 4);

  // 2. Dingy Kitchen Checkered Linoleum/Tile (128x128)
  const [kitC, kitCtx] = makeCanvas(128, 128);
  kitCtx.fillStyle = '#3d4038';
  kitCtx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const alt = (r + c) % 2 === 0;
      kitCtx.fillStyle = alt ? '#7c7868' : '#4f5a50';
      kitCtx.fillRect(c * 32 + 1, r * 32 + 1, 30, 30);
      for (let py = 0; py < 30; py += 2) {
        for (let px = 0; px < 30; px += 2) {
          const n = hash2(c * 32 + px, r * 32 + py, 2);
          if (n > 0.82) {
            kitCtx.fillStyle = 'rgba(20, 22, 16, 0.28)';
            kitCtx.fillRect(c * 32 + 1 + px, r * 32 + 1 + py, 2, 2);
          }
        }
      }
    }
  }
  // Grime crack across tile
  kitCtx.fillStyle = '#242620';
  kitCtx.fillRect(14, 18, 12, 1);
  kitCtx.fillRect(25, 19, 8, 1);
  const kitchenTile = finalizeRetroTexture(kitC, kitCtx, 4, 4);

  // 3. Damp Moldy Bathroom Tile (128x128)
  const [bathC, bathCtx] = makeCanvas(128, 128);
  bathCtx.fillStyle = '#5f6f6d';
  bathCtx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const n = hash2(c, r, 3);
      bathCtx.fillStyle = n > 0.68 ? '#4c5e5a' : n < 0.22 ? '#71827e' : '#637572';
      bathCtx.fillRect(c * 16 + 1, r * 16 + 1, 14, 14);
      if (n > 0.8) {
        bathCtx.fillStyle = 'rgba(25, 36, 28, 0.45)';
        bathCtx.fillRect(c * 16 + 3, r * 16 + 4, 5, 4);
      }
    }
  }
  bathCtx.fillStyle = '#2e3836';
  for (let g = 0; g < 128; g += 16) {
    bathCtx.fillRect(g, 0, 1, 128);
    bathCtx.fillRect(0, g, 128, 1);
  }
  const bathTile = finalizeRetroTexture(bathC, bathCtx, 4, 4);

  // 4. Stained Retro Living Rug (128x128)
  const [lrugC, lrugCtx] = makeCanvas(128, 128);
  lrugCtx.fillStyle = '#6e5c4a';
  lrugCtx.fillRect(0, 0, 128, 128);
  lrugCtx.strokeStyle = '#6c2b22';
  lrugCtx.lineWidth = 4;
  lrugCtx.strokeRect(8, 8, 112, 112);
  lrugCtx.strokeStyle = '#28302c';
  lrugCtx.lineWidth = 2;
  lrugCtx.strokeRect(16, 16, 96, 96);
  for (let y = 24; y < 104; y += 8) {
    lrugCtx.fillStyle = y % 16 === 0 ? 'rgba(42, 24, 18, 0.42)' : 'rgba(130, 108, 82, 0.25)';
    lrugCtx.fillRect(22, y, 84, 3);
  }
  for (let i = 0; i < 240; i++) {
    const px = Math.floor(hash2(i, 1, 4) * 128);
    const py = Math.floor(hash2(1, i, 4) * 128);
    lrugCtx.fillStyle = i % 2 === 0 ? 'rgba(18,12,8,0.28)' : 'rgba(155,135,105,0.16)';
    lrugCtx.fillRect(px, py, 2, 1);
  }
  const livingRug = finalizeRetroTexture(lrugC, lrugCtx, 1, 1);

  // 5. Faded Bedroom Rug (64x64)
  const [brugC, brugCtx] = makeCanvas(64, 64);
  brugCtx.fillStyle = '#5e564a';
  brugCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    brugCtx.fillStyle = y % 4 === 0 ? 'rgba(25,20,16,0.22)' : 'rgba(140,126,105,0.12)';
    brugCtx.fillRect(0, y, 64, 1);
  }
  brugCtx.strokeStyle = '#3b3228';
  brugCtx.lineWidth = 3;
  brugCtx.strokeRect(4, 4, 56, 56);
  const bedroomRug = finalizeRetroTexture(brugC, brugCtx, 1, 1);

  // 6. Aged Stained Plaster Wall with Water Damage & Cracks (128x128)
  const [wallC, wallCtx] = makeCanvas(128, 128);
  wallCtx.fillStyle = '#7e7667';
  wallCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const n = hash2(x, y, 6);
      if (n > 0.72) {
        wallCtx.fillStyle = 'rgba(42, 38, 30, 0.22)';
        wallCtx.fillRect(x, y, 2, 2);
      } else if (n < 0.14) {
        wallCtx.fillStyle = 'rgba(155, 146, 128, 0.18)';
        wallCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  // Vertical damp stain + jagged crack + baked baseboard shadow
  wallCtx.fillStyle = 'rgba(35, 32, 24, 0.25)';
  wallCtx.fillRect(26, 0, 10, 48);
  wallCtx.fillRect(88, 72, 12, 56);
  wallCtx.fillStyle = '#2d2822';
  wallCtx.fillRect(62, 18, 1, 18);
  wallCtx.fillRect(63, 36, 1, 14);
  wallCtx.fillRect(61, 50, 2, 12);
  wallCtx.fillStyle = 'rgba(18, 14, 10, 0.35)';
  wallCtx.fillRect(0, 118, 128, 10);
  const wallPlaster = finalizeRetroTexture(wallC, wallCtx, 4, 2);

  // 7. Grimy Exterior Concrete & Brick (128x128)
  const [extC, extCtx] = makeCanvas(128, 128);
  extCtx.fillStyle = '#5a443b';
  extCtx.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 16; r++) {
    const y = r * 8;
    const off = (r % 2) * 8;
    for (let c = -1; c < 8; c++) {
      const n = hash2(c, r, 7);
      const shade = Math.round(72 + n * 28);
      extCtx.fillStyle = `rgb(${shade}, ${Math.round(shade * 0.65)}, ${Math.round(shade * 0.56)})`;
      extCtx.fillRect(c * 16 + off + 1, y + 1, 14, 6);
    }
    extCtx.fillStyle = '#2a201c';
    extCtx.fillRect(0, y, 128, 1);
  }
  const exteriorBrick = finalizeRetroTexture(extC, extCtx, 4, 2);

  // 8. Painted Wooden Door with Panels, Keyhole & Brass Handle (64x128)
  const [doorC, doorCtx] = makeCanvas(64, 128);
  doorCtx.fillStyle = '#6c5a46';
  doorCtx.fillRect(0, 0, 64, 128);
  // Beveled dark frame & 2 inset panels
  doorCtx.strokeStyle = '#382c20';
  doorCtx.lineWidth = 2;
  doorCtx.strokeRect(1, 1, 62, 126);
  doorCtx.fillStyle = '#826e58';
  doorCtx.fillRect(10, 12, 44, 46);
  doorCtx.fillRect(10, 68, 44, 48);
  doorCtx.strokeStyle = '#47392b';
  doorCtx.strokeRect(10, 12, 44, 46);
  doorCtx.strokeRect(10, 68, 44, 48);
  // Brass plate, handle & dark keyhole baked onto texture
  doorCtx.fillStyle = '#8b6f2b';
  doorCtx.fillRect(50, 58, 6, 16);
  doorCtx.fillStyle = '#c8a346';
  doorCtx.fillRect(45, 62, 10, 4);
  doorCtx.fillStyle = '#181410';
  doorCtx.fillRect(52, 69, 2, 4);
  // Scratches near bottom from cat claws
  doorCtx.fillStyle = '#3a2b1d';
  doorCtx.fillRect(14, 104, 1, 12);
  doorCtx.fillRect(17, 106, 1, 10);
  doorCtx.fillRect(20, 102, 1, 13);
  const doorPanel = finalizeRetroTexture(doorC, doorCtx, 1, 1);

  // 9. Cabinet / Dresser Front with Baked Drawers & Handles (64x64)
  const [cabC, cabCtx] = makeCanvas(64, 64);
  cabCtx.fillStyle = '#4f5d52';
  cabCtx.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 3; i++) {
    const y = 3 + i * 20;
    cabCtx.fillStyle = '#5c6b5e';
    cabCtx.fillRect(4, y, 56, 17);
    cabCtx.strokeStyle = '#272f28';
    cabCtx.lineWidth = 1;
    cabCtx.strokeRect(4, y, 56, 17);
    // Handle bar
    cabCtx.fillStyle = '#8c7e62';
    cabCtx.fillRect(24, y + 7, 16, 3);
  }
  const cabinetDrawer = finalizeRetroTexture(cabC, cabCtx, 1, 1);

  // 10. Coarse Sisal Rope (64x64)
  const [sisalC, sisalCtx] = makeCanvas(64, 64);
  sisalCtx.fillStyle = '#7b6440';
  sisalCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 3) {
    sisalCtx.fillStyle = y % 6 === 0 ? '#5c4728' : '#8f754c';
    sisalCtx.fillRect(0, y, 64, 2);
    for (let x = 0; x < 64; x += 6) {
      sisalCtx.fillStyle = 'rgba(28, 18, 8, 0.35)';
      sisalCtx.fillRect(x + (y % 6), y, 2, 2);
    }
  }
  const sisal = finalizeRetroTexture(sisalC, sisalCtx, 2, 5);

  // 11. Gritty Litter Granules (64x64)
  const [litC, litCtx] = makeCanvas(64, 64);
  litCtx.fillStyle = '#6f6c62';
  litCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 11);
      litCtx.fillStyle = n > 0.7 ? '#8c887c' : n < 0.25 ? '#48453d' : '#656258';
      litCtx.fillRect(x, y, 2, 2);
    }
  }
  const litter = finalizeRetroTexture(litC, litCtx, 2, 2);

  // 12. Dark Damp Tunnel Earth / Mud (64x64)
  const [soilC, soilCtx] = makeCanvas(64, 64);
  soilCtx.fillStyle = '#332216';
  soilCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 12);
      soilCtx.fillStyle = n > 0.78 ? '#4b3321' : n < 0.22 ? '#1c120b' : '#2e1f14';
      soilCtx.fillRect(x, y, 2, 2);
    }
  }
  const soilTunnel = finalizeRetroTexture(soilC, soilCtx, 2, 2);

  // 13. Rusty Darkened Steel (64x64)
  const [stlC, stlCtx] = makeCanvas(64, 64);
  stlCtx.fillStyle = '#6c7275';
  stlCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) {
    stlCtx.fillStyle = y % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,18,20,0.14)';
    stlCtx.fillRect(0, y, 64, 1);
  }
  // Rust streaks
  stlCtx.fillStyle = 'rgba(110, 56, 26, 0.45)';
  stlCtx.fillRect(8, 38, 12, 26);
  stlCtx.fillRect(44, 0, 8, 18);
  const brushedSteel = finalizeRetroTexture(stlC, stlCtx, 1, 2);

  // 14. Alpha-Tested Rusty Cage Wire Grate (64x64) - replaces dozens of bar cylinders!
  const [grateC, grateCtx] = makeCanvas(64, 64);
  grateCtx.clearRect(0, 0, 64, 64);
  grateCtx.fillStyle = '#686e72';
  // Outer frame
  grateCtx.fillRect(0, 0, 64, 4);
  grateCtx.fillRect(0, 60, 64, 4);
  grateCtx.fillRect(0, 0, 4, 64);
  grateCtx.fillRect(60, 0, 4, 64);
  // Horizontal crossbars
  grateCtx.fillRect(0, 20, 64, 3);
  grateCtx.fillRect(0, 42, 64, 3);
  // Vertical prison bars
  for (let x = 8; x < 60; x += 8) {
    grateCtx.fillStyle = x % 16 === 0 ? '#777e82' : '#53585c';
    grateCtx.fillRect(x, 0, 3, 64);
  }
  const cageGrate = finalizeRetroTexture(grateC, grateCtx, 1, 1, true);

  // 15. Grungy Sofa Upholstery (64x64)
  const [sofC, sofCtx] = makeCanvas(64, 64);
  sofCtx.fillStyle = '#354848';
  sofCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    sofCtx.fillStyle = y % 4 === 0 ? 'rgba(20,28,28,0.28)' : 'rgba(120,145,140,0.12)';
    sofCtx.fillRect(0, y, 64, 1);
  }
  const sofaFabric = finalizeRetroTexture(sofC, sofCtx, 3, 3);

  // 16. Old Duvet Fabric (64x64)
  const [duvC, duvCtx] = makeCanvas(64, 64);
  duvCtx.fillStyle = '#79614f';
  duvCtx.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 16) {
    duvCtx.fillStyle = 'rgba(42, 28, 22, 0.35)';
    duvCtx.fillRect(x, 0, 5, 64);
  }
  const duvetFabric = finalizeRetroTexture(duvC, duvCtx, 2, 2);

  // 17. Curtain Fold Texture (64x64)
  const [curC, curCtx] = makeCanvas(64, 64);
  curCtx.fillStyle = '#4e5c52';
  curCtx.fillRect(0, 0, 64, 64);
  for (let x = 0; x < 64; x += 8) {
    curCtx.fillStyle = 'rgba(18, 24, 20, 0.42)';
    curCtx.fillRect(x, 0, 3, 64);
    curCtx.fillStyle = 'rgba(145, 160, 145, 0.16)';
    curCtx.fillRect(x + 4, 0, 2, 64);
  }
  const curtainFabric = finalizeRetroTexture(curC, curCtx, 2, 1);

  // 18. Gloomy Courtyard Grass & Mud (64x64)
  const [grsC, grsCtx] = makeCanvas(64, 64);
  grsCtx.fillStyle = '#2d4024';
  grsCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 18);
      grsCtx.fillStyle = n > 0.72 ? '#3b522e' : n < 0.22 ? '#1f2b18' : '#2b3c22';
      grsCtx.fillRect(x, y, 2, 2);
    }
  }
  const grassYard = finalizeRetroTexture(grsC, grsCtx, 6, 6);

  // 19. Owner Hoodie Texture (64x64) with folds & zipper baked in
  const [ohC, ohCtx] = makeCanvas(64, 64);
  ohCtx.fillStyle = '#2a3d4d';
  ohCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 19);
      if (n > 0.75) {
        ohCtx.fillStyle = 'rgba(12, 18, 24, 0.28)';
        ohCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  // Zipper seam down center front
  ohCtx.fillStyle = '#182026';
  ohCtx.fillRect(30, 0, 4, 64);
  ohCtx.fillStyle = '#9aa3aa';
  ohCtx.fillRect(31, 0, 2, 64);
  const ownerHoodie = finalizeRetroTexture(ohC, ohCtx, 1, 1);

  // 20. Owner Pixel Face Texture (64x64) - PS1 low-res creepy/tired expression
  const [ofC, ofCtx] = makeCanvas(64, 64);
  ofCtx.fillStyle = '#ba8c70';
  ofCtx.fillRect(0, 0, 64, 64);
  // Hair at top & sides/back
  ofCtx.fillStyle = '#2a1b12';
  ofCtx.fillRect(0, 0, 64, 14);
  ofCtx.fillRect(0, 14, 10, 26);
  ofCtx.fillRect(54, 14, 10, 26);
  // Stubble / cheek shading
  ofCtx.fillStyle = 'rgba(72, 48, 36, 0.28)';
  ofCtx.fillRect(14, 44, 36, 18);
  // Eye sockets & sclera
  ofCtx.fillStyle = '#3d2820';
  ofCtx.fillRect(15, 24, 12, 8);
  ofCtx.fillRect(37, 24, 12, 8);
  ofCtx.fillStyle = '#dedad2';
  ofCtx.fillRect(17, 26, 8, 4);
  ofCtx.fillRect(39, 26, 8, 4);
  ofCtx.fillStyle = '#14161a';
  ofCtx.fillRect(20, 26, 3, 4);
  ofCtx.fillRect(41, 26, 3, 4);
  // Nose shadow & frown mouth
  ofCtx.fillStyle = '#8e624b';
  ofCtx.fillRect(30, 32, 4, 9);
  ofCtx.fillStyle = '#5c2d26';
  ofCtx.fillRect(24, 47, 16, 3);
  const ownerFace = finalizeRetroTexture(ofC, ofCtx, 1, 1);

  // 21. Owner Denim Jeans Texture (64x64)
  const [ojC, ojCtx] = makeCanvas(64, 64);
  ojCtx.fillStyle = '#222834';
  ojCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    ojCtx.fillStyle = y % 6 === 0 ? 'rgba(10, 12, 18, 0.3)' : 'rgba(65, 78, 98, 0.14)';
    ojCtx.fillRect(0, y, 64, 1);
  }
  const ownerJeans = finalizeRetroTexture(ojC, ojCtx, 1, 1);

  // 22. Bride Cat Pixel Fur (64x64)
  const [bfC, bfCtx] = makeCanvas(64, 64);
  bfCtx.fillStyle = '#d8d2c7';
  bfCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 22);
      if (n > 0.78) {
        bfCtx.fillStyle = 'rgba(130, 120, 110, 0.22)';
        bfCtx.fillRect(x, y, 2, 2);
      }
    }
  }
  const brideFur = finalizeRetroTexture(bfC, bfCtx, 1, 1);

  // 23. Pixelated Blob Contact Shadow (32x32)
  const [shC, shCtx] = makeCanvas(32, 32);
  shCtx.clearRect(0, 0, 32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = (x - 15.5) / 14;
      const dy = (y - 15.5) / 14;
      const d = Math.hypot(dx, dy);
      if (d < 0.88) {
        const alpha = d < 0.5 ? 0.55 : 0.28;
        shCtx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
        shCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.minFilter = THREE.NearestFilter;
  contactShadow.magFilter = THREE.NearestFilter;
  contactShadow.generateMipmaps = false;
  contactShadow.anisotropy = 1;
  contactShadow.needsUpdate = true;

  // 24. Grimy Barn Planks (64x64)
  const [bwC, bwCtx] = makeCanvas(64, 64);
  bwCtx.fillStyle = '#402c1c';
  bwCtx.fillRect(0, 0, 64, 64);
  for (let p = 0; p < 4; p++) {
    const px = p * 16;
    const base = 58 + ((p * 17) % 14);
    bwCtx.fillStyle = `rgb(${base}, ${Math.round(base * 0.68)}, ${Math.round(base * 0.44)})`;
    bwCtx.fillRect(px + 1, 0, 14, 64);
    bwCtx.fillStyle = '#1d120a';
    bwCtx.fillRect(px, 0, 1, 64);
    for (let y = 0; y < 64; y += 2) {
      const n = hash2(px + 4, y, 24);
      if (n > 0.72) {
        bwCtx.fillStyle = 'rgba(20, 10, 4, 0.35)';
        bwCtx.fillRect(px + 2 + Math.floor(n * 10), y, 2, 3);
      }
    }
  }
  const barnWood = finalizeRetroTexture(bwC, bwCtx, 2, 2);

  // 25. Corrugated Cardboard Box (64x64)
  const [cbC, cbCtx] = makeCanvas(64, 64);
  cbCtx.fillStyle = '#7d5f3d';
  cbCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    cbCtx.fillStyle = y % 4 === 0 ? 'rgba(35, 22, 10, 0.24)' : 'rgba(165, 132, 92, 0.14)';
    cbCtx.fillRect(0, y, 64, 1);
  }
  cbCtx.strokeStyle = '#4a351e';
  cbCtx.lineWidth = 2;
  cbCtx.strokeRect(2, 2, 60, 60);
  // Packing tape strip & scuff
  cbCtx.fillStyle = '#9e845a';
  cbCtx.fillRect(0, 10, 64, 8);
  const cardboardBox = finalizeRetroTexture(cbC, cbCtx, 1, 1);

  // 26. Cracked Dark Night Asphalt Road (64x64)
  const [aspC, aspCtx] = makeCanvas(64, 64);
  aspCtx.fillStyle = '#242629';
  aspCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 26);
      aspCtx.fillStyle = n > 0.76 ? '#313438' : n < 0.2 ? '#181a1d' : '#25272b';
      aspCtx.fillRect(x, y, 2, 2);
    }
  }
  // Faded dashed center stripe
  aspCtx.fillStyle = '#6c6652';
  aspCtx.fillRect(30, 8, 4, 18);
  aspCtx.fillRect(30, 40, 4, 18);
  const asphaltRoad = finalizeRetroTexture(aspC, aspCtx, 1, 16);

  // 27. Dreary Clapboard House Siding (64x64)
  const [hsC, hsCtx] = makeCanvas(64, 64);
  hsCtx.fillStyle = '#4f524c';
  hsCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    hsCtx.fillStyle = '#5c6058';
    hsCtx.fillRect(0, y, 64, 6);
    hsCtx.fillStyle = '#2b2e2a';
    hsCtx.fillRect(0, y + 6, 64, 2);
    for (let x = 0; x < 64; x += 4) {
      if (hash2(x, y, 27) > 0.78) {
        hsCtx.fillStyle = 'rgba(20, 24, 18, 0.25)';
        hsCtx.fillRect(x, y + 1, 3, 4);
      }
    }
  }
  const houseSiding = finalizeRetroTexture(hsC, hsCtx, 2, 2);

  // 28. Rusted Green Dumpster Metal (64x64)
  const [dmC, dmCtx] = makeCanvas(64, 64);
  dmCtx.fillStyle = '#2c4234';
  dmCtx.fillRect(0, 0, 64, 64);
  for (let x = 4; x < 60; x += 12) {
    dmCtx.fillStyle = '#1d2b22';
    dmCtx.fillRect(x, 6, 3, 52);
    dmCtx.fillStyle = '#3c5746';
    dmCtx.fillRect(x + 3, 6, 2, 52);
  }
  // Rust blotches
  dmCtx.fillStyle = 'rgba(110, 52, 24, 0.55)';
  dmCtx.fillRect(8, 40, 14, 18);
  dmCtx.fillRect(38, 12, 12, 16);
  const dumpsterMetal = finalizeRetroTexture(dmC, dmCtx, 1, 1);

  // 29. Lit Window Pane (Normal House, 64x64)
  const [wlC, wlCtx] = makeCanvas(64, 64);
  wlCtx.fillStyle = '#1b1d1e';
  wlCtx.fillRect(0, 0, 64, 64);
  wlCtx.fillStyle = '#9c7840';
  wlCtx.fillRect(4, 4, 56, 56);
  // Curtain hints on sides
  wlCtx.fillStyle = '#5c4428';
  wlCtx.fillRect(4, 4, 10, 56);
  wlCtx.fillRect(50, 4, 10, 56);
  // Window frame mullions
  wlCtx.fillStyle = '#1d1814';
  wlCtx.fillRect(0, 0, 64, 4);
  wlCtx.fillRect(0, 60, 64, 4);
  wlCtx.fillRect(0, 0, 4, 64);
  wlCtx.fillRect(60, 0, 4, 64);
  wlCtx.fillRect(30, 4, 4, 56);
  wlCtx.fillRect(4, 30, 56, 4);
  const houseWindowLit = finalizeRetroTexture(wlC, wlCtx, 1, 1);

  // 30. Lit Window with Crisp Guard Dog Silhouette (64x64)
  const [wdC, wdCtx] = makeCanvas(64, 64);
  wdCtx.fillStyle = '#181410';
  wdCtx.fillRect(0, 0, 64, 64);
  // Bright ominous amber glow behind the dog
  wdCtx.fillStyle = '#d48b3b';
  wdCtx.fillRect(4, 4, 56, 56);
  wdCtx.fillStyle = '#ebaa4b';
  wdCtx.fillRect(10, 10, 44, 44);
  // Black dog head + pointed ears + snout + shoulders silhouette
  wdCtx.fillStyle = '#0c0908';
  // Shoulders / chest
  wdCtx.fillRect(14, 42, 36, 18);
  // Neck & head
  wdCtx.fillRect(21, 23, 22, 22);
  // Pointed guard-dog ears
  wdCtx.fillRect(20, 12, 6, 12);
  wdCtx.fillRect(22, 9, 3, 4);
  wdCtx.fillRect(38, 12, 6, 12);
  wdCtx.fillRect(39, 9, 3, 4);
  // Snout side-profile / jaw
  wdCtx.fillRect(12, 29, 12, 11);
  // Glowing white eyes
  wdCtx.fillStyle = '#ffffff';
  wdCtx.fillRect(25, 29, 3, 3);
  wdCtx.fillRect(34, 29, 3, 3);
  // Mullions across window
  wdCtx.fillStyle = '#1c1713';
  wdCtx.fillRect(0, 0, 64, 4);
  wdCtx.fillRect(0, 60, 64, 4);
  wdCtx.fillRect(0, 0, 4, 64);
  wdCtx.fillRect(60, 0, 4, 64);
  wdCtx.fillRect(30, 4, 3, 56);
  wdCtx.fillRect(4, 32, 56, 3);
  const houseWindowDog = finalizeRetroTexture(wdC, wdCtx, 1, 1);

  // 31. Scary Bare Black Dead Tree 2D Alpha Texture (128x128)
  const [dtC, dtCtx] = makeCanvas(128, 128);
  dtCtx.clearRect(0, 0, 128, 128);
  const drawBranch = (
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
  ) => {
    const steps = Math.max(8, Math.round(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      const w = Math.max(1, Math.round(thickness * (1 - t * 0.45)));
      ctx.fillStyle = (px + py) % 5 === 0 ? '#181414' : '#090809';
      ctx.fillRect(px - Math.floor(w / 2), py - Math.floor(w / 2), w, w);
    }
  };
  // Gnarled twisted trunk & claw-like dead limbs
  drawBranch(dtCtx, 64, 127, 62, 72, 10);
  drawBranch(dtCtx, 62, 74, 58, 36, 6);
  drawBranch(dtCtx, 58, 36, 48, 12, 3);
  drawBranch(dtCtx, 58, 36, 70, 14, 3);
  drawBranch(dtCtx, 62, 70, 32, 46, 5);
  drawBranch(dtCtx, 32, 46, 16, 28, 3);
  drawBranch(dtCtx, 32, 46, 22, 56, 2);
  drawBranch(dtCtx, 16, 28, 10, 14, 2);
  drawBranch(dtCtx, 61, 60, 96, 40, 5);
  drawBranch(dtCtx, 96, 40, 114, 22, 3);
  drawBranch(dtCtx, 96, 40, 108, 52, 2);
  drawBranch(dtCtx, 60, 48, 38, 22, 3);
  drawBranch(dtCtx, 60, 50, 86, 20, 3);
  drawBranch(dtCtx, 86, 20, 96, 8, 2);
  // Exposed roots
  drawBranch(dtCtx, 64, 124, 48, 127, 4);
  drawBranch(dtCtx, 64, 124, 80, 127, 4);
  const deadTree2D = finalizeRetroTexture(dtC, dtCtx, 1, 1, true);

  // 32. Simple 2D Dark Pine/Spruce Tree Texture (128x128)
  const [ptC, ptCtx] = makeCanvas(128, 128);
  ptCtx.clearRect(0, 0, 128, 128);
  // Trunk
  ptCtx.fillStyle = '#261a10';
  ptCtx.fillRect(59, 98, 10, 30);
  // Tiered jagged pine boughs
  const tiers = [
    { topY: 8, botY: 42, halfW: 22 },
    { topY: 28, botY: 66, halfW: 34 },
    { topY: 50, botY: 90, halfW: 45 },
    { topY: 72, botY: 112, halfW: 54 },
  ];
  tiers.forEach((tr) => {
    for (let y = tr.topY; y <= tr.botY; y += 2) {
      const ratio = (y - tr.topY) / Math.max(1, tr.botY - tr.topY);
      const w = Math.max(2, Math.round(tr.halfW * ratio));
      for (let x = 64 - w; x <= 64 + w; x += 2) {
        const n = hash2(x, y, 32);
        if (ratio > 0.85 && n > 0.65) continue; // Jagged needle tips
        ptCtx.fillStyle = n > 0.7 ? '#152612' : n < 0.25 ? '#2c4723' : '#1e3319';
        ptCtx.fillRect(x, y, 2, 2);
      }
    }
  });
  const pineTree2D = finalizeRetroTexture(ptC, ptCtx, 1, 1, true);

  // 33. Winding Mud / Forest Dirt Trail (64x64)
  const [trC, trCtx] = makeCanvas(64, 64);
  trCtx.fillStyle = '#3b2c1e';
  trCtx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 2) {
    for (let x = 0; x < 64; x += 2) {
      const n = hash2(x, y, 33);
      trCtx.fillStyle = n > 0.78 ? '#4f3c29' : n < 0.2 ? '#291e14' : '#3a2c1e';
      trCtx.fillRect(x, y, 2, 2);
    }
  }
  const dirtTrail = finalizeRetroTexture(trC, trCtx, 2, 2);

  // 34. Dark Crimson Blood Puddle Decal (64x64, alpha-tested)
  const [blC, blCtx] = makeCanvas(64, 64);
  blCtx.clearRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const dx = (x - 32) / 26;
      const dy = (y - 32) / 24;
      const wobble = Math.sin(Math.atan2(dy, dx) * 5) * 0.16 + hash2(x, y, 34) * 0.12;
      const d = Math.hypot(dx, dy) + wobble;
      if (d < 0.86) {
        blCtx.fillStyle = d < 0.45 ? '#590808' : d < 0.7 ? '#7a0d0d' : '#380505';
        blCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  const bloodPuddle = finalizeRetroTexture(blC, blCtx, 1, 1, true);

  // 35. Red & White Checkered Picnic Blanket (64x64)
  const [pbC, pbCtx] = makeCanvas(64, 64);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sum = (r + c) % 2;
      if (sum === 0) {
        pbCtx.fillStyle = '#f2ede4';
      } else if (r % 2 === 1 && c % 2 === 1) {
        pbCtx.fillStyle = '#b82a2a';
      } else {
        pbCtx.fillStyle = '#d9574e';
      }
      pbCtx.fillRect(c * 8, r * 8, 8, 8);
    }
  }
  const picnicBlanket = finalizeRetroTexture(pbC, pbCtx, 3, 2);

  // 36. Woven Wicker Basket Texture (64x64)
  const [wkC, wkCtx] = makeCanvas(64, 64);
  wkCtx.fillStyle = '#9c713b';
  wkCtx.fillRect(0, 0, 64, 64);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const x = c * 8;
      const y = r * 8;
      if ((r + c) % 2 === 0) {
        wkCtx.fillStyle = '#c49352';
        wkCtx.fillRect(x + 1, y + 1, 6, 6);
        wkCtx.fillStyle = '#755024';
        wkCtx.fillRect(x + 1, y + 6, 6, 1);
      } else {
        wkCtx.fillStyle = '#a87b42';
        wkCtx.fillRect(x + 1, y + 1, 6, 6);
        wkCtx.fillStyle = '#5e3f1a';
        wkCtx.fillRect(x + 6, y + 1, 1, 6);
      }
    }
  }
  const wickerBasket = finalizeRetroTexture(wkC, wkCtx, 2, 1);

  return {
    woodFloor,
    kitchenTile,
    bathTile,
    livingRug,
    bedroomRug,
    wallPlaster,
    exteriorBrick,
    doorPanel,
    cabinetDrawer,
    sisal,
    litter,
    soilTunnel,
    brushedSteel,
    cageGrate,
    sofaFabric,
    duvetFabric,
    curtainFabric,
    grassYard,
    ownerHoodie,
    ownerFace,
    ownerJeans,
    brideFur,
    contactShadow,
    barnWood,
    cardboardBox,
    asphaltRoad,
    houseSiding,
    dumpsterMetal,
    houseWindowLit,
    houseWindowDog,
    deadTree2D,
    pineTree2D,
    dirtTrail,
    bloodPuddle,
    picnicBlanket,
    wickerBasket,
  };
}
