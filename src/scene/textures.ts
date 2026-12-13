import * as THREE from 'three';
import {
  ATLAS_CROP_REGIONS,
  CrtScreenState,
  DEFAULT_CRT_SCREEN_STATE,
  DISK_CARTRIDGES,
  PatinaPreset,
  PortfolioChapterCode,
} from '../model/dimensions';
import { PORTFOLIO_WORKS } from '../model/portfolioWorks';

/** Deterministic mulberry32 PRNG so procedural weathering & grain are reproducible */
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isColor: boolean,
  repeat?: [number, number],
): THREE.CanvasTexture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export interface AbsTextureSet {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  weatheredPanel: THREE.CanvasTexture;
}

export interface SteelTextureSet {
  color: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
}

export interface AtlasTextureOverrides {
  abs: AbsTextureSet;
  steel: SteelTextureSet;
  keyAlphaColor: THREE.CanvasTexture;
  keyModColor: THREE.CanvasTexture;
  dispose: () => void;
}

export interface ProceduralTexturePack {
  absColor: THREE.CanvasTexture;
  absBump: THREE.CanvasTexture;
  absNormal: THREE.CanvasTexture;
  absRoughness: THREE.CanvasTexture;
  absWeatheredPanel: THREE.CanvasTexture;
  steelColor: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  steelNormal: THREE.CanvasTexture;
  keyLegendsAtlas: THREE.CanvasTexture;
  crtScreen: THREE.CanvasTexture;
  crtScanlines: THREE.CanvasTexture;
  ledGlowHalo: THREE.CanvasTexture;
  ibmFrontLogo: THREE.CanvasTexture;
  monitorTopLeftLabel: THREE.CanvasTexture;
  monitorBottomPlaque: THREE.CanvasTexture;
  desktopPromptStrip: THREE.CanvasTexture;
  desktopRightHeader: THREE.CanvasTexture;
  desktopLedLegend: THREE.CanvasTexture;
  keyboardRightLabel: THREE.CanvasTexture;
  rearIbmSpecSticker: THREE.CanvasTexture;
  rearWarningFccSticker: THREE.CanvasTexture;
  rearBarcodeVertical: THREE.CanvasTexture;
  diskFrontLeftLabel: THREE.CanvasTexture;
  diskLaunchPlaque: THREE.CanvasTexture;
  diskSideLabel: THREE.CanvasTexture;
  diskBackSticker: THREE.CanvasTexture;
  diskPortLabel: THREE.CanvasTexture;
  diskControlStrip: THREE.CanvasTexture;
  diskControlStripUpper: THREE.CanvasTexture;
  diskMidTierBadge: THREE.CanvasTexture;
  diskSpineTextures: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  blueprintFloorGrid: THREE.CanvasTexture;
  updateCrtScreen: (state: CrtScreenState) => void;
  dispose: () => void;
}

export type SpineVerticalTokenKind = 'cjk' | 'ascii' | 'dot' | 'amp';

export interface SpineVerticalToken {
  text: string;
  kind: SpineVerticalTokenKind;
  weight: number;
}

/**
 * Splits a mixed CJK / English / numeric cartridge title into upright vertical tokens:
 * - Individual CJK characters / circled numerals stack top-to-bottom (weight 1.0)
 * - Consecutive ASCII alphanumeric runs stay upright horizontally (tate-chū-yoko, weight 0.78)
 * - Middle dots (`·`) and ampersands (`&`) become compact editorial separators
 */
export function tokenizeSpineVerticalTitle(title: string): SpineVerticalToken[] {
  const tokens: SpineVerticalToken[] = [];
  const pattern = /\s+|([A-Za-z0-9]+)|([·•])|(&)|(.)/gu;
  for (const match of title.matchAll(pattern)) {
    const [, ascii, dot, amp, single] = match;
    if (ascii) {
      tokens.push({ text: ascii, kind: 'ascii', weight: 0.78 });
    } else if (dot) {
      tokens.push({ text: '·', kind: 'dot', weight: 0.46 });
    } else if (amp) {
      tokens.push({ text: '&', kind: 'amp', weight: 0.68 });
    } else if (single) {
      tokens.push({ text: single, kind: 'cjk', weight: 1.0 });
    }
  }
  return tokens;
}

/**
 * Converts a grayscale height ImageData into a crisp tangent-space RGB Normal Map
 * using finite differences so beveled ABS stipple and brushed steel catch specular light cleanly.
 */
function heightDataToNormalTexture(
  srcData: ImageData,
  width: number,
  height: number,
  strength: number,
  maxAnisotropy: number,
  repeat: [number, number],
): THREE.CanvasTexture {
  const normalCanvas = makeCanvas(width, height);
  const out = normalCanvas.ctx.createImageData(width, height);
  const outData = out.data;
  const src = srcData.data;
  const scale = strength / 255;

  for (let y = 0; y < height; y++) {
    const ym1 = (y === 0 ? height - 1 : y - 1) * width;
    const y0 = y * width;
    const yp1 = (y === height - 1 ? 0 : y + 1) * width;

    for (let x = 0; x < width; x++) {
      const xm1 = x === 0 ? width - 1 : x - 1;
      const xp1 = x === width - 1 ? 0 : x + 1;

      const tl = src[(ym1 + xm1) << 2];
      const t = src[(ym1 + x) << 2];
      const tr = src[(ym1 + xp1) << 2];
      const l = src[(y0 + xm1) << 2];
      const r = src[(y0 + xp1) << 2];
      const bl = src[(yp1 + xm1) << 2];
      const b = src[(yp1 + x) << 2];
      const br = src[(yp1 + xp1) << 2];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * scale;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * scale;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);

      const idx = (y0 + x) << 2;
      outData[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      outData[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      outData[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      outData[idx + 3] = 255;
    }
  }

  normalCanvas.ctx.putImageData(out, 0, 0);
  return configureTexture(new THREE.CanvasTexture(normalCanvas.canvas), maxAnisotropy, false, repeat);
}

/**
 * Generates the aged ABS beige plastic color, bump (micro-stipple), and roughness maps.
 */
export function buildAbsPlasticTextures(
  patina: PatinaPreset,
  maxAnisotropy: number,
): AbsTextureSet {
  const size = 256;
  const rng = createRng(198501);

  const basePalette =
    patina === 'mint1985'
      ? { r: 235, g: 224, b: 202, stain: 0.08, scuffs: 12, roughBase: 112 }
      : patina === 'heavyWear'
        ? { r: 215, g: 192, b: 151, stain: 0.34, scuffs: 65, roughBase: 145 }
        : { r: 226, g: 208, b: 174, stain: 0.2, scuffs: 32, roughBase: 128 };

  // 1. Albedo Canvas
  const cCol = makeCanvas(size, size);
  cCol.ctx.fillStyle = `rgb(${basePalette.r}, ${basePalette.g}, ${basePalette.b})`;
  cCol.ctx.fillRect(0, 0, size, size);

  // Broad warm UV yellowing clouds
  for (let i = 0; i < 42; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rad = 50 + rng() * 140;
    const g = cCol.ctx.createRadialGradient(x, y, 4, x, y, rad);
    const warm = rng() > 0.35;
    g.addColorStop(
      0,
      warm
        ? `rgba(176, 146, 98, ${basePalette.stain * 0.22})`
        : `rgba(248, 240, 224, ${basePalette.stain * 0.16})`,
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCol.ctx.fillStyle = g;
    cCol.ctx.fillRect(0, 0, size, size);
  }

  // Fine molded plastic grain specks
  const imgData = cCol.ctx.getImageData(0, 0, size, size);
  const bumpCanvas = makeCanvas(size, size);
  const bumpData = bumpCanvas.ctx.createImageData(size, size);
  const roughCanvas = makeCanvas(size, size);
  const roughData = roughCanvas.ctx.createImageData(size, size);

  for (let i = 0; i < size * size; i++) {
    const n1 = (rng() - 0.5) * 2;
    const n2 = (rng() - 0.5) * 2;
    const grain = Math.round(n1 * 5.5);

    const idx = i * 4;
    imgData.data[idx] = Math.max(0, Math.min(255, imgData.data[idx] + grain));
    imgData.data[idx + 1] = Math.max(0, Math.min(255, imgData.data[idx + 1] + grain));
    imgData.data[idx + 2] = Math.max(0, Math.min(255, imgData.data[idx + 2] + grain));

    // Fine pebble stipple bump
    const bVal = Math.max(0, Math.min(255, Math.round(128 + n1 * 48 + n2 * 18)));
    bumpData.data[idx] = bVal;
    bumpData.data[idx + 1] = bVal;
    bumpData.data[idx + 2] = bVal;
    bumpData.data[idx + 3] = 255;

    // Micro roughness variation
    const rVal = Math.max(
      65,
      Math.min(230, Math.round(basePalette.roughBase + n2 * 24)),
    );
    roughData.data[idx] = rVal;
    roughData.data[idx + 1] = rVal;
    roughData.data[idx + 2] = rVal;
    roughData.data[idx + 3] = 255;
  }

  cCol.ctx.putImageData(imgData, 0, 0);
  bumpCanvas.ctx.putImageData(bumpData, 0, 0);
  roughCanvas.ctx.putImageData(roughData, 0, 0);

  // Subtle retro scuffs / hairline grime marks matching reference Side & Back views
  for (let i = 0; i < basePalette.scuffs; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const len = 8 + rng() * 28;
    const ang = rng() * Math.PI * 2;
    const ex = sx + Math.cos(ang) * len;
    const ey = sy + Math.sin(ang) * len;

    cCol.ctx.strokeStyle = `rgba(92, 74, 52, ${0.08 + rng() * 0.14})`;
    cCol.ctx.lineWidth = 0.8 + rng() * 1.6;
    cCol.ctx.beginPath();
    cCol.ctx.moveTo(sx, sy);
    cCol.ctx.lineTo(ex, ey);
    cCol.ctx.stroke();

    roughCanvas.ctx.strokeStyle = `rgba(210, 210, 210, 0.35)`;
    roughCanvas.ctx.lineWidth = 1.4;
    roughCanvas.ctx.beginPath();
    roughCanvas.ctx.moveTo(sx, sy);
    roughCanvas.ctx.lineTo(ex, ey);
    roughCanvas.ctx.stroke();
  }

  // Side/Rear weathered panel variant (with heavier corner patina)
  const wCol = makeCanvas(size, size);
  wCol.ctx.drawImage(cCol.canvas, 0, 0);
  const edgeGrad = wCol.ctx.createRadialGradient(size / 2, size / 2, size * 0.25, size / 2, size / 2, size * 0.68);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, `rgba(96, 75, 48, ${basePalette.stain * 0.38})`);
  wCol.ctx.fillStyle = edgeGrad;
  wCol.ctx.fillRect(0, 0, size, size);

  const absNormal = heightDataToNormalTexture(bumpData, size, size, 2.2, maxAnisotropy, [3, 3]);

  return {
    color: configureTexture(new THREE.CanvasTexture(cCol.canvas), maxAnisotropy, true, [2, 2]),
    bump: configureTexture(new THREE.CanvasTexture(bumpCanvas.canvas), maxAnisotropy, false, [3, 3]),
    normal: absNormal,
    roughness: configureTexture(new THREE.CanvasTexture(roughCanvas.canvas), maxAnisotropy, false, [2, 2]),
    weatheredPanel: configureTexture(new THREE.CanvasTexture(wCol.canvas), maxAnisotropy, true, [1, 1]),
  };
}

/**
 * Generates galvanized / brushed stamped sheet metal textures for the rear desktop I/O bulkhead.
 */
export function buildGalvanizedSteelTextures(maxAnisotropy: number): SteelTextureSet {
  const size = 256;
  const rng = createRng(88421);
  const cCol = makeCanvas(size, size);
  const cBump = makeCanvas(size, size);

  cCol.ctx.fillStyle = '#AEB3B4';
  cCol.ctx.fillRect(0, 0, size, size);
  cBump.ctx.fillStyle = '#808080';
  cBump.ctx.fillRect(0, 0, size, size);

  // Fine horizontal brushed lines
  for (let y = 0; y < size; y += 1) {
    const v = Math.round((rng() - 0.5) * 16);
    cCol.ctx.fillStyle = `rgba(${172 + v}, ${176 + v}, ${177 + v}, 0.45)`;
    cCol.ctx.fillRect(0, y, size, 1);

    const bv = 128 + v * 2;
    cBump.ctx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    cBump.ctx.fillRect(0, y, size, 1);
  }

  // Subtle galvanized spangle mottling
  for (let i = 0; i < 180; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 8 + rng() * 26;
    const h = 4 + rng() * 14;
    const bright = rng() > 0.5 ? 205 : 142;
    cCol.ctx.fillStyle = `rgba(${bright}, ${bright + 2}, ${bright + 3}, 0.14)`;
    cCol.ctx.fillRect(x, y, w, h);
  }

  const steelBumpData = cBump.ctx.getImageData(0, 0, size, size);
  const steelNormal = heightDataToNormalTexture(steelBumpData, size, size, 2.4, maxAnisotropy, [1, 1]);

  return {
    color: configureTexture(new THREE.CanvasTexture(cCol.canvas), maxAnisotropy, true, [1, 1]),
    bump: configureTexture(new THREE.CanvasTexture(cBump.canvas), maxAnisotropy, false, [1, 1]),
    normal: steelNormal,
  };
}

/**
 * Helper to draw a seamless 2x2 mirrored tile from a cropped region of an HTMLImageElement,
 * eliminating hard UV border seams across beveled 3D surfaces.
 */
function drawMirroredAtlasTile(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  region: { x: number; y: number; w: number; h: number },
  size: number,
) {
  const sx = region.x * img.width;
  const sy = region.y * img.height;
  const sw = region.w * img.width;
  const sh = region.h * img.height;
  const half = size / 2;

  const quadrants: [number, number, number, number][] = [
    [0, 0, 1, 1],
    [size, 0, -1, 1],
    [0, size, 1, -1],
    [size, size, -1, -1],
  ];

  for (const [tx, ty, scX, scY] of quadrants) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(scX, scY);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, half, half);
    ctx.restore();
  }
}

