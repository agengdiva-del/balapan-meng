import * as THREE from 'three';
import { LiveryPattern, VehicleCustomization } from '../types/game';

function configureColorTexture(tex: THREE.CanvasTexture, maxAnisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltTexture(
  maxAnisotropy: number,
  isWet: boolean,
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  cctx.fillStyle = isWet ? '#181e28' : '#282d36';
  cctx.fillRect(0, 0, size, size);

  rctx.fillStyle = isWet ? '#262626' : '#8e8e8e';
  rctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 22000; i++) {
    const x = (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1) * size;
    const y = (((Math.cos(i * 78.233) * 24634.6345) % 1 + 1) % 1) * size;
    const v = 28 + (i % 34);
    const sz = i % 5 === 0 ? 3 : 2;
    cctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    cctx.fillRect(x, y, sz, sz);

    const bv = 95 + (i % 65);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, sz, sz);

    const rv = isWet ? 18 + (i % 45) : 115 + (i % 70);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, sz, sz);
  }

  // Polished tire-wear grooves with glossy specular reflections
  for (const center of [0.22, 0.42, 0.78]) {
    const g = cctx.createLinearGradient(size * (center - 0.1), 0, size * (center + 0.1), 0);
    g.addColorStop(0, 'rgba(8,10,14,0)');
    g.addColorStop(0.5, 'rgba(8,10,14,0.32)');
    g.addColorStop(1, 'rgba(8,10,14,0)');
    cctx.fillStyle = g;
    cctx.fillRect(size * (center - 0.1), 0, size * 0.2, size);

    const rg = rctx.createLinearGradient(size * (center - 0.08), 0, size * (center + 0.08), 0);
    rg.addColorStop(0, 'rgba(70,70,70,0)');
    rg.addColorStop(0.5, 'rgba(55,55,55,0.75)');
    rg.addColorStop(1, 'rgba(70,70,70,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(size * (center - 0.08), 0, size * 0.16, size);
  }

  if (isWet) {
    for (let p = 0; p < 28; p++) {
      const px = (p * 193) % size;
      const py = (p * 317) % size;
      const rad = 45 + (p % 5) * 24;
      const g = rctx.createRadialGradient(px, py, 4, px, py, rad);
      g.addColorStop(0, 'rgba(6,6,6,0.96)');
      g.addColorStop(1, 'rgba(55,55,55,0)');
      rctx.fillStyle = g;
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  // Crisp outer edge shoulder lines
  cctx.fillStyle = '#e2e8f0';
  cctx.fillRect(18, 0, 14, size);
  cctx.fillRect(size - 32, 0, 14, size);

  // Diagonal chevron hatched safety median strip (signature street-circuit look)
  const medLeft = size * 0.56;
  const medWidth = size * 0.1;
  cctx.save();
  cctx.beginPath();
  cctx.rect(medLeft, 0, medWidth, size);
  cctx.clip();
  cctx.fillStyle = '#1d232c';
  cctx.fillRect(medLeft, 0, medWidth, size);
  cctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  for (let y = -128; y < size + 128; y += 96) {
    cctx.beginPath();
    cctx.moveTo(medLeft, y);
    cctx.lineTo(medLeft + medWidth, y + 48);
    cctx.lineTo(medLeft + medWidth, y + 84);
    cctx.lineTo(medLeft, y + 36);
    cctx.closePath();
    cctx.fill();
  }
  cctx.restore();
  cctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
  cctx.fillRect(medLeft - 4, 0, 6, size);
  cctx.fillRect(medLeft + medWidth - 2, 0, 6, size);

  // Dashed lane dividers on left & right lanes
  cctx.fillStyle = 'rgba(241, 245, 249, 0.76)';
  for (let y = 24; y < size; y += 128) {
    cctx.fillRect(size * 0.28 - 5, y, 10, 68);
    cctx.fillRect(size * 0.83 - 5, y, 10, 68);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 52);
  configureColorTexture(map, maxAnisotropy);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 52);
  roughnessMap.anisotropy = maxAnisotropy;
  roughnessMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 52);
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.needsUpdate = true;

  return { map, roughnessMap, bumpMap };
}

export function createCarbonWeaveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0d1016';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? '#1a202c' : '#090b10';
      ctx.fillRect(x, y, 7, 7);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return configureColorTexture(tex, maxAnisotropy);
}

