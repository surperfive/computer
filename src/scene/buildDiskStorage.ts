import * as THREE from 'three';
import {
  CABLE_ANCHORS,
  DISK_BOX_CABLE_SPINE,
  DISK_CARTRIDGES,
  WORKSTATION_DIMS,
} from '../model/dimensions';
import {
  CutoutSlot,
  createBeveledBoxGeometry,
  createPerforatedPanelGeometry,
} from './geometryHelpers';
import { ProceduralTexturePack } from './textures';

export interface DiskStorageBuildContext {
  diskGroup: THREE.Group;
  cablesGroup: THREE.Group;
  textures: ProceduralTexturePack;
  matAbsPrimary: THREE.Material;
  matAbsWeatheredPanel: THREE.Material;
  matAbsDarker: THREE.Material;
  matRecessShadow: THREE.Material;
  matDarkTrim: THREE.Material;
  matRubber: THREE.Material;
  matGalvanizedSteel: THREE.Material;
  matChromeWire: THREE.Material;
  matBrassPin: THREE.Material;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  addMesh: (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: [number, number, number],
    rot?: [number, number, number],
    castShadow?: boolean,
  ) => THREE.Mesh;
  haloMeshes: THREE.Mesh[];
  interactiveTargets: THREE.Object3D[];
}

export interface DiskStorageHandle {
  triggerButtonPress: (diskIndex: number) => void;
  stepDiskAnimations: (dt: number, activeDiskIndex: number | null) => boolean;
  updateDiskLeds: (
    elapsedSec: number,
    powered: boolean,
    activeDiskIndex: number | null,
    boostActive: boolean,
  ) => void;
}

const LED_OFF_COLOR = new THREE.Color(0x141714);
const LED_ACTIVE_GREEN = new THREE.Color(0x32ff74);

/**
 * Builds the enlarged two-tier IBM AIGC Disk Storage Tower (双层磁盘箱),
 * featuring 20 interactive 3D cartridges (DSK-01..10 lower tier, DSK-11..20 upper tier),
 * 20 color-matched tactile launch buttons & status LEDs, brushed-metal corner bumpers,
 * dual stacked side carry handles, perforated rear cooling fan grille, and a shielded
 * DB-25 data trunk cable linking to the desktop workstation.
 */