/**
 * Extracts real photographic weathered PBR maps from the user's uploaded texture atlas
 * (/assets/aistudio/image_51dec137.png), generating matched Albedo, Bump, Roughness,
 * Galvanized Steel, and Keycap surfaces with zero AI-garbled typography.
 */
export function buildAtlasTextureOverrides(
  img: HTMLImageElement,
  patina: PatinaPreset,
  maxAnisotropy: number,
): AtlasTextureOverrides {
  const size = 512;

  // 1. Primary ABS Aged Plastic Albedo from atlas clean chassis surface
  const absCol = makeCanvas(size, size);
  drawMirroredAtlasTile(absCol.ctx, img, ATLAS_CROP_REGIONS.absChassisClean, size);

  // Patina grade adjustment (subtle bright lift for mint, warm grime multiply for heavyWear)
  if (patina === 'mint1985') {
    absCol.ctx.fillStyle = 'rgba(255, 252, 245, 0.24)';
    absCol.ctx.fillRect(0, 0, size, size);
  } else if (patina === 'heavyWear') {
    absCol.ctx.fillStyle = 'rgba(138, 108, 64, 0.20)';
    absCol.ctx.globalCompositeOperation = 'multiply';
    absCol.ctx.fillRect(0, 0, size, size);
    absCol.ctx.globalCompositeOperation = 'source-over';
  }

  // 2. Weathered Side/Shell Panel Texture blending authentic patina from atlas side panel
  const weatheredCol = makeCanvas(size, size);
  drawMirroredAtlasTile(weatheredCol.ctx, img, ATLAS_CROP_REGIONS.absSideWeathered, size);

  // Break up any residual mirror symmetry with subtle non-repeating warm patina mottling
  const mottleRng = createRng(198551);
  for (const targetCtx of [absCol.ctx, weatheredCol.ctx]) {
    for (let i = 0; i < 24; i++) {
      const mx = mottleRng() * size;
      const my = mottleRng() * size;
      const mr = 45 + mottleRng() * 110;
      const grad = targetCtx.createRadialGradient(mx, my, 4, mx, my, mr);
      const warm = mottleRng() > 0.4;
      grad.addColorStop(
        0,
        warm ? 'rgba(170, 142, 92, 0.075)' : 'rgba(248, 239, 222, 0.065)',
      );
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, size, size);
    }
  }

  if (patina === 'mint1985') {
    weatheredCol.ctx.fillStyle = 'rgba(255, 252, 246, 0.34)';
    weatheredCol.ctx.fillRect(0, 0, size, size);
  } else if (patina === 'heavyWear') {
    weatheredCol.ctx.fillStyle = 'rgba(132, 102, 58, 0.22)';
    weatheredCol.ctx.globalCompositeOperation = 'multiply';
    weatheredCol.ctx.fillRect(0, 0, size, size);
    weatheredCol.ctx.globalCompositeOperation = 'source-over';
  }

  // 3. Derive Bump & Roughness maps directly from pixel luminance + micro-grain
  const srcPixels = absCol.ctx.getImageData(0, 0, size, size);
  const bumpCanvas = makeCanvas(size, size);
  const bumpData = bumpCanvas.ctx.createImageData(size, size);
  const roughCanvas = makeCanvas(size, size);
  const roughData = roughCanvas.ctx.createImageData(size, size);
  const rng = createRng(5137);

  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const lum =
      0.299 * srcPixels.data[idx] +
      0.587 * srcPixels.data[idx + 1] +
      0.114 * srcPixels.data[idx + 2];
    const micro = (rng() - 0.5) * 44;

    // Darker grime areas are slightly rougher and subtly recessed
    const grimeFactor = Math.max(0, Math.min(1, (215 - lum) / 85));
    const bVal = Math.max(0, Math.min(255, Math.round(128 + micro - grimeFactor * 18)));
    bumpData.data[idx] = bVal;
    bumpData.data[idx + 1] = bVal;
    bumpData.data[idx + 2] = bVal;
    bumpData.data[idx + 3] = 255;

    const baseRough = patina === 'mint1985' ? 115 : patina === 'heavyWear' ? 148 : 130;
    const rVal = Math.max(
      70,
      Math.min(242, Math.round(baseRough + grimeFactor * 68 + (rng() - 0.5) * 18)),
    );
    roughData.data[idx] = rVal;
    roughData.data[idx + 1] = rVal;
    roughData.data[idx + 2] = rVal;
    roughData.data[idx + 3] = 255;
  }
  bumpCanvas.ctx.putImageData(bumpData, 0, 0);
  roughCanvas.ctx.putImageData(roughData, 0, 0);

  // 4. Galvanized Steel Rear Bulkhead sampled from atlas rear plate
  const steelCol = makeCanvas(size, size);
  drawMirroredAtlasTile(steelCol.ctx, img, ATLAS_CROP_REGIONS.steelRearSample, size);
  // Lift sampled steel tone slightly toward bright brushed zinc-steel while keeping fine grain
  steelCol.ctx.fillStyle = 'rgba(225, 230, 236, 0.28)';
  steelCol.ctx.fillRect(0, 0, size, size);
  const steelSrc = steelCol.ctx.getImageData(0, 0, size, size);
  const steelBump = makeCanvas(size, size);
  const steelBumpData = steelBump.ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    const lum =
      0.299 * steelSrc.data[idx] +
      0.587 * steelSrc.data[idx + 1] +
      0.114 * steelSrc.data[idx + 2];
    const bv = Math.max(0, Math.min(255, Math.round(128 + (lum - 165) * 0.9 + (rng() - 0.5) * 20)));
    steelBumpData.data[idx] = bv;
    steelBumpData.data[idx + 1] = bv;
    steelBumpData.data[idx + 2] = bv;
    steelBumpData.data[idx + 3] = 255;
  }
  steelBump.ctx.putImageData(steelBumpData, 0, 0);

  // 5. Keycap Plastic Swatches from atlas keyboard
  const kAlpha = makeCanvas(256, 256);
  drawMirroredAtlasTile(kAlpha.ctx, img, ATLAS_CROP_REGIONS.keycapAlphaSample, 256);
  const kMod = makeCanvas(256, 256);
  drawMirroredAtlasTile(kMod.ctx, img, ATLAS_CROP_REGIONS.keycapModSample, 256);

  const absNormal = heightDataToNormalTexture(bumpData, size, size, 2.3, maxAnisotropy, [2, 2]);
  const steelNormal = heightDataToNormalTexture(steelBumpData, size, size, 2.5, maxAnisotropy, [2, 2]);

  const textures = {
    abs: {
      color: configureTexture(new THREE.CanvasTexture(absCol.canvas), maxAnisotropy, true, [2, 2]),
      bump: configureTexture(new THREE.CanvasTexture(bumpCanvas.canvas), maxAnisotropy, false, [2, 2]),
      normal: absNormal,
      roughness: configureTexture(new THREE.CanvasTexture(roughCanvas.canvas), maxAnisotropy, false, [2, 2]),
      weatheredPanel: configureTexture(new THREE.CanvasTexture(weatheredCol.canvas), maxAnisotropy, true, [1, 1]),
    },
    steel: {
      color: configureTexture(new THREE.CanvasTexture(steelCol.canvas), maxAnisotropy, true, [2, 2]),
      bump: configureTexture(new THREE.CanvasTexture(steelBump.canvas), maxAnisotropy, false, [2, 2]),
      normal: steelNormal,
    },
    keyAlphaColor: configureTexture(new THREE.CanvasTexture(kAlpha.canvas), maxAnisotropy, true, [1, 1]),
    keyModColor: configureTexture(new THREE.CanvasTexture(kMod.canvas), maxAnisotropy, true, [1, 1]),
    dispose: () => {
      textures.abs.color.dispose();
      textures.abs.bump.dispose();
      textures.abs.normal.dispose();
      textures.abs.roughness.dispose();
      textures.abs.weatheredPanel.dispose();
      textures.steel.color.dispose();
      textures.steel.bump.dispose();
      textures.steel.normal.dispose();
      textures.keyAlphaColor.dispose();
      textures.keyModColor.dispose();
    },
  };

  return textures;
}