export function createBrakeDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, size, size);

  const cx = 128;
  const cy = 128;
  for (let r = 46; r < 116; r += 16) {
    ctx.strokeStyle = 'rgba(30,41,59,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let a = 0; a < 18; a++) {
      const ang = (a / 18) * Math.PI * 2 + r * 0.04;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

/**
 * MP4-X Signature Tire Sidewall & Aero Wheel Cover Texture:
 * Outer black rubber with P-ZERO yellow curved markings, thin cyan inner ring,
 * and glossy black aero cover with carbon spoke cutouts.
 */
export function createMP4XWheelSidewallTexture(
  rimColor: string,
  useAeroDisc: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = 256;
  const cy = 256;

  // Clean black rubber tire base (matches reference ADVAN Supra)
  ctx.fillStyle = '#111318';
  ctx.fillRect(0, 0, size, size);

  // Subtle tire shoulder rib
  ctx.strokeStyle = '#1a1e26';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#191d25';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.stroke();

  // Bright polished silver/machined outer wheel barrel lip
  ctx.strokeStyle = useAeroDisc ? '#38bdf8' : '#e2e8f0';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 173, 0, Math.PI * 2);
  ctx.stroke();

  if (useAeroDisc) {
    ctx.fillStyle = '#0b0e14';
    ctx.beginPath();
    ctx.arc(cx, cy, 166, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#181e29';
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.roundRect(48, -14, 92, 28, 12);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Dark recessed brake rotor cavity behind open 5-spoke Advan GT spokes
    ctx.fillStyle = '#191e26';
    ctx.beginPath();
    ctx.arc(cx, cy, 166, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright rim flange
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 160, 0, Math.PI * 2);
    ctx.stroke();

    // 5 Clean Tapered Advan GT Racing Spokes
    const spokeColor = rimColor === '#0f172a' ? '#f1f5f9' : rimColor;
    ctx.fillStyle = spokeColor;
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(-16, 28);
      ctx.lineTo(16, 28);
      ctx.lineTo(11, 160);
      ctx.lineTo(-11, 160);
      ctx.closePath();
      ctx.fill();

      // Subtle machined spoke edge highlight
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Center-lock / 5-lug silver motorsport hub
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createKidneyGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle honeycomb backing
  ctx.strokeStyle = '#181e29';
  ctx.lineWidth = 2;
  for (let y = 0; y < 128; y += 12) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Vertical double-slat GT3 kidney ribs
  ctx.fillStyle = '#1e293b';
  for (let x = 16; x < 248; x += 26) {
    ctx.fillRect(x, 6, 7, 116);
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 2, 6, 2, 116);
    ctx.fillStyle = '#1e293b';
  }

  // Outer silver/chrome trim frame
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createWindshieldBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 114, 512, 10);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 48px "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOKOHAMA', 256, 58);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createSupraSideLiveryTexture(
  primary: string,
  secondary: string,
  sticker: string,
  maxAnisotropy: number,
  mirrored = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 1024, 512);

  if (mirrored) {
    ctx.save();
    ctx.translate(1024, 0);
    ctx.scale(-1, 1);
  }

  // Rear quarter bold ADVAN diagonal Red/Black slash stripes (x = 580..1024 is rear, x = 0..240 is front)
  ctx.fillStyle = secondary;
  const stripes: Array<[number, number, number]> = [
    [590, 520, 42],
    [655, 585, 38],
    [715, 645, 58],
    [795, 725, 220],
  ];
  for (const [bx, tx, w] of stripes) {
    ctx.beginPath();
    ctx.moveTo(bx, 512);
    ctx.lineTo(tx, 0);
    ctx.lineTo(tx + w, 0);
    ctx.lineTo(bx + w, 512);
    ctx.closePath();
    ctx.fill();
  }

  // Front lower nose & bumper edge in ADVAN Red
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(145, 285);
  ctx.lineTo(185, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();

  // YOKOHAMA decal over front fender
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 32px "Exo 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('YOKOHAMA', 120, 220);

  // Stacked door sponsor badges behind front wheel (GR, HKS, BRIDE)
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(285, 290, 32, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px "Exo 2", sans-serif';
  ctx.fillText('GR', 289, 302);

  ctx.font = '800 17px "Exo 2", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('MAX ORIDO', 285, 338);
  ctx.fillText('HKS', 285, 366);
  ctx.fillText('BRIDE', 285, 394);
  ctx.fillText('ADVAN GT', 285, 422);

  // Bold iconic lower door ADVAN lettering (un-mirrored text so it reads cleanly on both sides!)
  if (mirrored) {
    ctx.restore();
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 112px "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((sticker || 'ADVAN').slice(0, 10), mirrored ? 485 : 540, 428);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createSupraHoodTexture(
  primary: string,
  secondary: string,
  sticker: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 512);

  // Red front nose hood cap (top of canvas corresponds to front nose)
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(512, 0);
  ctx.lineTo(512, 148);
  ctx.quadraticCurveTo(256, 178, 0, 148);
  ctx.closePath();
  ctx.fill();

  // Diagonal ADVAN red slash across hood
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(270, 290);
  ctx.lineTo(445, 290);
  ctx.lineTo(395, 445);
  ctx.lineTo(220, 445);
  ctx.closePath();
  ctx.fill();

  // GR square badge + MAX ORIDO + ADVAN hood decal
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(216, 172, 80, 34);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(256, 172, 40, 34);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 22px "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('G', 236, 190);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('R', 276, 190);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px "Exo 2", sans-serif';
  ctx.fillText('MAX ORIDO', 256, 240);

  ctx.save();
  ctx.translate(256, 365);
  ctx.rotate(-0.18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 68px "Exo 2", sans-serif';
  ctx.fillText((sticker || 'ADVAN').slice(0, 10), 0, 0);
  ctx.restore();

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createRearWingTexture(
  sticker: string,
  secondaryColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = secondaryColor;
  ctx.fillRect(0, 0, 512, 10);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'italic 900 54px "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((sticker || 'ARJAWINANGUN').slice(0, 12), 256, 68);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createGantryBannerTexture(maxAnisotropy: number, trackName: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 0);
  grad.addColorStop(0, '#090d16');
  grad.addColorStop(0.5, '#172033');
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 56px "Exo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Arjawinangun Racing Pro', 512, 102);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(trackName, 512, 174);

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createCurbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, i * 64, 128, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 75);
  return configureColorTexture(tex, maxAnisotropy);
}

export function createStartGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181c23';
  ctx.fillRect(0, 0, 512, 256);

  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const rh = 64 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(c * cw, 96 + r * rh, cw, rh);
    }
  }
  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.52)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createCarLiveryTexture(
  customization: VehicleCustomization,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const primary = customization.bodyColor;
  const secondary = customization.secondaryColor;
  const livery: LiveryPattern = customization.livery;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle metallic paint flake sheen
  for (let i = 0; i < 1800; i++) {
    const fx = (i * 73) % 512;
    const fy = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(fx, fy, 2, 2);
  }

  if (livery === 'advan-supra') {
    // Gloss Black + Red ADVAN diagonal accent base for molded shell parts
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(130, 0);
    ctx.lineTo(190, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  } else if (livery === 'gt3-motorsport') {
    // BMW M6 GT3 inspired royal-blue base with diagonal white/light-blue racing bands & sponsor plaques
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.lineTo(512, 20);
    ctx.lineTo(512, 115);
    ctx.lineTo(0, 215);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = secondary;
    ctx.fillRect(218, 0, 26, 512);
    ctx.fillRect(268, 0, 26, 512);

    // Subtle M-motorsport crimson accent pinstripe
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(246, 0, 10, 512);

    // Lower yellow endurance sponsor accent bar (Dunlop style)
    ctx.fillStyle = '#facc15';
    ctx.fillRect(24, 428, 130, 28);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'italic 800 18px "Exo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DUNLOP', 89, 442);
  } else if (livery === 'mp4x-concept') {
    // Sleek crimson-red aerodynamic nose & spine pinstripes + crisp white sponsor decals
    ctx.fillStyle = secondary;
    ctx.fillRect(236, 0, 40, 512);
    ctx.fillStyle = primary;
    ctx.fillRect(244, 0, 24, 512);

    // Subtle carbon weave panels
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  } else if (livery === 'racing-stripes') {
    ctx.fillStyle = secondary;
    ctx.fillRect(216, 0, 30, 512);
    ctx.fillRect(266, 0, 30, 512);
  } else if (livery === 'dual-tone') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 220);
    ctx.lineTo(512, 110);
    ctx.lineTo(512, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
  } else if (livery === 'carbon-hood') {
    ctx.fillStyle = '#181b22';
    ctx.fillRect(100, 280, 312, 232);
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    for (let y = 280; y < 512; y += 8) {
      ctx.beginPath();
      ctx.moveTo(100, y);
      ctx.lineTo(412, y);
      ctx.stroke();
    }
  } else if (livery === 'apex-gp') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, 140);
    ctx.lineTo(512, 40);
    ctx.lineTo(512, 190);
    ctx.lineTo(0, 290);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 380, 512, 132);
  } else if (livery === 'neon-circuit') {
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 8;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.beginPath();
    ctx.moveTo(0, 256);
    ctx.lineTo(180, 256);
    ctx.lineTo(256, 180);
    ctx.lineTo(332, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  }

  if (customization.sticker) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(146, 360, 220, 44);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic 800 26px "Exo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(customization.sticker.slice(0, 12), 256, 382);
  }

  if (customization.racingNumber) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 900 44px "Exo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(customization.racingNumber.slice(0, 2), 256, 255);
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createBuildingFacadeTexture(maxAnisotropy: number, isNight: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark glass interior cavity behind white organic ribs & green terraces
  ctx.fillStyle = isNight ? '#111a26' : '#1e2c36';
  ctx.fillRect(0, 0, 512, 512);

  // Horizontal curved white architectural floor slabs + vertical structural mullions
  const floors = 14;
  const floorH = 512 / floors;
  for (let r = 0; r < floors; r++) {
    const y = r * floorH;
    // Recessed glass windows with subtle warm interior glow at night
    for (let c = 0; c < 12; c++) {
      const lit = ((r * 13 + c * 7) % 5) > 1;
      ctx.fillStyle = isNight
        ? lit ? ((r + c) % 3 === 0 ? '#fde68a' : '#7dd3fc') : '#131d29'
        : lit ? '#93c5fd' : '#334155';
      ctx.fillRect(8 + c * 42, y + 6, 32, floorH * 0.48);
    }

    // Lush hanging green terrace foliage along each balcony
    for (let g = 0; g < 22; g++) {
      const gx = (g * 24 + (r % 2) * 11) % 512;
      const rad = 10 + ((r + g) % 4) * 4;
      ctx.fillStyle = (r + g) % 3 === 0 ? '#4d7c0f' : (r + g) % 2 === 0 ? '#65a30d' : '#15803d';
      ctx.beginPath();
      ctx.arc(gx, y + floorH * 0.62, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pearl-white sculpted floor ribbon
    ctx.fillStyle = isNight ? '#cbd5e1' : '#f1f5f9';
    ctx.fillRect(0, y + floorH * 0.72, 512, floorH * 0.28);
  }

  // Vertical white structural fins
  ctx.fillStyle = isNight ? '#cbd5e1' : '#f8fafc';
  for (let c = 0; c < 6; c++) {
    ctx.fillRect(c * 96, 0, 10, 512);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return configureColorTexture(tex, maxAnisotropy);
}

export function createShowroomFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f131b';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return configureColorTexture(tex, maxAnisotropy);
}

export function createMosqueDomeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  // Iconic green & white chevron/diamond mosaic pattern from Masjid Jami' Fadlullah
  const cols = 16;
  const rows = 8;
  const cw = 512 / cols;
  const rh = 256 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cw;
      const y = r * rh;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15803d' : '#f1f5f9';
      ctx.beginPath();
      ctx.moveTo(x + cw * 0.5, y);
      ctx.lineTo(x + cw, y + rh * 0.5);
      ctx.lineTo(x + cw * 0.5, y + rh);
      ctx.lineTo(x, y + rh * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#0f5132';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return configureColorTexture(tex, maxAnisotropy);
}

export function createClayRoofTexture(maxAnisotropy: number, baseHex = '#6d3623'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y, 256, 3);
    for (let x = (y / 16) % 2 === 0 ? 0 : 12; x < 256; x += 24) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 2, y + 4, 18, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.fillRect(x, y + 3, 2, 13);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return configureColorTexture(tex, maxAnisotropy);
}

export function createLandmarkSignTexture(
  bgColor: string,
  textColor: string,
  line1: string,
  line2: string,
  maxAnisotropy: number,
  stripeColor?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 192);

  if (stripeColor) {
    ctx.fillStyle = stripeColor;
    ctx.fillRect(0, 0, 512, 16);
    ctx.fillRect(0, 176, 512, 16);
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 184);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 42px "Exo 2", sans-serif';
  ctx.fillText(line1, 256, line2 ? 72 : 96);

  if (line2) {
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(line2, 256, 130);
  }

  return configureColorTexture(new THREE.CanvasTexture(canvas), maxAnisotropy);
}