export function buildDiskStorageUnit(ctx: DiskStorageBuildContext): DiskStorageHandle {
  const {
    diskGroup,
    cablesGroup,
    textures,
    matAbsPrimary,
    matAbsWeatheredPanel,
    matAbsDarker,
    matRecessShadow,
    matDarkTrim,
    matRubber,
    matGalvanizedSteel,
    matChromeWire,
    matBrassPin,
    trackGeo,
    trackMat,
    addMesh,
    haloMeshes,
    interactiveTargets,
  } = ctx;

  const DS = WORKSTATION_DIMS.diskStorage;
  const hw = DS.width / 2; // 1.81
  const hd = DS.depth / 2; // 1.06
  const baseY = DS.baseY; // 0.12
  const topY = baseY + DS.height; // 4.24
  const bodyCenterY = baseY + DS.height / 2; // 2.18

  // Local unit root placed forward beside the keyboard right flank
  const unitRoot = new THREE.Group();
  unitRoot.name = 'IBM_AIGC_Disk_Storage';
  unitRoot.position.set(DS.centerX, 0, DS.centerZ);
  diskGroup.add(unitRoot);

  // Dedicated brushed pewter/aluminum material for corner bumpers & cartridge clamps
  const matCornerMetal = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xaeb0ab,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      metalness: 0.78,
      roughness: 0.32,
      clearcoat: 0.14,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.45,
    }),
  );

  // Cartridge shell metallic-beige satin material
  const matCartridgeShell = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbcb5a5,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(0.24, 0.24),
      metalness: 0.35,
      roughness: 0.44,
      clearcoat: 0.12,
      clearcoatRoughness: 0.3,
    }),
  );

  // Dark anodized faceplate material for the dual launch control banks
  const matControlBank = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b3831,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.56,
      metalness: 0.22,
    }),
  );

  // Shielded retro warm-gray DB-25 data trunk cable & molded connector hoods
  const matDataCable = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x736f66,
      roughness: 0.46,
      metalness: 0.04,
      clearcoat: 0.18,
      clearcoatRoughness: 0.32,
    }),
  );
  const matPlugHood = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9c9586,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.48,
      metalness: 0.06,
    }),
  );

  const makeDecalMat = (map: THREE.CanvasTexture, rough = 0.44, transparent = false) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map,
        transparent,
        alphaTest: transparent ? 0.04 : 0,
        roughness: rough,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

  const matFanCavity = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f1012,
      roughness: 0.94,
      metalness: 0.05,
    }),
  );

  // ============================================================================
  // 1. FOUR RUBBER FEET (GROUNDED FLUSH AT Y = 0)
  // ============================================================================
  const footGeo = trackGeo(
    new THREE.CylinderGeometry(DS.footRadius, DS.footRadius * 0.9, DS.footHeight, 18),
  );
  for (const fx of [-hw + 0.38, hw - 0.38]) {
    for (const fz of [-hd + 0.32, hd - 0.32]) {
      addMesh(unitRoot, footGeo, matRubber, [fx, DS.footHeight / 2, fz]);
    }
  }

  // ============================================================================
  // 2. TRUE HOLLOWED TWO-TIER FLIGHT-CASE ABS CABINET
  // Vertical partition inside baseY..topY (0.12 .. 4.24, height = 4.12):
  // - Bottom floor: 0.12..0.22 (0.10)
  // - Tier 1 Ctrl Bank: 0.22..0.64 (0.42) | Tier 1 Shelf: 0.64..0.70 (0.06)
  // - Tier 1 Cartridge Bay: 0.70..2.14 (1.44)
  // - Mid Structural Divider Beam: 2.14..2.24 (0.10)
  // - Tier 2 Ctrl Bank: 2.24..2.66 (0.42) | Tier 2 Shelf: 2.66..2.72 (0.06)
  // - Tier 2 Cartridge Bay: 2.72..4.16 (1.44)
  // - Top ceiling: 4.16..4.24 (0.08)
  // ============================================================================
  const leftColW = 0.88;
  const leftColCenterX = -hw + leftColW / 2; // -1.37
  const rightBaySpanW = DS.width - leftColW; // 2.74
  const rightBayCenterX = -hw + leftColW + rightBaySpanW / 2; // +0.44
  const rightWallW = 0.14;

  // 2A. Left vertical solid column
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(leftColW, DS.height, DS.depth, 0.06, 0.03, 3)),
    matAbsWeatheredPanel,
    [leftColCenterX, bodyCenterY, 0],
  );

  // 2B. Top ceiling wall over right bays
  const topWallH = 0.08;
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(rightBaySpanW + 0.04, topWallH, DS.depth, 0.04, 0.02, 2)),
    matAbsWeatheredPanel,
    [rightBayCenterX - 0.02, topY - topWallH / 2, 0],
  );

  // 2C. Bottom floor wall under Tier 1 control bank
  const botWallH = 0.10;
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(rightBaySpanW + 0.04, botWallH, DS.depth, 0.04, 0.02, 2)),
    matAbsWeatheredPanel,
    [rightBayCenterX - 0.02, baseY + botWallH / 2, 0],
  );

  // 2D. Right outer sidewall
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(rightWallW, DS.height, DS.depth, 0.06, 0.025, 3)),
    matAbsWeatheredPanel,
    [hw - rightWallW / 2, bodyCenterY, 0],
  );

  // 2E. Rear structural wall behind both tiers
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(rightBaySpanW, DS.height - 0.06, 0.20, 0.04, 0.015, 2)),
    matAbsWeatheredPanel,
    [rightBayCenterX, bodyCenterY, -hd + 0.10],
  );

  // 2F. Mid Structural Divider Beam separating Tier 1 (lower) and Tier 2 (upper)
  const midBeamCenterY = baseY + 2.07; // 2.19
  const midBeamH = 0.10;
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(rightBaySpanW - rightWallW + 0.06, midBeamH, DS.depth - 0.02, 0.025, 0.014, 2)),
    matAbsPrimary,
    [rightBayCenterX - rightWallW / 2, midBeamCenterY, 0],
  );

  // Subtle horizontal flight-case aluminum extrusion seam band wrapping around the mid tier split
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.03, 0.048, DS.depth - 0.28, 0.01, 0.005, 1)),
    matCornerMetal,
    [-hw - 0.002, midBeamCenterY, 0],
    [0, 0, 0],
    false,
  );
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.03, 0.048, DS.depth - 0.28, 0.01, 0.005, 1)),
    matCornerMetal,
    [hw + 0.002, midBeamCenterY, 0],
    [0, 0, 0],
    false,
  );

  // Bay horizontal span shared by both tiers
  const bayMinX = -hw + leftColW + 0.01; // -0.92
  const bayMaxX = hw - rightWallW - 0.01; // +1.66
  const bayW = bayMaxX - bayMinX; // 2.58
  const bayCenterX = (bayMinX + bayMaxX) / 2; // +0.37

  const tierSpecs = [
    {
      tierIdx: 0,
      startSlotIdx: 0,
      ctrlMinY: baseY + botWallH, // 0.22
      ctrlMaxY: baseY + 0.52, // 0.64
      shelfCenterY: baseY + 0.55, // 0.67
      shelfH: 0.06,
      bayMinY: baseY + 0.58, // 0.70
      bayMaxY: baseY + 2.02, // 2.14 (bayH = 1.44)
      stripTex: textures.diskControlStrip,
    },
    {
      tierIdx: 1,
      startSlotIdx: 10,
      ctrlMinY: baseY + 2.12, // 2.24
      ctrlMaxY: baseY + 2.54, // 2.66
      shelfCenterY: baseY + 2.57, // 2.69
      shelfH: 0.06,
      bayMinY: baseY + 2.60, // 2.72
      bayMaxY: baseY + 4.04, // 4.16 (bayH = 1.44)
      stripTex: textures.diskControlStripUpper,
    },
  ] as const;

  // ============================================================================
  // 3. BRUSHED-METAL FLIGHT-CASE CORNER BUMPERS + MID-TIER GUSSETS + RIVETS
  // ============================================================================
  const bumperSize = 0.28;
  const bumperGeo = trackGeo(
    createBeveledBoxGeometry(bumperSize, bumperSize, bumperSize, 0.07, 0.032, 3),
  );
  const midBracketGeo = trackGeo(
    createBeveledBoxGeometry(0.18, 0.12, 0.18, 0.03, 0.015, 2),
  );
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.019, 10, 8));

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = sx * (hw - bumperSize / 2 + 0.028);
        const by = sy > 0 ? topY - bumperSize / 2 + 0.028 : baseY + bumperSize / 2 - 0.028;
        const bz = sz * (hd - bumperSize / 2 + 0.028);
        addMesh(unitRoot, bumperGeo, matCornerMetal, [bx, by, bz]);
        addMesh(
          unitRoot,
          rivetGeo,
          matChromeWire,
          [bx - sx * 0.058, by - sy * 0.058, bz + sz * (bumperSize / 2 + 0.002)],
          [0, 0, 0],
          false,
        );
        addMesh(
          unitRoot,
          rivetGeo,
          matChromeWire,
          [bx + sx * (bumperSize / 2 + 0.002), by - sy * 0.058, bz - sz * 0.058],
          [0, 0, 0],
          false,
        );
      }
    }
    // Mid-tier corner gusset brackets on both left & right edges (front & back)
    for (const sz of [-1, 1]) {
      const mx = sx * (hw - 0.09 + 0.016);
      const mz = sz * (hd - 0.09 + 0.016);
      addMesh(unitRoot, midBracketGeo, matCornerMetal, [mx, midBeamCenterY, mz]);
      addMesh(
        unitRoot,
        rivetGeo,
        matChromeWire,
        [mx - sx * 0.03, midBeamCenterY, mz + sz * 0.092],
        [0, 0, 0],
        false,
      );
    }
  }

  // ============================================================================
  // 4. FRONT-LEFT LABELS ("IBM / AIGC DISK STORAGE", DUAL-TIER BADGE, LAUNCH PLAQUE)
  // ============================================================================
  // Upper recessed cream vertical label plate
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.64, 2.08, 0.026, 0.02, 0.008, 2)),
    matAbsDarker,
    [leftColCenterX, baseY + 2.86, hd - 0.003],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.PlaneGeometry(0.60, 2.00)),
    makeDecalMat(textures.diskFrontLeftLabel, 0.48),
    [leftColCenterX, baseY + 2.86, hd + 0.011],
    [0, 0, 0],
    false,
  );

  // Mid-tier selector index readout plate
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.68, 0.27, 0.032, 0.016, 0.008, 2)),
    matDarkTrim,
    [leftColCenterX, baseY + 1.36, hd - 0.002],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.PlaneGeometry(0.64, 0.24)),
    makeDecalMat(textures.diskMidTierBadge, 0.42),
    [leftColCenterX, baseY + 1.36, hd + 0.016],
    [0, 0, 0],
    false,
  );

  // Lower dark beveled plaque: "DISK LAUNCH / SELECTION SYSTEM"
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.70, 0.36, 0.04, 0.02, 0.01, 2)),
    matDarkTrim,
    [leftColCenterX, baseY + 0.54, hd - 0.002],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.PlaneGeometry(0.66, 0.32)),
    makeDecalMat(textures.diskLaunchPlaque, 0.42),
    [leftColCenterX, baseY + 0.54, hd + 0.02],
    [0, 0, 0],
    false,
  );

  // ============================================================================
  // 5 & 6. TWO STACKED TIERS: 20 CARTRIDGES + 20 LAUNCH BUTTONS + 20 LEDs
  // ============================================================================
  const slotPitch = 0.246;
  const firstSlotX = bayCenterX - 4.5 * slotPitch; // -0.737
  const cartW = 0.204;
  const cartH = 1.32;
  const cartD = 1.42;
  const cartBodyCenterZ = hd - 0.07 - cartD / 2; // +0.28 (rear at -0.43, deep clearance for -0.24 inward sink)
  const cartFrontZ = cartBodyCenterZ + cartD / 2; // +0.99

  const cartShellGeo = trackGeo(
    createBeveledBoxGeometry(cartW, cartH, cartD, 0.016, 0.008, 2),
  );
  const cartClampTopGeo = trackGeo(
    createBeveledBoxGeometry(cartW * 0.86, 0.082, 0.062, 0.012, 0.006, 2),
  );
  const cartClampBotGeo = trackGeo(
    createBeveledBoxGeometry(cartW * 0.86, 0.074, 0.056, 0.01, 0.005, 2),
  );
  const cartPullBarGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, cartW * 0.62, 10));
  cartPullBarGeo.rotateZ(Math.PI / 2);
  const cartSpinePlaneGeo = trackGeo(new THREE.PlaneGeometry(cartW * 0.84, cartH - 0.18));

  const ctrlFaceZ = hd - 0.05; // +1.01
  const btnCollarGeo = trackGeo(createBeveledBoxGeometry(0.192, 0.192, 0.045, 0.014, 0.006, 2));
  const btnCapGeo = trackGeo(createBeveledBoxGeometry(0.162, 0.162, 0.072, 0.016, 0.008, 2));
  const ledBezelGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.027, 0.022, 12)).rotateX(Math.PI / 2);
  const ledBulbGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.026, 12)).rotateX(Math.PI / 2);
  const ledHaloGeo = trackGeo(new THREE.PlaneGeometry(0.105, 0.105));
  const knurlRingGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 14)).rotateZ(Math.PI / 2);

  const btnBaseZ = ctrlFaceZ + 0.036;

  const cartridgeGroups: THREE.Group[] = new Array(DISK_CARTRIDGES.length);
  const cartridgeSlideZ = new Float32Array(DISK_CARTRIDGES.length);
  const buttonMeshes: THREE.Mesh[] = new Array(DISK_CARTRIDGES.length);
  const buttonPress = new Float32Array(DISK_CARTRIDGES.length);
  const buttonDepress = new Float32Array(DISK_CARTRIDGES.length);
  const diskLedMats: THREE.MeshStandardMaterial[] = new Array(DISK_CARTRIDGES.length);
  const diskHaloMats: THREE.MeshBasicMaterial[] = new Array(DISK_CARTRIDGES.length);

  for (const tier of tierSpecs) {
    const bayH = tier.bayMaxY - tier.bayMinY; // 0.94
    const bayCenterY = (tier.bayMinY + tier.bayMaxY) / 2;

    // Shelf separating this tier's control bank and cartridge bay
    addMesh(
      unitRoot,
      trackGeo(createBeveledBoxGeometry(rightBaySpanW - rightWallW + 0.06, tier.shelfH, DS.depth - 0.04, 0.02, 0.012, 2)),
      matAbsPrimary,
      [rightBayCenterX - rightWallW / 2, tier.shelfCenterY, -0.01],
    );

    // Deep dark interior shadow cavity inside this cartridge bay
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(bayW, bayH, 0.06)),
      matRecessShadow,
      [bayCenterX, bayCenterY, -hd + 0.24],
      [0, 0, 0],
      false,
    );
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(bayW, 0.035, DS.depth - 0.26)),
      matRecessShadow,
      [bayCenterX, tier.bayMaxY - 0.015, 0.08],
      [0, 0, 0],
      false,
    );
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(bayW, 0.035, DS.depth - 0.26)),
      matRecessShadow,
      [bayCenterX, tier.bayMinY + 0.015, 0.08],
      [0, 0, 0],
      false,
    );
    for (const wallX of [bayMinX + 0.015, bayMaxX - 0.015]) {
      addMesh(
        unitRoot,
        trackGeo(new THREE.BoxGeometry(0.03, bayH, DS.depth - 0.26)),
        matRecessShadow,
        [wallX, bayCenterY, 0.08],
        [0, 0, 0],
        false,
      );
    }

    // Metallic bay trim frame top & bottom
    addMesh(
      unitRoot,
      trackGeo(createBeveledBoxGeometry(bayW + 0.03, 0.036, 0.09, 0.008, 0.005, 2)),
      matDarkTrim,
      [bayCenterX, tier.bayMaxY - 0.008, hd - 0.05],
    );
    addMesh(
      unitRoot,
      trackGeo(createBeveledBoxGeometry(bayW + 0.03, 0.036, 0.09, 0.008, 0.005, 2)),
      matDarkTrim,
      [bayCenterX, tier.bayMinY + 0.008, hd - 0.05],
    );

    // Metallic guide tracks inside bay (deepened to frame deeply recessed cartridge)
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(bayW - 0.04, 0.028, 0.38)),
      matGalvanizedSteel,
      [bayCenterX, tier.bayMaxY - 0.036, cartFrontZ - 0.17],
    );
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(bayW - 0.04, 0.028, 0.38)),
      matGalvanizedSteel,
      [bayCenterX, tier.bayMinY + 0.036, cartFrontZ - 0.17],
    );

    // 11 thin vertical steel divider rails between the 10 cartridge slots in this tier
    const dividerGeo = trackGeo(new THREE.BoxGeometry(0.014, bayH - 0.08, 0.44));
    for (let j = 0; j <= 10; j++) {
      const dx = firstSlotX - slotPitch / 2 + j * slotPitch;
      addMesh(
        unitRoot,
        dividerGeo,
        matDarkTrim,
        [dx, bayCenterY, cartFrontZ - 0.23],
        [0, 0, 0],
        false,
      );
    }

    // Control bank anodized faceplate for this tier
    const ctrlH = tier.ctrlMaxY - tier.ctrlMinY; // 0.40
    const ctrlCenterY = (tier.ctrlMinY + tier.ctrlMaxY) / 2;
    addMesh(
      unitRoot,
      trackGeo(createBeveledBoxGeometry(bayW, ctrlH, 0.12, 0.018, 0.008, 2)),
      matControlBank,
      [bayCenterX, ctrlCenterY, ctrlFaceZ - 0.05],
    );

    // Printed legend strip (DSK-01..10 or DSK-11..20)
    addMesh(
      unitRoot,
      trackGeo(new THREE.PlaneGeometry(bayW - 0.08, 0.076)),
      makeDecalMat(tier.stripTex, 0.46, true),
      [bayCenterX, ctrlCenterY + 0.046, ctrlFaceZ + 0.014],
      [0, 0, 0],
      false,
    );

    // Knurled chrome lock/selector bar cleanly above slots 7..10 LEDs in each tier
    const knurlCenterX = firstSlotX + 7.5 * slotPitch;
    const knurlY = tier.ctrlMaxY - 0.032;
    const knurlZ = ctrlFaceZ + 0.036;
    const knurlLen = slotPitch * 3.1;
    addMesh(
      unitRoot,
      trackGeo(new THREE.CylinderGeometry(0.017, 0.017, knurlLen, 14)).rotateZ(Math.PI / 2),
      matChromeWire,
      [knurlCenterX, knurlY, knurlZ],
    );
    for (let k = -6; k <= 6; k++) {
      addMesh(
        unitRoot,
        knurlRingGeo,
        matCornerMetal,
        [knurlCenterX + k * 0.046, knurlY, knurlZ],
        [0, 0, 0],
        false,
      );
    }
    for (const endSign of [-1, 1]) {
      addMesh(
        unitRoot,
        trackGeo(createBeveledBoxGeometry(0.036, 0.048, 0.048, 0.008, 0.004, 2)),
        matDarkTrim,
        [knurlCenterX + endSign * (knurlLen / 2 + 0.012), knurlY, knurlZ - 0.01],
      );
    }

    const btnY = tier.ctrlMinY + 0.125;
    const ledY = tier.ctrlMaxY - 0.078;

    for (let localSlot = 0; localSlot < 10; localSlot++) {
      const globalIdx = tier.startSlotIdx + localSlot;
      const spec = DISK_CARTRIDGES[globalIdx];
      if (!spec) continue;

      const slotX = firstSlotX + localSlot * slotPitch;

      // Cartridge group
      const grp = new THREE.Group();
      grp.name = `Cartridge_${spec.slotCode}`;
      grp.position.set(slotX, bayCenterY, 0);
      unitRoot.add(grp);
      cartridgeGroups[globalIdx] = grp;

      addMesh(grp, cartShellGeo, matCartridgeShell, [0, 0, cartBodyCenterZ]);
      addMesh(grp, cartClampTopGeo, matCornerMetal, [0, cartH / 2 - 0.045, cartFrontZ + 0.012]);
      addMesh(grp, cartPullBarGeo, matChromeWire, [0, cartH / 2 - 0.035, cartFrontZ + 0.045], [0, 0, 0], false);
      addMesh(grp, cartClampBotGeo, matCornerMetal, [0, -cartH / 2 + 0.04, cartFrontZ + 0.01]);

      const spineMat = makeDecalMat(textures.diskSpineTextures[globalIdx], 0.36);
      addMesh(
        grp,
        cartSpinePlaneGeo,
        spineMat,
        [0, 0, cartFrontZ + 0.007],
        [0, 0, 0],
        false,
      );

      // Recessed button well + color-matched tactile push button
      addMesh(unitRoot, btnCollarGeo, matDarkTrim, [slotX, btnY, ctrlFaceZ + 0.008]);

      const btnMat = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(spec.buttonHex),
          normalMap: textures.absNormal,
          normalScale: new THREE.Vector2(0.22, 0.22),
          roughness: 0.36,
          metalness: 0.04,
          clearcoat: 0.28,
          clearcoatRoughness: 0.24,
        }),
      );
      const btnMesh = addMesh(unitRoot, btnCapGeo, btnMat, [slotX, btnY, btnBaseZ]);
      btnMesh.userData.diskIndex = globalIdx;
      btnMesh.userData.diskPart = 'button';
      interactiveTargets.push(btnMesh);
      buttonMeshes[globalIdx] = btnMesh;

      // Status LED indicator + additive glow halo
      addMesh(unitRoot, ledBezelGeo, matDarkTrim, [slotX, ledY, ctrlFaceZ + 0.012], [0, 0, 0], false);
      const ledMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: LED_OFF_COLOR.clone(),
          emissive: LED_ACTIVE_GREEN.clone(),
          emissiveIntensity: 0.04,
          roughness: 0.16,
        }),
      );
      diskLedMats[globalIdx] = ledMat;
      addMesh(unitRoot, ledBulbGeo, ledMat, [slotX, ledY, ctrlFaceZ + 0.018], [0, 0, 0], false);

      const haloMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: textures.ledGlowHalo,
          color: 0x32ff74,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      diskHaloMats[globalIdx] = haloMat;
      haloMeshes.push(
        addMesh(unitRoot, ledHaloGeo, haloMat, [slotX, ledY, ctrlFaceZ + 0.036], [0, 0, 0], false),
      );
    }
  }

  // ============================================================================
  // 7. LEFT & RIGHT SIDE PANELS: LABELS & DUAL STACKED CARRY HANDLES
  // ============================================================================
  const sideLabelMat = makeDecalMat(textures.diskSideLabel, 0.46);
  const sideLabelGeo = trackGeo(new THREE.PlaneGeometry(1.56, 0.40));
  const handleDishGeo = trackGeo(createBeveledBoxGeometry(0.76, 0.64, 0.045, 0.035, 0.012, 2));
  const handlePocketGeo = trackGeo(createBeveledBoxGeometry(0.56, 0.40, 0.032, 0.025, 0.008, 2));
  const handleHingeGeo = trackGeo(createBeveledBoxGeometry(0.60, 0.11, 0.055, 0.018, 0.008, 2));

  // U-shaped chrome tubular bail handle
  const uPath = new THREE.CurvePath<THREE.Vector3>();
  uPath.add(new THREE.LineCurve3(new THREE.Vector3(-0.23, 0.08, 0.02), new THREE.Vector3(-0.23, -0.16, 0.045)));
  uPath.add(new THREE.LineCurve3(new THREE.Vector3(-0.23, -0.16, 0.045), new THREE.Vector3(0.23, -0.16, 0.045)));
  uPath.add(new THREE.LineCurve3(new THREE.Vector3(0.23, -0.16, 0.045), new THREE.Vector3(0.23, 0.08, 0.02)));
  const handleGripGeo = trackGeo(new THREE.TubeGeometry(uPath, 24, 0.025, 10, false));
  const handleGripSleeveGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 12)).rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const rotY = side * (Math.PI / 2);
    // Top side cream label ("IBM / AIGC DISK STORAGE / 磁盘箱")
    addMesh(
      unitRoot,
      sideLabelGeo,
      sideLabelMat,
      [side * (hw + 0.005), topY - 0.44, 0],
      [0, rotY, 0],
      false,
    );

    // Dual stacked recessed brushed-steel carry handles (upper & lower tier)
    for (const handleY of [baseY + 2.66, baseY + 1.16]) {
      const handleGrp = new THREE.Group();
      handleGrp.position.set(side * (hw + 0.008), handleY, 0);
      handleGrp.rotation.y = rotY;
      unitRoot.add(handleGrp);

      addMesh(handleGrp, handleDishGeo, matCornerMetal, [0, 0, 0]);
      addMesh(handleGrp, handlePocketGeo, matRecessShadow, [0, -0.045, 0.014], [0, 0, 0], false);
      addMesh(handleGrp, handleHingeGeo, matGalvanizedSteel, [0, 0.09, 0.025]);
      addMesh(handleGrp, handleGripGeo, matChromeWire, [0, 0, 0.015]);
      addMesh(handleGrp, handleGripSleeveGeo, matCornerMetal, [0, -0.16, 0.06]);

      for (const rx of [-0.29, 0.29]) {
        for (const ry of [-0.24, 0.24]) {
          addMesh(handleGrp, rivetGeo, matChromeWire, [rx, ry, 0.026], [0, 0, 0], false);
        }
      }
    }
  }

  // ============================================================================
  // 8. REAR GALVANIZED STEEL BULKHEAD, PERFORATED FAN GRILLE & I/O PORTS
  // ============================================================================
  const rearFaceZ = -hd - 0.006;

  // Recessed galvanized steel backplate covering both tiers
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(DS.width - 0.36, DS.height - 0.28, 0.05, 0.04, 0.012, 2)),
    matGalvanizedSteel,
    [0, bodyCenterY, rearFaceZ + 0.018],
  );

  // 8A. Enlarged True Hollowed Perforated Cooling Fan Grille (Upper-Left in Back View = +X)
  const fanLocalX = 0.72;
  const fanLocalY = topY - 0.86; // 3.38
  const fanPlateW = 1.02;
  const fanPlateH = 1.02;

  // Dark recessed fan cavity & fan impeller behind the grille
  addMesh(
    unitRoot,
    trackGeo(new THREE.BoxGeometry(fanPlateW - 0.07, fanPlateH - 0.07, 0.012)),
    matFanCavity,
    [fanLocalX, fanLocalY, rearFaceZ - 0.012],
    [0, 0, 0],
    false,
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16)).rotateX(Math.PI / 2),
    matRubber,
    [fanLocalX, fanLocalY, rearFaceZ - 0.018],
    [0, 0, 0],
    false,
  );
  for (let b = 0; b < 5; b++) {
    const ang = (b / 5) * Math.PI * 2;
    addMesh(
      unitRoot,
      trackGeo(new THREE.BoxGeometry(0.13, 0.29, 0.008)),
      matRubber,
      [fanLocalX + Math.cos(ang) * 0.22, fanLocalY + Math.sin(ang) * 0.22, rearFaceZ - 0.019],
      [0.2, 0, ang - Math.PI / 2],
      false,
    );
  }

  // Perforated steel grille with 60 real hollowed cutout holes seated cleanly over the dark cavity
  const fanSlots: CutoutSlot[] = [];
  const gridN = 8;
  const holePitch = 0.095;
  const halfSpan = ((gridN - 1) * holePitch) / 2;
  for (let r = 0; r < gridN; r++) {
    for (let c = 0; c < gridN; c++) {
      if ((r === 0 || r === gridN - 1) && (c === 0 || c === gridN - 1)) continue;
      fanSlots.push({
        x: -halfSpan + c * holePitch,
        y: -halfSpan + r * holePitch,
        w: 0.056,
        h: 0.056,
        r: 0.02,
      });
    }
  }
  addMesh(
    unitRoot,
    trackGeo(
      createPerforatedPanelGeometry(fanPlateW, fanPlateH, 0.032, 0.045, 0.003, fanSlots),
    ),
    matGalvanizedSteel,
    [fanLocalX, fanLocalY, rearFaceZ - 0.046],
    [0, Math.PI, 0],
  );
  for (const fx of [-0.41, 0.41]) {
    for (const fy of [-0.41, 0.41]) {
      addMesh(
        unitRoot,
        rivetGeo,
        matChromeWire,
        [fanLocalX + fx, fanLocalY + fy, rearFaceZ - 0.049],
        [0, 0, 0],
        false,
      );
    }
  }

  // 8B. Lower Rear Recessed Service & Interface Plate (Barcode, FCC, Ground, DB-25, 8-pin DIN)
  const ioPlateY = baseY + 0.74; // 0.86
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(2.76, 0.88, 0.045, 0.025, 0.01, 2)),
    matCornerMetal,
    [0, ioPlateY, rearFaceZ - 0.002],
  );
  for (const sx of [-1.28, 1.28]) {
    for (const sy of [-0.36, 0.36]) {
      addMesh(
        unitRoot,
        rivetGeo,
        matChromeWire,
        [sx, ioPlateY + sy, rearFaceZ - 0.026],
        [0, 0, 0],
        false,
      );
    }
  }

  // Barcode + FCC upper sticker
  addMesh(
    unitRoot,
    trackGeo(new THREE.PlaneGeometry(2.46, 0.36)),
    makeDecalMat(textures.diskBackSticker, 0.45),
    [0, ioPlateY + 0.20, rearFaceZ - 0.028],
    [0, Math.PI, 0],
    false,
  );

  // Port legend silkscreen
  addMesh(
    unitRoot,
    trackGeo(new THREE.PlaneGeometry(2.46, 0.26)),
    makeDecalMat(textures.diskPortLabel, 0.48, true),
    [0, ioPlateY - 0.04, rearFaceZ - 0.028],
    [0, Math.PI, 0],
    false,
  );

  const portY = baseY + 0.50; // 0.62 world Y — matches CABLE_ANCHORS.diskBoxPort.y exactly!

  // Left (+X local): Grounding Lug Post
  addMesh(
    unitRoot,
    trackGeo(new THREE.CylinderGeometry(0.072, 0.072, 0.045, 6)).rotateX(Math.PI / 2),
    matChromeWire,
    [0.98, portY, rearFaceZ - 0.032],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 12)).rotateX(Math.PI / 2),
    matBrassPin,
    [0.98, portY, rearFaceZ - 0.044],
  );

  // Center (x = 0): "TO WORKSTATION" DB-25 Metallic Socket
  addMesh(
    unitRoot,
    trackGeo(createBeveledBoxGeometry(0.86, 0.20, 0.06, 0.025, 0.008, 2)),
    matChromeWire,
    [0, portY, rearFaceZ - 0.034],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.BoxGeometry(0.70, 0.125, 0.055)),
    matDarkTrim,
    [0, portY, rearFaceZ - 0.048],
  );
  for (const sx of [-0.39, 0.39]) {
    addMesh(
      unitRoot,
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6)).rotateX(Math.PI / 2),
      matChromeWire,
      [sx, portY, rearFaceZ - 0.056],
    );
  }

  // Right (-X local): Circular 8-pin DIN / Auxiliary Socket
  addMesh(
    unitRoot,
    trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.05, 18)).rotateX(Math.PI / 2),
    matChromeWire,
    [-0.98, portY, rearFaceZ - 0.034],
  );
  addMesh(
    unitRoot,
    trackGeo(new THREE.CylinderGeometry(0.070, 0.070, 0.055, 16)).rotateX(Math.PI / 2),
    matDarkTrim,
    [-0.98, portY, rearFaceZ - 0.044],
  );

  // ============================================================================
  // 9. SHIELDED DB-25 DATA TRUNK CABLE CONNECTING DISK BOX TO WORKSTATION PC
  // ============================================================================
  const cableVectors = DISK_BOX_CABLE_SPINE.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const cableCurve = new THREE.CatmullRomCurve3(cableVectors);
  addMesh(
    cablesGroup,
    trackGeo(new THREE.TubeGeometry(cableCurve, 84, 0.046, 12, false)),
    matDataCable,
  );

  // Molded DB-25 Plug Hood + Strain Relief + Dual Chrome Thumbscrews at BOTH ports
  const addDb25PlugHood = (anchor: { x: number; y: number; z: number }) => {
    const plugGrp = new THREE.Group();
    plugGrp.position.set(anchor.x, anchor.y, anchor.z);
    cablesGroup.add(plugGrp);

    addMesh(
      plugGrp,
      trackGeo(createBeveledBoxGeometry(0.76, 0.19, 0.24, 0.025, 0.012, 2)),
      matPlugHood,
      [0, 0, -0.09],
    );
    addMesh(
      plugGrp,
      trackGeo(new THREE.CylinderGeometry(0.062, 0.082, 0.16, 14)).rotateX(Math.PI / 2),
      matDataCable,
      [0, 0, -0.24],
    );
    for (const sx of [-0.34, 0.34]) {
      addMesh(
        plugGrp,
        trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.22, 12)).rotateX(Math.PI / 2),
        matChromeWire,
        [sx, 0, -0.10],
      );
    }
  };

  addDb25PlugHood(CABLE_ANCHORS.diskBoxPort);
  addDb25PlugHood(CABLE_ANCHORS.desktopDiskPort);

  // ============================================================================
  // 10. INTERACTIVE CARTRIDGE SLIDE, BUTTON SPRING & LED STATE METHODS (20 SLOTS)
  // ============================================================================
  const triggerButtonPress = (diskIndex: number) => {
    if (diskIndex < 0 || diskIndex >= DISK_CARTRIDGES.length) return;
    buttonPress[diskIndex] = 1.0;
    buttonDepress[diskIndex] = Math.max(buttonDepress[diskIndex], 0.048);
    buttonMeshes[diskIndex].position.z = btnBaseZ - buttonDepress[diskIndex];
  };

  const stepDiskAnimations = (dt: number, activeDiskIndex: number | null): boolean => {
    let moving = false;

    for (let i = 0; i < DISK_CARTRIDGES.length; i++) {
      // Active cartridge sinks deeply inward (-0.24) into the bay when its button is pressed
      const targetSlide = activeDiskIndex === i ? -0.24 : 0;
      if (Math.abs(cartridgeSlideZ[i] - targetSlide) > 0.0015) {
        cartridgeSlideZ[i] = THREE.MathUtils.damp(cartridgeSlideZ[i], targetSlide, 12, dt);
        if (Math.abs(cartridgeSlideZ[i] - targetSlide) < 0.002) {
          cartridgeSlideZ[i] = targetSlide;
        } else {
          moving = true;
        }
        cartridgeGroups[i].position.z = cartridgeSlideZ[i];
      }

      if (buttonPress[i] > 0.01) {
        buttonPress[i] = THREE.MathUtils.damp(buttonPress[i], 0, 14, dt);
        moving = true;
      } else {
        buttonPress[i] = 0;
      }

      // Active slot button stays visibly depressed (0.042) with transient click over-travel
      const targetDepress = (activeDiskIndex === i ? 0.042 : 0) + buttonPress[i] * 0.012;
      if (Math.abs(buttonDepress[i] - targetDepress) > 0.0008) {
        buttonDepress[i] = THREE.MathUtils.damp(buttonDepress[i], targetDepress, 14, dt);
        if (Math.abs(buttonDepress[i] - targetDepress) < 0.001) {
          buttonDepress[i] = targetDepress;
        } else {
          moving = true;
        }
        buttonMeshes[i].position.z = btnBaseZ - buttonDepress[i];
      }
    }

    return moving;
  };

  const updateDiskLeds = (
    elapsedSec: number,
    powered: boolean,
    activeDiskIndex: number | null,
    boostActive: boolean,
  ) => {
    for (let i = 0; i < DISK_CARTRIDGES.length; i++) {
      const ledMat = diskLedMats[i];
      const haloMat = diskHaloMats[i];

      if (!powered) {
        ledMat.color.copy(LED_OFF_COLOR);
        ledMat.emissiveIntensity = 0.02;
        haloMat.opacity = 0;
        continue;
      }

      if (activeDiskIndex === i) {
        const flicker = boostActive
          ? 0.85 + 0.15 * Math.sin(elapsedSec * 28.0)
          : 0.78 + 0.22 * (0.5 + 0.5 * Math.sin(elapsedSec * 7.4 + i));
        ledMat.color.copy(LED_OFF_COLOR).lerp(LED_ACTIVE_GREEN, flicker);
        ledMat.emissive.copy(LED_ACTIVE_GREEN);
        ledMat.emissiveIntensity = 0.45 + flicker * 2.9;
        haloMat.color.setHex(0x36ff7a);
        haloMat.opacity = flicker * 0.82;
      } else {
        ledMat.color.copy(LED_OFF_COLOR);
        ledMat.emissiveIntensity = 0.03;
        haloMat.opacity = 0;
      }
    }
  };

  return {
    triggerButtonPress,
    stepDiskAnimations,
    updateDiskLeds,
  };
}