/**
 * Loads an image from the local workspace path cleanly.
 */
export function loadImageAsset(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

/**
 * Builds a crisp, 100% legible retro IBM-style keycap legend grid atlas (16x6 slots = 96 key slots).
 */
export const KEYCAP_LEGEND_LIST: string[] = [
  // Row 0 Main (14 keys)
  'Esc', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Bksp',
  // Row 1 Main (14 keys)
  'Tab', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', '\\',
  // Row 2 Main (13 keys)
  'Caps', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'Enter',
  // Row 3 Main (12 keys)
  'Shift', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', 'Shift',
  // Row 4 Main (7 keys)
  'Ctrl', 'Alt', 'Fn', '', 'Alt', 'Fn', 'Ctrl',
  // Nav + Arrows (10 keys)
  'Ins', 'Hom', 'PgU', 'Del', 'End', 'PgD', '↑', '←', '↓', '→',
  // Numpad (17 keys)
  'Num', '/', '*', '-', '7', '8', '9', '+', '4', '5', '6', '+', '1', '2', '3', 'Ent', '0', '.', 'Ent',
];

function buildKeyLegendsAtlas(maxAnisotropy: number): THREE.CanvasTexture {
  const cols = 16;
  const rows = 6;
  const cellW = 96;
  const cellH = 64;
  const { canvas, ctx } = makeCanvas(cols * cellW, rows * cellH);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  KEYCAP_LEGEND_LIST.forEach((label, idx) => {
    if (!label) return;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = col * cellW;
    const cy = row * cellH;

    ctx.fillStyle = '#23201B';
    const isShort = label.length <= 2;
    ctx.font = isShort
      ? '700 28px "IBM Plex Mono", monospace'
      : '700 18px "IBM Plex Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx + 14, cy + 12);
  });

  return configureTexture(new THREE.CanvasTexture(canvas), maxAnisotropy, true);
}

/**
 * Draws the iconic horizontally-striped retro IBM-style emblem onto a 2D context.
 */
function drawStripedIbmLogo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fgColor: string,
  bgColor: string,
  text = 'IBM',
) {
  ctx.save();
  ctx.fillStyle = fgColor;
  ctx.font = `900 ${Math.round(h * 0.92)}px "IBM Plex Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1, w * 0.95);

  // Horizontal scan-stripe cuts matching the classic 8-bar retro logo
  ctx.fillStyle = bgColor;
  const stripeCount = 7;
  for (let i = 0; i < stripeCount; i++) {
    const sy = y + ((i + 0.5) / stripeCount) * h;
    ctx.fillRect(x, sy, w, Math.max(1.2, h * 0.055));
  }
  ctx.restore();
}

const CHAPTER_META: readonly {
  code: PortfolioChapterCode;
  title: string;
  en: string;
  sub: string;
  slots: string;
  pages: string;
  accent: string;
}[] = [
  {
    code: '00',
    title: 'AIGC小程序从需求到落地',
    en: 'AIGC Mini Program / Idea to Launch',
    sub: 'AI小程序 · Vibe Coding · IP/61图标/动效/周边',
    slots: 'DSK 01–04',
    pages: '/01–16',
    accent: '#B5E638',
  },
  {
    code: '01',
    title: 'AIGC视频生成',
    en: 'AIGC Video Generation',
    sub: '透明通道Alpha特效与礼物 · 竖屏AI短剧 · 电商视频',
    slots: 'DSK 05–08',
    pages: '/17–20',
    accent: '#EB6519',
  },
  {
    code: '02',
    title: 'AIGC辅助生图&应用',
    en: 'AIGC Image Gen & Edit',
    sub: '蓝鲸商枢40+页 · ZRH COFFEE VI · 展会 · 耳机详情',
    slots: 'DSK 09–16',
    pages: '/21–32',
    accent: '#7AB7B1',
  },
  {
    code: '03',
    title: '实战落地 & LORA训练',
    en: 'Practical Works & Lora Training',
    sub: '武林大会 · 蔓越莓音乐节 · 冰雪周 · 数贸会 · LoRA',
    slots: 'DSK 17–20',
    pages: '/33–40',
    accent: '#E5A93C',
  },
];

function drawThreeColorBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const seg = w / 3;
  ctx.fillStyle = '#EB6519';
  ctx.fillRect(x, y, seg + 1, h);
  ctx.fillStyle = '#E5A93C';
  ctx.fillRect(x + seg, y, seg + 1, h);
  ctx.fillStyle = '#7AB7B1';
  ctx.fillRect(x + seg * 2, y, seg, h);
}

function drawCrtOverlayEffects(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  scanAlpha: number,
  subtleMode = false,
) {
  if (scanAlpha > 0) {
    ctx.fillStyle = `rgba(0, 0, 0, ${scanAlpha})`;
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, subtleMode ? 0.8 : 1.3);
    }
  }
  if (!subtleMode) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
    for (let x = 0; x < w; x += 3) {
      ctx.fillRect(x, 0, 1, h);
    }
  }

  const vig = ctx.createRadialGradient(w / 2, h / 2, h * 0.44, w / 2, h / 2, w * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.84, subtleMode ? 'rgba(0,0,0,0.04)' : 'rgba(0,0,0,0.12)');
  vig.addColorStop(1, subtleMode ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function getActiveDiskPageUrl(state: CrtScreenState): { url: string; pageIdx: number; total: number } | null {
  if (typeof state.activeCrtPageNumber === 'number' && state.activeCrtPageNumber >= 1 && state.activeCrtPageNumber <= 42) {
    const padded = String(Math.floor(state.activeCrtPageNumber)).padStart(2, '0');
    return {
      url: `/assets/portfolio/page-${padded}.jpg`,
      pageIdx: Math.floor(state.activeCrtPageNumber) - 1,
      total: 42,
    };
  }
  if (state.activeDiskIndex === null) return null;
  const spec = DISK_CARTRIDGES[state.activeDiskIndex];
  if (!spec) return null;
  const pages = spec.previewPages.length > 0 ? spec.previewPages : [spec.previewImage];
  const fallbackIdx = Math.max(0, pages.indexOf(spec.previewImage));
  const rawIdx = typeof state.activeDiskPageIndex === 'number' ? state.activeDiskPageIndex : fallbackIdx;
  const pageIdx = Math.max(0, Math.min(pages.length - 1, rawIdx));
  return { url: pages[pageIdx], pageIdx, total: pages.length };
}

/**
 * Generates ZRH's authentic 2026 Portfolio CRT Display at native 2K (2048x1536):
 * - Idle state: ZRH VISUAL DESIGN PORTFOLIO 2026 cover + 4-chapter interactive index (PDF p.1–2)
 * - Active disk / synced HTML page state: Renders the real 240 DPI artwork page edge-to-edge with crisp legibility
 */
function drawCrtScreenToCanvas(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  state: CrtScreenState,
  previewImageCache: Map<string, HTMLImageElement>,
) {
  const w = 1024;
  const h = 768;
  const scaleX = canvas.width / w;
  const scaleY = canvas.height / h;

  ctx.save();
  ctx.scale(scaleX, scaleY);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Base deep charcoal phosphor field matching ZRH's 2026 PDF aesthetic
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 60, w * 0.5, h * 0.5, w * 0.72);
  bgGrad.addColorStop(0, '#141517');
  bgGrad.addColorStop(0.75, '#0E0F11');
  bgGrad.addColorStop(1, '#08090A');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Active Disk / Synced Page View: Display the mounted portfolio work's actual 240 DPI artwork page
  const pageInfo = getActiveDiskPageUrl(state);
  if (pageInfo) {
    const spec = state.activeDiskIndex !== null ? DISK_CARTRIDGES[state.activeDiskIndex] : null;
    const work = state.activeDiskIndex !== null ? PORTFOLIO_WORKS[state.activeDiskIndex] : null;
    const frameX = 14;
    const frameY = 28;
    const frameW = w - 28;
    const frameH = h - 56;

    const loadedImg = previewImageCache.get(pageInfo.url);
    if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
      ctx.save();
      ctx.fillStyle = '#0F1012';
      ctx.fillRect(0, 0, w, h);

        const imgAspect = loadedImg.naturalWidth / loadedImg.naturalHeight;
        const boxAspect = frameW / frameH;
        let drawW = frameW;
        let drawH = frameH;
        let drawX = frameX;
        let drawY = frameY;

        if (imgAspect > boxAspect) {
          drawH = frameW / imgAspect;
          drawY = frameY + (frameH - drawH) / 2;
        } else {
          drawW = frameH * imgAspect;
          drawX = frameX + (frameW - drawW) / 2;
        }

      ctx.drawImage(loadedImg, drawX, drawY, drawW, drawH);
      ctx.restore();
      ctx.restore();
      return;
    } else if (spec && work) {
      // Crisp fallback dossier plate while preview JPEG finishes loading
      ctx.save();
      ctx.fillStyle = '#141416';
      ctx.fillRect(frameX, frameY, frameW, frameH);
      ctx.strokeStyle = '#EB6519';
      ctx.lineWidth = 2;
      ctx.strokeRect(frameX, frameY, frameW, frameH);

      ctx.fillStyle = '#E5A93C';
      ctx.font = '800 58px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(spec.chapterCode, frameX + 42, frameY + 46);

      ctx.fillStyle = '#F5F4F0';
      ctx.font = '700 34px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(spec.title, frameX + 132, frameY + 54, frameW - 180);

      ctx.fillStyle = '#9EA6B2';
      ctx.font = '500 15px "IBM Plex Mono", monospace';
      ctx.fillText(`${work.enTitle}  ·  ${work.seriesCode}`, frameX + 132, frameY + 102, frameW - 180);

      ctx.fillStyle = 'rgba(235, 101, 25, 0.45)';
      ctx.fillRect(frameX + 42, frameY + 148, frameW - 84, 2);

      ctx.fillStyle = '#D8DCE2';
      ctx.font = '400 20px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
      const summaryLines: string[] = [];
      let line = '';
      for (const ch of work.summary) {
        const next = line + ch;
        if (ctx.measureText(next).width > frameW - 100) {
          summaryLines.push(line);
          line = ch;
        } else {
          line = next;
        }
      }
      if (line) summaryLines.push(line);
      summaryLines.slice(0, 5).forEach((ln, idx) => {
        ctx.fillText(ln, frameX + 42, frameY + 186 + idx * 36);
      });

      ctx.fillStyle = '#7AB7B1';
      ctx.font = '600 16px "IBM Plex Mono", monospace';
      ctx.fillText(`TOOLS: ${work.tools}`, frameX + 42, frameY + 420, frameW - 84);
      ctx.fillStyle = '#E5A93C';
      ctx.fillText(`DELIVERABLES: ${work.deliverables}`, frameX + 42, frameY + 458, frameW - 84);
      ctx.fillStyle = '#9EA6B2';
      ctx.fillText('LOADING HIGH-RES ARCHIVE PAGE...', frameX + 42, frameY + 540);
      ctx.restore();

      // Zero scanlines on mounted work pages — keep tiny text 100% razor-sharp
      ctx.restore();
      return;
    }
  }

  // Default Overview CRT Screen: ZRH VISUAL DESIGN PORTFOLIO 2026 Cover + 4-Chapter TOC
  ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
  for (let gx = 42; gx < w - 36; gx += 32) {
    for (let gy = 48; gy < h - 48; gy += 32) {
      ctx.fillRect(gx, gy, 2, 2);
    }
  }

  // Warm glowing amber orb echoing PDF cover page 1
  const orb = ctx.createRadialGradient(w * 0.78, h * 0.28, 12, w * 0.78, h * 0.28, 210);
  orb.addColorStop(0, 'rgba(235, 101, 25, 0.68)');
  orb.addColorStop(0.35, 'rgba(229, 134, 38, 0.28)');
  orb.addColorStop(0.75, 'rgba(180, 76, 18, 0.06)');
  orb.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);

  // Outer orange editorial frame + 3-color top stripe
  drawThreeColorBar(ctx, 28, 24, w - 56, 6);
  ctx.strokeStyle = 'rgba(235, 101, 25, 0.72)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 30, w - 56, h - 60);

  // Top Header Row
  ctx.save();
  ctx.fillStyle = '#F5F3EE';
  ctx.font = '700 18px "Plus Jakarta Sans", "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ZRH', 48, 56);
  ctx.fillStyle = '#9A9EA6';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText('VISUAL DESIGN PORTFOLIO  //  ARCHIVE SYSTEM', 102, 56);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#E5A93C';
  ctx.font = '700 14px "IBM Plex Mono", monospace';
  ctx.fillText('/01–40  ·  20 DISKS', w - 48, 56);
  ctx.restore();

  // Main Cover Title Block
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#F7F4EC';
  ctx.font = '800 68px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('ZRH', 48, 84);

  ctx.fillStyle = '#EB6519';
  ctx.font = '700 24px "Plus Jakarta Sans", "IBM Plex Mono", sans-serif';
  ctx.fillText('VISUAL DESIGN PORTFOLIO', 48, 160);

  ctx.fillStyle = '#F2EFE8';
  ctx.font = '700 24px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('作品集 / 2026', 48, 194);

  // Right-side Vibe Coding Website & Interactive Terminal Readout
  const cmdX = 528;
  const cmdY = 92;
  const cmdW = w - cmdX - 48;
  ctx.fillStyle = 'rgba(18, 20, 24, 0.84)';
  ctx.beginPath();
  ctx.roundRect(cmdX, cmdY, cmdW, 134, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229, 169, 60, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#E5A93C';
  ctx.font = '700 12px "IBM Plex Mono", monospace';
  ctx.fillText('VISUAL EXPLORER  //  ONLINE ACCESS', cmdX + 16, cmdY + 16);
  ctx.fillStyle = '#F4F1EA';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.fillText('https://zportfolio.pages.dev/', cmdX + 16, cmdY + 42);
  ctx.fillStyle = '#7AB7B1';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText('https://greenbite-lite-meal.pages.dev/', cmdX + 16, cmdY + 68);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(cmdX + 16, cmdY + 95, cmdW - 32, 1);
  ctx.fillStyle = '#B8C2CE';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.fillText(`CMD> ${state.promptText}_`, cmdX + 16, cmdY + 106, cmdW - 32);
  ctx.restore();

  // Horizontal Divider
  ctx.fillStyle = 'rgba(229, 169, 60, 0.45)';
  ctx.fillRect(48, 246, w - 96, 1.5);

  // Section label
  ctx.save();
  ctx.fillStyle = '#9EA4AE';
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('CONTENTS // 00–03 FOUR CHAPTERS  —  SELECT ANY DISK IN DISK BOX TO LAUNCH', 48, 268);
  ctx.restore();

  // 2x2 Chapter Cards (Matching PDF p.2 TOC)
  const cardGapX = 20;
  const cardGapY = 18;
  const cardW = (w - 96 - cardGapX) / 2;
  const cardH = 186;
  const startY = 286;
  const activeChapIdx = state.activeRailIdx % 4;

  CHAPTER_META.forEach((ch, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 48 + col * (cardW + cardGapX);
    const cy = startY + row * (cardH + cardGapY);
    const isActive = idx === activeChapIdx;

    ctx.save();
    ctx.fillStyle = isActive ? 'rgba(34, 24, 18, 0.94)' : 'rgba(20, 21, 24, 0.90)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cardW, cardH, 8);
    ctx.fill();
    ctx.strokeStyle = isActive ? ch.accent : 'rgba(235, 101, 25, 0.45)';
    ctx.lineWidth = isActive ? 2.4 : 1.4;
    ctx.stroke();

    // Accent strip
    ctx.fillStyle = ch.accent;
    ctx.fillRect(cx + 1, cy + 1, 6, cardH - 2);

    // Chapter numeral & disk slot range
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = ch.accent;
    ctx.font = '800 34px "IBM Plex Mono", monospace';
    ctx.fillText(ch.code, cx + 22, cy + 16);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#D8CFC0';
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText(`${ch.slots}  ·  ${ch.pages}`, cx + cardW - 18, cy + 24);

    // Chinese & English chapter titles
    ctx.textAlign = 'left';
    ctx.fillStyle = '#F5F2EB';
    ctx.font = '700 20px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(ch.title, cx + 22, cy + 64, cardW - 40);

    ctx.fillStyle = '#99A1AD';
    ctx.font = '500 12.5px "IBM Plex Mono", monospace';
    ctx.fillText(ch.en, cx + 22, cy + 96, cardW - 40);

    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(cx + 22, cy + 122, cardW - 40, 1);

    ctx.fillStyle = '#CBD1DA';
    ctx.font = '400 14px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(ch.sub, cx + 22, cy + 136, cardW - 40);
    ctx.restore();
  });

  // Bottom Status Bar inside Frame
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  ctx.fillRect(48, 692, w - 96, 1.5);
  ctx.fillStyle = '#A8B0BC';
  ctx.font = '500 13px "IBM Plex Mono", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `ZRH-OS 2026  |  KEY: ${state.lastKey}  |  ${state.floppyMounted ? 'ARCHIVE ONLINE' : 'STANDBY'}  |  ${state.turboMode ? 'TURBO ON' : state.statusText}`,
    48,
    714,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E5A93C';
  ctx.fillText('PORTFOLIO / WEB / VISUAL SYSTEM', w - 48, 714);
  ctx.restore();

  drawCrtOverlayEffects(ctx, w, h, 0.08, true);
  ctx.restore();
}

/**
 * Generates the interactive ZRH 2026 2K (2048x1536) CRT screen texture + live updater that
 * asynchronously caches & renders real 240 DPI PDF artwork pages when any disk is mounted.
 */
function buildCrtScreenTexture(
  maxAnisotropy: number,
  onAsyncRedraw?: () => void,
): {
  screen: THREE.CanvasTexture;
  scanlines: THREE.CanvasTexture;
  update: (state: CrtScreenState) => void;
} {
  const { canvas, ctx } = makeCanvas(2048, 1536);
  const previewImageCache = new Map<string, HTMLImageElement>();
  const previewImageLoading = new Set<string>();
  let latestState: CrtScreenState = { ...DEFAULT_CRT_SCREEN_STATE };

  drawCrtScreenToCanvas(canvas, ctx, latestState, previewImageCache);
  const screenTex = configureTexture(new THREE.CanvasTexture(canvas), Math.max(maxAnisotropy, 8), true);
  screenTex.minFilter = THREE.LinearMipmapLinearFilter;
  screenTex.magFilter = THREE.LinearFilter;

  const sl = makeCanvas(64, 64);
  sl.ctx.fillStyle = '#808080';
  sl.ctx.fillRect(0, 0, 64, 64);
  sl.ctx.fillStyle = '#555555';
  for (let y = 0; y < 64; y += 4) {
    sl.ctx.fillRect(0, y, 64, 1);
  }

  return {
    screen: screenTex,
    scanlines: configureTexture(new THREE.CanvasTexture(sl.canvas), maxAnisotropy, false, [1, 16]),
    update: (state: CrtScreenState) => {
      latestState = { ...state };
      drawCrtScreenToCanvas(canvas, ctx, latestState, previewImageCache);
      screenTex.needsUpdate = true;

      const pageInfo = getActiveDiskPageUrl(state);
      if (pageInfo && !previewImageCache.has(pageInfo.url) && !previewImageLoading.has(pageInfo.url)) {
        const targetUrl = pageInfo.url;
        previewImageLoading.add(targetUrl);
        loadImageAsset(targetUrl)
          .then((img) => {
            previewImageCache.set(targetUrl, img);
            previewImageLoading.delete(targetUrl);
            const currentInfo = getActiveDiskPageUrl(latestState);
            if (currentInfo && currentInfo.url === targetUrl) {
              drawCrtScreenToCanvas(canvas, ctx, latestState, previewImageCache);
              screenTex.needsUpdate = true;
              onAsyncRedraw?.();
            }
          })
          .catch(() => {
            previewImageLoading.delete(targetUrl);
          });
      }
    },
  };
}

/**
 * Generates crisp Front & Rear hardware label decals matching the 3-view blueprint.
 */
function buildHardwareDecals(maxAnisotropy: number) {
  const ibm = makeCanvas(256, 128);
  ibm.ctx.fillStyle = '#DFCCA9';
  ibm.ctx.fillRect(0, 0, 256, 128);
  ibm.ctx.strokeStyle = '#9D8A6B';
  ibm.ctx.lineWidth = 6;
  ibm.ctx.strokeRect(10, 10, 236, 108);
  drawStripedIbmLogo(ibm.ctx, 24, 18, 208, 92, '#2B2825', '#DFCCA9', 'ZRH');

  const topLeft = makeCanvas(512, 64);
  topLeft.ctx.clearRect(0, 0, 512, 64);
  topLeft.ctx.fillStyle = '#2B2825';
  topLeft.ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  topLeft.ctx.textBaseline = 'middle';
  topLeft.ctx.fillText('ZRH PORTFOLIO 2026', 12, 34);

  const plaque = makeCanvas(512, 80);
  plaque.ctx.fillStyle = '#EDE2CC';
  plaque.ctx.fillRect(0, 0, 512, 80);
  plaque.ctx.strokeStyle = '#8D7B5F';
  plaque.ctx.lineWidth = 5;
  plaque.ctx.strokeRect(4, 4, 504, 72);
  drawThreeColorBar(plaque.ctx, 10, 10, 492, 7);
  plaque.ctx.fillStyle = '#2A2724';
  plaque.ctx.font = '700 26px "IBM Plex Mono", monospace';
  plaque.ctx.textAlign = 'center';
  plaque.ctx.textBaseline = 'middle';
  plaque.ctx.fillText('VISUAL DESIGN · 2026', 256, 46);

  const promptStrip = makeCanvas(1024, 160);
  promptStrip.ctx.fillStyle = '#262320';
  promptStrip.ctx.fillRect(0, 0, 1024, 160);

  const tiles = [
    { x: 14, w: 224, bg: '#2B2824', border: '#B5E638', text: '00 APP', sub: 'VIBE CODING', fg: '#EFF5DA' },
    { x: 254, w: 238, bg: '#D9C29B', border: '#D46624', text: '01 VIDEO', sub: 'ALPHA · DRAMA', fg: '#1F1A15' },
    { x: 508, w: 252, bg: '#283033', border: '#7AB7B1', text: '02 IMG&VI', sub: 'B2B · BRAND', fg: '#E6F2F0' },
    { x: 776, w: 234, bg: '#2E261E', border: '#E5A93C', text: '03 LORA', sub: 'WORKS · 40P', fg: '#F7E7C6' },
  ];
  for (const t of tiles) {
    promptStrip.ctx.fillStyle = t.bg;
    promptStrip.ctx.fillRect(t.x, 16, t.w, 128);
    promptStrip.ctx.strokeStyle = t.border;
    promptStrip.ctx.lineWidth = 4;
    promptStrip.ctx.strokeRect(t.x + 2, 18, t.w - 4, 124);
    promptStrip.ctx.fillStyle = t.fg;
    promptStrip.ctx.font = '700 32px "IBM Plex Mono", monospace';
    promptStrip.ctx.textAlign = 'center';
    promptStrip.ctx.textBaseline = 'middle';
    promptStrip.ctx.fillText(t.text, t.x + t.w / 2, 66);
    promptStrip.ctx.font = '600 15px "IBM Plex Mono", monospace';
    promptStrip.ctx.globalAlpha = 0.78;
    promptStrip.ctx.fillText(t.sub, t.x + t.w / 2, 114);
    promptStrip.ctx.globalAlpha = 1;
  }

  const rightHdr = makeCanvas(1024, 112);
  rightHdr.ctx.fillStyle = '#1E1D1B';
  rightHdr.ctx.fillRect(0, 0, 1024, 112);
  rightHdr.ctx.strokeStyle = '#6D6252';
  rightHdr.ctx.lineWidth = 4;
  rightHdr.ctx.strokeRect(3, 3, 1018, 106);
  drawThreeColorBar(rightHdr.ctx, 8, 8, 1008, 6);
  rightHdr.ctx.fillStyle = '#E5D5B8';
  rightHdr.ctx.font = '700 33px "IBM Plex Mono", monospace';
  rightHdr.ctx.textBaseline = 'middle';
  rightHdr.ctx.fillText('ZRH PORTFOLIO', 26, 62);
  rightHdr.ctx.fillStyle = '#A99B82';
  rightHdr.ctx.font = '600 22px "IBM Plex Mono", monospace';
  rightHdr.ctx.fillText('ARCHIVE', 560, 62);
  rightHdr.ctx.fillStyle = '#F2E5CD';
  rightHdr.ctx.font = '700 30px "IBM Plex Mono", monospace';
  rightHdr.ctx.fillText('2026 / 40P', 742, 62);

  const led = makeCanvas(256, 256);
  led.ctx.fillStyle = '#DFCCA9';
  led.ctx.fillRect(0, 0, 256, 256);
  led.ctx.fillStyle = '#3B342C';
  led.ctx.font = '700 26px "IBM Plex Mono", monospace';
  led.ctx.fillText('POWER', 22, 68);
  led.ctx.fillText('DRIVE', 22, 138);
  led.ctx.fillText('TURBO', 22, 208);

  const kbLabel = makeCanvas(512, 64);
  kbLabel.ctx.clearRect(0, 0, 512, 64);
  kbLabel.ctx.fillStyle = '#363029';
  kbLabel.ctx.font = '600 23px "IBM Plex Mono", monospace';
  kbLabel.ctx.textAlign = 'right';
  kbLabel.ctx.textBaseline = 'middle';
  kbLabel.ctx.fillText('ZRH VISUAL DESIGN 2026', 498, 34);

  const rearIbm = makeCanvas(512, 420);
  rearIbm.ctx.fillStyle = '#E5D9C4';
  rearIbm.ctx.fillRect(0, 0, 512, 420);
  rearIbm.ctx.strokeStyle = '#9C8F79';
  rearIbm.ctx.lineWidth = 8;
  rearIbm.ctx.strokeRect(8, 8, 496, 404);
  drawThreeColorBar(rearIbm.ctx, 16, 16, 480, 8);

  drawStripedIbmLogo(rearIbm.ctx, 28, 36, 160, 72, '#292623', '#E5D9C4', 'ZRH');
  rearIbm.ctx.fillStyle = '#2B2825';
  rearIbm.ctx.font = '700 22px "IBM Plex Mono", monospace';
  rearIbm.ctx.fillText('PORTFOLIO 2026', 206, 58);
  rearIbm.ctx.font = '500 16px "IBM Plex Mono", monospace';
  rearIbm.ctx.fillText('TYPE: ZRH-VISUAL-40P', 206, 88);
  rearIbm.ctx.fillText('WEB: zportfolio.pages.dev', 32, 148);
  rearIbm.ctx.fillText('APP: greenbite-lite-meal.pages.dev', 32, 182);
  rearIbm.ctx.fillText('CHAPTERS: 00–03  |  20 CARTRIDGES', 32, 214);
  rearIbm.ctx.fillStyle = '#33302B';
  rearIbm.ctx.fillRect(32, 236, 448, 2);

  const rng = createRng(5154);
  let bx = 36;
  while (bx < 464) {
    const bw = 2 + Math.floor(rng() * 7);
    rearIbm.ctx.fillStyle = '#22201E';
    rearIbm.ctx.fillRect(bx, 260, bw, 74);
    bx += bw + 2 + Math.floor(rng() * 5);
  }
  rearIbm.ctx.fillStyle = '#3B3630';
  rearIbm.ctx.font = '500 16px "IBM Plex Mono", monospace';
  rearIbm.ctx.fillText('ZRH VISUAL EXPLORER // 2026 ARCHIVE', 36, 376);

  const warn = makeCanvas(512, 460);
  warn.ctx.fillStyle = '#B2B6B7';
  warn.ctx.fillRect(0, 0, 512, 460);

  warn.ctx.fillStyle = '#ECE6D8';
  warn.ctx.fillRect(54, 18, 396, 84);
  warn.ctx.strokeStyle = '#6D6B66';
  warn.ctx.lineWidth = 3;
  warn.ctx.strokeRect(54, 18, 396, 84);
  let sx = 74;
  while (sx < 430) {
    const sw = 2 + Math.floor(rng() * 6);
    warn.ctx.fillStyle = '#1B1A19';
    warn.ctx.fillRect(sx, 32, sw, 46);
    sx += sw + 2 + Math.floor(rng() * 4);
  }
  warn.ctx.font = '600 14px "IBM Plex Mono", monospace';
  warn.ctx.fillText('S/N: ZRH-2026-0040P', 156, 94);

  warn.ctx.fillStyle = '#E5B827';
  warn.ctx.fillRect(30, 128, 452, 166);
  warn.ctx.strokeStyle = '#1D1B18';
  warn.ctx.lineWidth = 6;
  warn.ctx.strokeRect(36, 134, 440, 154);

  warn.ctx.fillStyle = '#1D1B18';
  warn.ctx.fillRect(36, 134, 440, 48);
  warn.ctx.fillStyle = '#E5B827';
  warn.ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  warn.ctx.fillText('▲  WARNING  ▲', 132, 169);

  warn.ctx.fillStyle = '#1B1917';
  warn.ctx.font = '700 19px "IBM Plex Mono", monospace';
  warn.ctx.fillText('HIGH VOLTAGE INSIDE CHASSIS', 58, 214);
  warn.ctx.font = '600 16px "IBM Plex Mono", monospace';
  warn.ctx.fillText('DISCONNECT AC POWER CORD BEFORE', 58, 244);
  warn.ctx.fillText('SERVICING INTERNAL COMPONENTS.', 58, 268);

  warn.ctx.fillStyle = '#DFD9CB';
  warn.ctx.fillRect(30, 314, 452, 126);
  warn.ctx.strokeStyle = '#6B6861';
  warn.ctx.lineWidth = 4;
  warn.ctx.strokeRect(30, 314, 452, 126);
  warn.ctx.fillStyle = '#1A1A1A';
  warn.ctx.font = '800 58px "Plus Jakarta Sans", sans-serif';
  warn.ctx.fillText('FC', 54, 396);
  warn.ctx.font = '600 17px "IBM Plex Mono", monospace';
  warn.ctx.fillText('TESTED TO COMPLY WITH', 154, 356);
  warn.ctx.fillText('FCC CLASS B STANDARDS', 154, 382);
  warn.ctx.fillText('FOR HOME OR OFFICE USE', 154, 408);

  const barV = makeCanvas(128, 384);
  barV.ctx.fillStyle = '#ECE6D8';
  barV.ctx.fillRect(0, 0, 128, 384);
  barV.ctx.strokeStyle = '#7A746A';
  barV.ctx.lineWidth = 4;
  barV.ctx.strokeRect(4, 4, 120, 376);
  let by = 28;
  while (by < 346) {
    const bh = 2 + Math.floor(rng() * 7);
    barV.ctx.fillStyle = '#1F1E1C';
    barV.ctx.fillRect(22, by, 72, bh);
    by += bh + 2 + Math.floor(rng() * 5);
  }

  // ============================================================================
  // EXTERNAL ZRH 2026 PORTFOLIO DISK STORAGE BOX DECALS & 20 CARTRIDGE SPINES
  // ============================================================================
  // 1) Front-left vertical cream label plate ("ZRH / VISUAL DESIGN PORTFOLIO / 作品集 2026")
  const diskFront = makeCanvas(256, 800);
  diskFront.ctx.fillStyle = '#E8DFCA';
  diskFront.ctx.fillRect(0, 0, 256, 800);
  diskFront.ctx.strokeStyle = '#9E9077';
  diskFront.ctx.lineWidth = 6;
  diskFront.ctx.strokeRect(4, 4, 248, 792);
  // Dark gray ZRH recessed badge block
  diskFront.ctx.fillStyle = '#36322D';
  diskFront.ctx.fillRect(14, 20, 228, 114);
  drawStripedIbmLogo(diskFront.ctx, 30, 34, 196, 86, '#F0E9D8', '#36322D', 'ZRH');
  // PDF signature 3-color bar
  drawThreeColorBar(diskFront.ctx, 14, 140, 228, 12);

  diskFront.ctx.fillStyle = '#1E1C19';
  diskFront.ctx.textAlign = 'left';
  diskFront.ctx.textBaseline = 'top';
  diskFront.ctx.font = '700 26px "Plus Jakarta Sans", "Noto Sans SC", sans-serif';
  diskFront.ctx.fillText('VISUAL DESIGN', 22, 174);
  diskFront.ctx.fillText('PORTFOLIO', 22, 208);
  diskFront.ctx.fillStyle = '#C95414';
  diskFront.ctx.font = '700 26px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  diskFront.ctx.fillText('作品集 / 2026', 22, 250);

  // Chapter directory printed neatly down the lower front column
  diskFront.ctx.fillStyle = '#B8AB92';
  diskFront.ctx.fillRect(22, 306, 212, 3);
  const frontChapters = [
    { code: '00', text: 'AIGC小程序', pages: '01-16', color: '#58781F' },
    { code: '01', text: 'AIGC视频生成', pages: '17-20', color: '#C95414' },
    { code: '02', text: '辅助生图应用', pages: '21-32', color: '#2F6E6A' },
    { code: '03', text: '实战 & LoRA', pages: '33-40', color: '#A66F1E' },
  ];
  frontChapters.forEach((c, idx) => {
    const cy = 332 + idx * 82;
    diskFront.ctx.fillStyle = c.color;
    diskFront.ctx.font = '800 22px "IBM Plex Mono", monospace';
    diskFront.ctx.fillText(c.code, 22, cy);
    diskFront.ctx.fillStyle = '#24211D';
    diskFront.ctx.font = '700 22px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
    diskFront.ctx.fillText(c.text, 64, cy, 172);
    diskFront.ctx.fillStyle = '#6E6557';
    diskFront.ctx.font = '600 15px "IBM Plex Mono", monospace';
    diskFront.ctx.fillText(`PAGES /${c.pages}`, 64, cy + 32);
  });

  diskFront.ctx.fillStyle = '#B8AB92';
  diskFront.ctx.fillRect(22, 696, 212, 3);
  diskFront.ctx.fillStyle = '#3B362E';
  diskFront.ctx.font = '700 15px "IBM Plex Mono", monospace';
  diskFront.ctx.fillText('zportfolio.pages.dev', 22, 718);
  diskFront.ctx.fillStyle = '#7A7060';
  diskFront.ctx.font = '600 13px "IBM Plex Mono", monospace';
  diskFront.ctx.fillText('4 CHAPTERS · 40 PAGES', 22, 748);

  // 2) Front-left lower dark plaque ("ZRH ARCHIVE / 20 DISKS · 40P")
  const diskPlaque = makeCanvas(320, 144);
  diskPlaque.ctx.fillStyle = '#4A4640';
  diskPlaque.ctx.fillRect(0, 0, 320, 144);
  diskPlaque.ctx.strokeStyle = '#2B2824';
  diskPlaque.ctx.lineWidth = 6;
  diskPlaque.ctx.strokeRect(4, 4, 312, 136);
  drawThreeColorBar(diskPlaque.ctx, 10, 10, 300, 7);
  diskPlaque.ctx.fillStyle = '#EFE6D5';
  diskPlaque.ctx.textAlign = 'left';
  diskPlaque.ctx.textBaseline = 'middle';
  diskPlaque.ctx.font = '700 25px "IBM Plex Mono", monospace';
  diskPlaque.ctx.fillText('ZRH ARCHIVE /', 22, 54);
  diskPlaque.ctx.fillStyle = '#E5C58A';
  diskPlaque.ctx.font = '600 21px "IBM Plex Mono", monospace';
  diskPlaque.ctx.fillText('20 DISKS · 40 PAGES', 22, 100);

  // 3) Side upper cream label plate ("ZRH  VISUAL DESIGN PORTFOLIO / 2026")
  const diskSide = makeCanvas(512, 160);
  diskSide.ctx.fillStyle = '#EAE2CF';
  diskSide.ctx.fillRect(0, 0, 512, 160);
  diskSide.ctx.strokeStyle = '#ABA08A';
  diskSide.ctx.lineWidth = 5;
  diskSide.ctx.strokeRect(3, 3, 506, 154);
  drawStripedIbmLogo(diskSide.ctx, 26, 22, 118, 46, '#36322D', '#EAE2CF', 'ZRH');
  drawThreeColorBar(diskSide.ctx, 162, 40, 322, 10);
  diskSide.ctx.fillStyle = '#24211D';
  diskSide.ctx.textAlign = 'left';
  diskSide.ctx.textBaseline = 'middle';
  diskSide.ctx.font = '700 28px "Plus Jakarta Sans", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  diskSide.ctx.fillText('VISUAL DESIGN PORTFOLIO / 2026', 26, 114, 460);

  // 4) Rear horizontal barcode + FCC safety plate (matching Back View of Disk Box)
  const diskBack = makeCanvas(640, 200);
  diskBack.ctx.fillStyle = '#A8ABA9';
  diskBack.ctx.fillRect(0, 0, 640, 200);
  // Left cream barcode sticker
  diskBack.ctx.fillStyle = '#E8E2D4';
  diskBack.ctx.fillRect(16, 18, 290, 120);
  diskBack.ctx.strokeStyle = '#6A6862';
  diskBack.ctx.lineWidth = 3;
  diskBack.ctx.strokeRect(16, 18, 290, 120);
  let dbx = 34;
  while (dbx < 288) {
    const bw = 2 + Math.floor(rng() * 6);
    diskBack.ctx.fillStyle = '#1D1C1A';
    diskBack.ctx.fillRect(dbx, 34, bw, 62);
    dbx += bw + 2 + Math.floor(rng() * 4);
  }
  diskBack.ctx.fillStyle = '#2A2825';
  diskBack.ctx.font = '600 16px "IBM Plex Mono", monospace';
  diskBack.ctx.textAlign = 'center';
  diskBack.ctx.fillText('ZRH-2026-40P', 161, 122);
  // Right compliance sticker
  diskBack.ctx.fillStyle = '#ECE6D8';
  diskBack.ctx.fillRect(344, 18, 276, 160);
  diskBack.ctx.strokeStyle = '#55534E';
  diskBack.ctx.lineWidth = 3;
  diskBack.ctx.strokeRect(344, 18, 276, 160);
  diskBack.ctx.fillStyle = '#1C1B19';
  diskBack.ctx.textAlign = 'left';
  diskBack.ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
  diskBack.ctx.fillText('ZRH', 360, 66);
  diskBack.ctx.font = '700 28px sans-serif';
  diskBack.ctx.fillText('2026', 530, 64);
  diskBack.ctx.fillRect(358, 86, 248, 22);
  diskBack.ctx.fillStyle = '#ECE6D8';
  diskBack.ctx.font = '700 13px "IBM Plex Mono", monospace';
  diskBack.ctx.fillText('VISUAL DESIGN PORTFOLIO', 376, 102);
  diskBack.ctx.fillStyle = '#2B2926';
  diskBack.ctx.font = '600 13px "IBM Plex Mono", monospace';
  diskBack.ctx.fillText('WEB: zportfolio.pages.dev', 362, 134);
  diskBack.ctx.fillText('20 CARTRIDGES · 4 CHAPTERS', 362, 158);

  // 5) Rear port silkscreen ("TO WORKSTATION" + Ground Symbol)
  const diskPort = makeCanvas(512, 128);
  diskPort.ctx.clearRect(0, 0, 512, 128);
  diskPort.ctx.fillStyle = '#1B1A18';
  diskPort.ctx.font = '700 28px "IBM Plex Mono", monospace';
  diskPort.ctx.textAlign = 'center';
  diskPort.ctx.textBaseline = 'middle';
  diskPort.ctx.fillText('TO WORKSTATION', 268, 34);
  // Ground symbol on viewer's left
  diskPort.ctx.strokeStyle = '#1B1A18';
  diskPort.ctx.lineWidth = 5;
  diskPort.ctx.beginPath();
  diskPort.ctx.moveTo(64, 14);
  diskPort.ctx.lineTo(64, 44);
  diskPort.ctx.moveTo(42, 44);
  diskPort.ctx.lineTo(86, 44);
  diskPort.ctx.moveTo(50, 56);
  diskPort.ctx.lineTo(78, 56);
  diskPort.ctx.moveTo(58, 68);
  diskPort.ctx.lineTo(70, 68);
  diskPort.ctx.stroke();

  // 5b) Front-left mid-tier divider badge ("TIER I : CH.00–02" top / "TIER II : CH.02–03" bottom)
  const diskMidBadge = makeCanvas(320, 112);
  diskMidBadge.ctx.fillStyle = '#36322D';
  diskMidBadge.ctx.fillRect(0, 0, 320, 112);
  diskMidBadge.ctx.strokeStyle = '#8F846E';
  diskMidBadge.ctx.lineWidth = 4;
  diskMidBadge.ctx.strokeRect(3, 3, 314, 106);
  diskMidBadge.ctx.fillStyle = '#E5A93C';
  diskMidBadge.ctx.font = '700 18px "IBM Plex Mono", monospace';
  diskMidBadge.ctx.textAlign = 'left';
  diskMidBadge.ctx.textBaseline = 'middle';
  diskMidBadge.ctx.fillText('TIER I  : CH.00–02 (01–10)', 14, 36, 292);
  diskMidBadge.ctx.fillStyle = '#7AB7B1';
  diskMidBadge.ctx.font = '600 18px "IBM Plex Mono", monospace';
  diskMidBadge.ctx.fillText('TIER II : CH.02–03 (11–20)', 14, 76, 292);

  // 6) Control bank micro-label silkscreen strips (Tier 1: 01..10, Tier 2: 11..20)
  const buildDiskControlStrip = (startSlot: number) => {
    const c = makeCanvas(1024, 96);
    c.ctx.clearRect(0, 0, 1024, 96);
    c.ctx.textAlign = 'center';
    c.ctx.textBaseline = 'middle';
    for (let i = 0; i < 10; i++) {
      const slotIdx = startSlot - 1 + i;
      const spec = DISK_CARTRIDGES[slotIdx];
      const cx = (i + 0.5) * (1024 / 10);
      c.ctx.fillStyle = '#E2D6BF';
      c.ctx.font = '700 20px "IBM Plex Mono", monospace';
      c.ctx.fillText(`DSK-${String(startSlot + i).padStart(2, '0')}`, cx, 34);
      c.ctx.fillStyle = 'rgba(229, 169, 60, 0.82)';
      c.ctx.font = '600 14px "IBM Plex Mono", monospace';
      c.ctx.fillText(spec ? `CH.${spec.chapterCode} ${spec.pageRef}` : 'SELECT', cx, 66, 94);
    }
    return c;
  };
  const ctrlStripLower = buildDiskControlStrip(1);
  const ctrlStripUpper = buildDiskControlStrip(11);

  // 7) 20 Individual High-Resolution Vertical Cartridge Spine Labels
  // Aspect-matched to physical 3D plane (0.17136 x 1.14 -> 160x1064 logical @ 2x = 320x2128px)
  const chapterBandPalette: Record<PortfolioChapterCode, { bg: string; fg: string }> = {
    '00': { bg: '#232C14', fg: '#C8F24B' },
    '01': { bg: '#381B0C', fg: '#F79D4C' },
    '02': { bg: '#162736', fg: '#86D4CE' },
    '03': { bg: '#331D15', fg: '#F0C06D' },
  };

  const diskSpineTextures: THREE.CanvasTexture[] = DISK_CARTRIDGES.map((spec) => {
    const logicalW = 160;
    const logicalH = 1064;
    const dpiScale = 2;
    const sp = makeCanvas(logicalW * dpiScale, logicalH * dpiScale);
    const sctx = sp.ctx;
    sctx.scale(dpiScale, dpiScale);

    // Multi-stop vertical gradient matching each chapter's vintage matte paper label palette
    const grad = sctx.createLinearGradient(0, 0, 0, logicalH);
    grad.addColorStop(0, spec.spineTopHex);
    grad.addColorStop(0.5, spec.spineMidHex);
    grad.addColorStop(1, spec.spineBotHex);
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, logicalW, logicalH);

    // Subtle paper grain & printed border
    sctx.fillStyle = 'rgba(255,255,255,0.16)';
    sctx.fillRect(10, 14, logicalW - 20, logicalH - 28);
    sctx.strokeStyle = 'rgba(30,26,20,0.44)';
    sctx.lineWidth = 4;
    sctx.strokeRect(8, 12, logicalW - 16, logicalH - 24);

    // Chapter header band at top + bottom serial/page band
    const band = chapterBandPalette[spec.chapterCode];
    sctx.fillStyle = band.bg;
    sctx.fillRect(10, 14, logicalW - 20, 62);
    sctx.fillStyle = spec.hasHeaderBand ? '#EB6519' : band.fg;
    sctx.fillRect(10, 76, logicalW - 20, 7);

    sctx.fillStyle = 'rgba(28,25,22,0.84)';
    sctx.fillRect(10, logicalH - 82, logicalW - 20, 68);

    // Chapter & slot marker at top
    const centerX = logicalW / 2;
    sctx.fillStyle = band.fg;
    sctx.font = '800 28px "IBM Plex Mono", monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(`CH.${spec.chapterCode}`, centerX, 46);

    // Upright vertical Chinese / English project title down the spine (large & bold)
    const tokens = tokenizeSpineVerticalTitle(spec.title);
    const totalUnits = tokens.reduce((sum, token) => sum + token.weight, 0);
    const zoneTopY = 98;
    const zoneBottomY = logicalH - 96;
    const zoneH = zoneBottomY - zoneTopY; // 870px
    const unitSize = Math.min(92, zoneH / Math.max(totalUnits, 7.6));
    const cjkFontSize = Math.round(unitSize * 0.88); // 68px..81px crisp upright CJK
    const baseAsciiSize = Math.round(cjkFontSize * 0.72); // 49px..58px for 1-2 char tokens
    const maxAsciiWidth = 118;

    let cursorY = (zoneTopY + zoneBottomY) / 2 - (totalUnits * unitSize) / 2;
    sctx.fillStyle = spec.textHex;
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';

    for (const token of tokens) {
      const slotH = token.weight * unitSize;
      const cy = cursorY + slotH * 0.5;

      if (token.kind === 'dot') {
        sctx.beginPath();
        sctx.arc(centerX, cy, Math.max(4.5, unitSize * 0.068), 0, Math.PI * 2);
        sctx.fill();
      } else if (token.kind === 'amp') {
        const ampSize = Math.round(cjkFontSize * 0.68);
        sctx.font = `800 ${ampSize}px "IBM Plex Mono", "Noto Sans SC", sans-serif`;
        sctx.fillText('&', centerX, cy);
      } else if (token.kind === 'ascii') {
        let asciiSize = baseAsciiSize;
        sctx.font = `800 ${asciiSize}px "IBM Plex Mono", "Noto Sans SC", sans-serif`;
        const measured = sctx.measureText(token.text).width;
        if (measured > maxAsciiWidth) {
          asciiSize = Math.max(24, Math.floor((asciiSize * maxAsciiWidth) / measured));
          sctx.font = `800 ${asciiSize}px "IBM Plex Mono", "Noto Sans SC", sans-serif`;
        }
        sctx.fillText(token.text, centerX, cy);
      } else {
        sctx.font = `800 ${cjkFontSize}px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif`;
        sctx.fillText(token.text, centerX, cy);
      }

      cursorY += slotH;
    }

    // Bottom metallic serial + PDF page reference
    sctx.fillStyle = '#EFE7D6';
    sctx.font = '700 18px "IBM Plex Mono", monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(spec.slotCode, centerX, logicalH - 60);
    sctx.fillStyle = '#E5A93C';
    sctx.font = '600 16px "IBM Plex Mono", monospace';
    sctx.fillText(spec.pageRef, centerX, logicalH - 34);

    return configureTexture(new THREE.CanvasTexture(sp.canvas), maxAnisotropy, true);
  });

  return {
    ibmFrontLogo: configureTexture(new THREE.CanvasTexture(ibm.canvas), maxAnisotropy, true),
    monitorTopLeftLabel: configureTexture(new THREE.CanvasTexture(topLeft.canvas), maxAnisotropy, true),
    monitorBottomPlaque: configureTexture(new THREE.CanvasTexture(plaque.canvas), maxAnisotropy, true),
    desktopPromptStrip: configureTexture(new THREE.CanvasTexture(promptStrip.canvas), maxAnisotropy, true),
    desktopRightHeader: configureTexture(new THREE.CanvasTexture(rightHdr.canvas), maxAnisotropy, true),
    desktopLedLegend: configureTexture(new THREE.CanvasTexture(led.canvas), maxAnisotropy, true),
    keyboardRightLabel: configureTexture(new THREE.CanvasTexture(kbLabel.canvas), maxAnisotropy, true),
    rearIbmSpecSticker: configureTexture(new THREE.CanvasTexture(rearIbm.canvas), maxAnisotropy, true),
    rearWarningFccSticker: configureTexture(new THREE.CanvasTexture(warn.canvas), maxAnisotropy, true),
    rearBarcodeVertical: configureTexture(new THREE.CanvasTexture(barV.canvas), maxAnisotropy, true),
    diskFrontLeftLabel: configureTexture(new THREE.CanvasTexture(diskFront.canvas), maxAnisotropy, true),
    diskLaunchPlaque: configureTexture(new THREE.CanvasTexture(diskPlaque.canvas), maxAnisotropy, true),
    diskSideLabel: configureTexture(new THREE.CanvasTexture(diskSide.canvas), maxAnisotropy, true),
    diskBackSticker: configureTexture(new THREE.CanvasTexture(diskBack.canvas), maxAnisotropy, true),
    diskPortLabel: configureTexture(new THREE.CanvasTexture(diskPort.canvas), maxAnisotropy, true),
    diskControlStrip: configureTexture(new THREE.CanvasTexture(ctrlStripLower.canvas), maxAnisotropy, true),
    diskControlStripUpper: configureTexture(new THREE.CanvasTexture(ctrlStripUpper.canvas), maxAnisotropy, true),
    diskMidTierBadge: configureTexture(new THREE.CanvasTexture(diskMidBadge.canvas), maxAnisotropy, true),
    diskSpineTextures,
  };
}

/**
 * Generates soft radial contact shadow + subtle orthographic drafting studio grid floor.
 */
function buildStudioGroundTextures(maxAnisotropy: number) {
  const sh = makeCanvas(512, 512);
  const g = sh.ctx.createRadialGradient(256, 256, 40, 256, 256, 250);
  g.addColorStop(0, 'rgba(18, 20, 24, 0.52)');
  g.addColorStop(0.55, 'rgba(18, 20, 24, 0.24)');
  g.addColorStop(0.85, 'rgba(18, 20, 24, 0.06)');
  g.addColorStop(1, 'rgba(18, 20, 24, 0)');
  sh.ctx.fillStyle = g;
  sh.ctx.fillRect(0, 0, 512, 512);

  const grid = makeCanvas(512, 512);
  grid.ctx.fillStyle = 'rgba(0, 0, 0, 0)';
  grid.ctx.fillRect(0, 0, 512, 512);
  grid.ctx.strokeStyle = 'rgba(115, 128, 145, 0.16)';
  grid.ctx.lineWidth = 1.5;
  for (let i = 0; i <= 512; i += 64) {
    grid.ctx.beginPath();
    grid.ctx.moveTo(i, 0);
    grid.ctx.lineTo(i, 512);
    grid.ctx.stroke();
    grid.ctx.beginPath();
    grid.ctx.moveTo(0, i);
    grid.ctx.lineTo(512, i);
    grid.ctx.stroke();
  }
  grid.ctx.strokeStyle = 'rgba(95, 108, 125, 0.24)';
  grid.ctx.lineWidth = 2;
  grid.ctx.strokeRect(0, 0, 512, 512);

  const halo = makeCanvas(64, 64);
  const hg = halo.ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  hg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  hg.addColorStop(0.28, 'rgba(255, 255, 255, 0.55)');
  hg.addColorStop(0.65, 'rgba(255, 255, 255, 0.14)');
  hg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  halo.ctx.fillStyle = hg;
  halo.ctx.fillRect(0, 0, 64, 64);

  return {
    contactShadow: configureTexture(new THREE.CanvasTexture(sh.canvas), maxAnisotropy, false),
    blueprintFloorGrid: configureTexture(new THREE.CanvasTexture(grid.canvas), maxAnisotropy, true, [14, 14]),
    ledGlowHalo: configureTexture(new THREE.CanvasTexture(halo.canvas), maxAnisotropy, false),
  };
}

export function createProceduralTexturePack(
  patina: PatinaPreset,
  maxAnisotropy: number,
  onCrtAsyncRedraw?: () => void,
): ProceduralTexturePack {
  const abs = buildAbsPlasticTextures(patina, maxAnisotropy);
  const steel = buildGalvanizedSteelTextures(maxAnisotropy);
  const keyLegendsAtlas = buildKeyLegendsAtlas(maxAnisotropy);
  const crt = buildCrtScreenTexture(maxAnisotropy, onCrtAsyncRedraw);
  const decals = buildHardwareDecals(maxAnisotropy);
  const ground = buildStudioGroundTextures(maxAnisotropy);

  const { diskSpineTextures, ...scalarDecals } = decals;

  const allTextures: THREE.CanvasTexture[] = [
    abs.color,
    abs.bump,
    abs.normal,
    abs.roughness,
    abs.weatheredPanel,
    steel.color,
    steel.bump,
    steel.normal,
    keyLegendsAtlas,
    crt.screen,
    crt.scanlines,
    ...Object.values(scalarDecals),
    ...diskSpineTextures,
    ground.contactShadow,
    ground.blueprintFloorGrid,
    ground.ledGlowHalo,
  ];

  return {
    absColor: abs.color,
    absBump: abs.bump,
    absNormal: abs.normal,
    absRoughness: abs.roughness,
    absWeatheredPanel: abs.weatheredPanel,
    steelColor: steel.color,
    steelBump: steel.bump,
    steelNormal: steel.normal,
    keyLegendsAtlas,
    crtScreen: crt.screen,
    crtScanlines: crt.scanlines,
    ...decals,
    ...ground,
    updateCrtScreen: crt.update,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