export function createSandTexture(maxAnisotropy: number, isNight: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isNight ? '#5c4e3b' : '#cfb07a';
  ctx.fillRect(0, 0, size, size);

  // Wind-swept sand ripple bands
  for (let y = 0; y < size; y += 8) {
    ctx.fillStyle = (y / 8) % 2 === 0
      ? (isNight ? 'rgba(255,245,220,0.04)' : 'rgba(255,248,230,0.12)')
      : 'rgba(60,42,20,0.06)';
    ctx.fillRect(0, y, size, 4);
  }

  // Fine mineral sand grains & pebbles
  for (let i = 0; i < 9000; i++) {
    const x = (((Math.sin(i * 19.13) * 43758.54) % 1 + 1) % 1) * size;
    const y = (((Math.cos(i * 91.71) * 24634.63) % 1 + 1) % 1) * size;
    const light = i % 3 === 0;
    ctx.fillStyle = light
      ? (isNight ? 'rgba(215,190,150,0.14)' : 'rgba(250,238,210,0.28)')
      : (isNight ? 'rgba(35,26,18,0.22)' : 'rgba(120,90,50,0.18)');
    ctx.fillRect(x, y, i % 7 === 0 ? 3 : 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 95);
  return configureColorTexture(tex, maxAnisotropy);
}


