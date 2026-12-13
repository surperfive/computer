import * as THREE from 'three';
import {
  CABLE_ANCHORS,
  CrtScreenState,
  DEFAULT_CRT_SCREEN_STATE,
  DISK_CARTRIDGES,
  ExplodedOffsets,
  HardwareControlId,
  KEYBOARD_CORD_SPINE,
  PatinaPreset,
  RETRO_PROMPT_PRESETS,
  ShadingMode,
  TextureSourceMode,
  WORKSTATION_DIMS,
  applyKeyToCrtState,
  computeLedPulseState,
  generateCoiledCordPoints,
  toggleDiskSelection,
} from '../model/dimensions';
import { buildDiskStorageUnit } from './buildDiskStorage';
import {
  CutoutSlot,
  createBeveledBoxGeometry,
  createCurvedCrtGeometry,
  createDesktopChinGeometry,
  createHollowBezelGeometry,
  createKeyboardWedgeGeometry,
  createLoftedCrtShellGeometry,
  createPerforatedPanelGeometry,
  createSculptedKeycapGeometry,
} from './geometryHelpers';
import {
  AtlasTextureOverrides,
  KEYCAP_LEGEND_LIST,
  ProceduralTexturePack,
  buildAbsPlasticTextures,
  buildAtlasTextureOverrides,
  buildGalvanizedSteelTextures,
} from './textures';

export interface WorkstationParts {
  monitorBezel: THREE.Group;
  crtGlass: THREE.Group;
  monitorShell: THREE.Group;
  monitorStand: THREE.Group;
  desktopTopCover: THREE.Group;
  desktopFrontBezel: THREE.Group;
  desktopRearPanel: THREE.Group;
  desktopBase: THREE.Group;
  keyboard: THREE.Group;
  diskStorage: THREE.Group;
  cables: THREE.Group;
}

export interface WorkstationHandle {
  root: THREE.Group;
  parts: WorkstationParts;
  applyExplodedOffsets: (offsets: ExplodedOffsets) => void;
  setShadingMode: (mode: ShadingMode) => void;
  setAppearance: (
    source: TextureSourceMode,
    patina: PatinaPreset,
    maxAnisotropy: number,
    atlasImg: HTMLImageElement | null,
  ) => void;
  setCrtPower: (on: boolean) => void;
  updateLedAnimation: (elapsedSec: number, powered: boolean) => void;
  interactiveTargets: THREE.Object3D[];
  resolveHit: (hit: THREE.Intersection) =>
    | { kind: 'key'; globalIdx: number; label: string }
    | { kind: 'control'; controlId: HardwareControlId }
    | { kind: 'disk'; diskIndex: number; source: 'cartridge' | 'button' }
    | { kind: 'crtScreen' }
    | null;
  triggerKeyByIndex: (globalIdx: number) => string;
  triggerKeyByPhysicalKey: (physicalKey: string) => string | null;
  triggerControl: (controlId: HardwareControlId) => {
    controlId: HardwareControlId;
    togglePower?: boolean;
    mounted?: boolean;
    pageDelta?: -1 | 1;
  };
  triggerDiskByIndex: (diskIndex: number) => {
    diskIndex: number;
    mounted: boolean;
    slotCode: string;
    title: string;
  };
  setActiveDiskPageIndex: (pageIndex: number) => void;
  setCrtPageNumber: (pageNumber: number | null) => void;
  stepInteractions: (dt: number) => boolean;
  getTriangleCount: () => number;
  dispose: () => void;
}

const LED_GREEN_OFF = new THREE.Color(0x0b2110);
const LED_GREEN_LIT = new THREE.Color(0x28ff68);
const LED_DRIVE_OFF = new THREE.Color(0x280d03);
const LED_DRIVE_LIT = new THREE.Color(0xff6200);
const LED_TURBO_OFF = new THREE.Color(0x2d1b04);
const LED_TURBO_LIT = new THREE.Color(0xffae00);
const LED_FLOPPY_OFF = new THREE.Color(0x260803);
const LED_FLOPPY_LIT = new THREE.Color(0xff3408);

/**
 * Builds the entire photorealistic AIGC Workstation 1985 hard-surface 3D model,
 * faithful to the Front, Right Side, and Back 3-view blueprint.
 */
export function buildRetroWorkstation(
  textures: ProceduralTexturePack,
  isSoftwareGl: boolean,
): WorkstationHandle {
  const root = new THREE.Group();
  root.name = 'AIGC_Workstation_1985';

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };
  let activeAtlasOverrides: AtlasTextureOverrides | null = null;
  let activeDynamicAbs: ReturnType<typeof buildAbsPlasticTextures> | null = null;
  let activeDynamicSteel: ReturnType<typeof buildGalvanizedSteelTextures> | null = null;

  // ============================================================================
  // 1. CALIBRATED PBR MATERIAL LIBRARY
  // ============================================================================
  const matAbsPrimary = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.absColor,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: textures.absRoughness,
      roughness: 0.9,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.32,
      vertexColors: true,
    }),
  );

  const matAbsWeatheredPanel = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.absWeatheredPanel,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.46, 0.46),
      roughnessMap: textures.absRoughness,
      roughness: 0.94,
      metalness: 0.02,
      clearcoat: 0.08,
      clearcoatRoughness: 0.38,
      vertexColors: true,
    }),
  );

  const matAbsDarker = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0bc98,
      map: textures.absColor,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.56,
      metalness: 0.02,
      vertexColors: true,
    }),
  );

  const matRecessShadow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26201a,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );

  const matDarkTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d1c1a,
      roughness: 0.52,
      metalness: 0.08,
    }),
  );

  const matRubber = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181819,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );

  const matCableBlack = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f2022,
      roughness: 0.44,
      metalness: 0.06,
    }),
  );

  const matCableBeige = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8c5a2,
      roughness: 0.4,
      metalness: 0.02,
      clearcoat: 0.22,
      clearcoatRoughness: 0.26,
    }),
  );

  const matGalvanizedSteel = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.steelColor,
      normalMap: textures.steelNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      metalness: 0.72,
      roughness: 0.36,
      anisotropy: 0.42,
      clearcoat: 0.1,
      clearcoatRoughness: 0.34,
      envMapIntensity: 1.55,
    }),
  );

  const matChromeWire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce0e2,
      metalness: 0.96,
      roughness: 0.14,
      envMapIntensity: 1.45,
    }),
  );

  const matBrassPin = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a85c,
      metalness: 0.92,
      roughness: 0.24,
    }),
  );

  const matRedSwitch = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb51f18,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    }),
  );

  const matPortMagenta = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8e3b76, roughness: 0.46, metalness: 0.05 }),
  );
  const matPortTeal = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2c786c, roughness: 0.46, metalness: 0.05 }),
  );
  const matPortBlue = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2c6882, roughness: 0.46, metalness: 0.05 }),
  );
  const matPortGreenPs2 = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b8c4f, roughness: 0.42, metalness: 0.05 }),
  );

  const matKeyAlpha = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbba482,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.52,
      metalness: 0.02,
      vertexColors: true,
    }),
  );
  const matKeyMod = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8a775d,
      normalMap: textures.absNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.54,
      metalness: 0.02,
      vertexColors: true,
    }),
  );
  const matKeyLegend = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.keyLegendsAtlas,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.52,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  // CRT Phosphor & Outer Glass (true-color toneMapped=false display + custom GLSL electron-beam shader)
  const crtShaderUniforms = {
    uCrtTime: { value: 0 },
    uCrtPowered: { value: 1 },
  };
  const matCrtScreen = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf7f7f7,
      map: textures.crtScreen,
      toneMapped: false,
    }),
  );
  matCrtScreen.onBeforeCompile = (shader) => {
    shader.uniforms.uCrtTime = crtShaderUniforms.uCrtTime;
    shader.uniforms.uCrtPowered = crtShaderUniforms.uCrtPowered;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_pars_fragment>',
        `#include <map_pars_fragment>
        uniform float uCrtTime;
        uniform float uCrtPowered;`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 crtCentered = vMapUv - vec2(0.5);
          float crtR2 = dot(crtCentered, crtCentered);
          vec2 crtWarpUv = clamp(vMapUv + crtCentered * crtR2 * 0.055, vec2(0.002), vec2(0.998));
          float hSyncTwitch = smoothstep(0.96, 1.0, sin(uCrtTime * 1.35 + sin(uCrtTime * 4.7))) * sin(crtWarpUv.y * 42.0 + uCrtTime * 29.0) * 0.00055 * uCrtPowered;
          crtWarpUv.x = clamp(crtWarpUv.x + hSyncTwitch, 0.002, 0.998);
          float rgbSplit = (0.0006 + crtR2 * 0.0022) * uCrtPowered;
          float crtR = texture2D(map, clamp(crtWarpUv + vec2(rgbSplit, 0.0), vec2(0.001), vec2(0.999))).r;
          float crtG = texture2D(map, crtWarpUv).g;
          float crtB = texture2D(map, clamp(crtWarpUv - vec2(rgbSplit, 0.0), vec2(0.001), vec2(0.999))).b;
          vec4 sampledDiffuseColor = vec4(crtR, crtG, crtB, texture2D(map, crtWarpUv).a);

          float scanline = mix(1.0, 0.91 + 0.09 * sin(crtWarpUv.y * 560.0 * 3.14159265), uCrtPowered);
          float triadPhase = fract(crtWarpUv.x * 220.0);
          vec3 grille = mix(
            vec3(1.0),
            vec3(
              0.95 + 0.12 * smoothstep(0.0, 0.34, 1.0 - abs(triadPhase - 0.17) * 3.0),
              0.95 + 0.12 * smoothstep(0.0, 0.34, 1.0 - abs(triadPhase - 0.50) * 3.0),
              0.95 + 0.12 * smoothstep(0.0, 0.34, 1.0 - abs(triadPhase - 0.83) * 3.0)
            ),
            0.55 * uCrtPowered
          );

          float beamPos = fract(-uCrtTime * 0.21);
          float distBehindBeam = fract(crtWarpUv.y - beamPos);
          float beamLead = exp(-distBehindBeam * 90.0) * 0.085;
          float beamTail = exp(-distBehindBeam * 14.0) * 0.032;
          float beamGlow = (beamLead + beamTail) * uCrtPowered;

          float vig = 1.0 - smoothstep(0.18, 0.56, crtR2) * 0.22;
          vec3 crtRgb = sampledDiffuseColor.rgb * scanline * grille * vig + sampledDiffuseColor.rgb * beamGlow + vec3(0.018, 0.013, 0.008) * beamLead;
          diffuseColor *= vec4(crtRgb, sampledDiffuseColor.a);
        #endif`,
      );
  };

  const matCrtGlassCover = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x070a0d,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 0.88,
      clearcoatRoughness: 0.05,
      ior: 1.48,
      reflectivity: 0.68,
      envMapIntensity: 0.68,
      transparent: true,
      opacity: isSoftwareGl ? 0.045 : 0.075,
      depthWrite: false,
    }),
  );

  const matLedMonitorGreen = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x28ff68,
      emissive: 0x22ff5e,
      emissiveIntensity: 1.6,
      roughness: 0.16,
    }),
  );
  const matLedPower = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x28ff68,
      emissive: 0x22ff5e,
      emissiveIntensity: 1.8,
      roughness: 0.16,
    }),
  );
  const matLedDrive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6200,
      emissive: 0xff5a00,
      emissiveIntensity: 2.2,
      roughness: 0.14,
    }),
  );
  const matLedTurbo = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffae00,
      emissive: 0xffa600,
      emissiveIntensity: 1.6,
      roughness: 0.16,
    }),
  );
  const matLedFloppy = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3408,
      emissive: 0xff3008,
      emissiveIntensity: 1.8,
      roughness: 0.14,
    }),
  );

  const makeHaloMat = (colorHex: number) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.ledGlowHalo,
        color: colorHex,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );

  const matHaloMonitor = makeHaloMat(0x38ff78);
  const matHaloPower = makeHaloMat(0x38ff78);
  const matHaloDrive = makeHaloMat(0xff6e14);
  const matHaloTurbo = makeHaloMat(0xffba28);
  const matHaloFloppy = makeHaloMat(0xff4214);
  const haloMeshes: THREE.Mesh[] = [];

  // Decal materials (with polygonOffset to prevent any coplanar Z-fighting)
  const makeDecalMat = (map: THREE.CanvasTexture, transparent = false, rough = 0.45) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map,
        transparent,
        roughness: rough,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

  const matDecalIbmFront = makeDecalMat(textures.ibmFrontLogo, false, 0.42);
  const matDecalMonTopLeft = makeDecalMat(textures.monitorTopLeftLabel, true, 0.5);
  const matDecalMonPlaque = makeDecalMat(textures.monitorBottomPlaque, false, 0.42);
  const matDecalDesktopPrompt = makeDecalMat(textures.desktopPromptStrip, false, 0.42);
  const matDecalDesktopHdr = makeDecalMat(textures.desktopRightHeader, false, 0.36);
  const matDecalDesktopLed = makeDecalMat(textures.desktopLedLegend, false, 0.55);
  const matDecalKbRight = makeDecalMat(textures.keyboardRightLabel, true, 0.5);
  const matDecalRearIbm = makeDecalMat(textures.rearIbmSpecSticker, false, 0.48);
  const matDecalRearWarn = makeDecalMat(textures.rearWarningFccSticker, false, 0.4);
  const matDecalRearBarV = makeDecalMat(textures.rearBarcodeVertical, false, 0.48);

  // Inspection materials (Clay & Wireframe)
  const matClay = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd2d5da,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );
  const matWireframe = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x2a3444,
      wireframe: true,
    }),
  );

  // ============================================================================
  // 2. SUB-ASSEMBLY GROUPS (FOR EXPLODED VIEW)
  // ============================================================================
  const parts: WorkstationParts = {
    monitorBezel: new THREE.Group(),
    crtGlass: new THREE.Group(),
    monitorShell: new THREE.Group(),
    monitorStand: new THREE.Group(),
    desktopTopCover: new THREE.Group(),
    desktopFrontBezel: new THREE.Group(),
    desktopRearPanel: new THREE.Group(),
    desktopBase: new THREE.Group(),
    keyboard: new THREE.Group(),
    diskStorage: new THREE.Group(),
    cables: new THREE.Group(),
  };

  Object.entries(parts).forEach(([name, grp]) => {
    grp.name = name;
    root.add(grp);
  });

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot: [number, number, number] = [0, 0, 0],
    castShadow = true,
  ) => {
    if ((mat as THREE.MeshStandardMaterial).vertexColors && !geo.attributes.color) {
      const count = geo.attributes.position.count;
      const colors = new Float32Array(count * 3).fill(1);
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const interactiveTargets: THREE.Object3D[] = [];
  const registerControlMesh = (mesh: THREE.Mesh, controlId: HardwareControlId) => {
    mesh.userData.controlId = controlId;
    interactiveTargets.push(mesh);
    return mesh;
  };

  const D = WORKSTATION_DIMS;

  // ============================================================================
  // 3. BUILD CRT MONITOR FRONT BEZEL & CONTROLS
  // ============================================================================
  const monCenterY = D.monitor.baseY + D.monitor.height / 2;
  const monFrontCenterZ = D.monitor.frontFaceZ - D.monitor.frontDepth / 2;
  const screenY = monCenterY + D.monitor.screenOffsetY;
  const screenW = D.monitor.screenWidth;
  const screenH = D.monitor.screenHeight;

  // Hollow beveled outer bezel (slimmed borders so the CRT screen dominates the front face)
  const bezelGeo = trackGeo(
    createHollowBezelGeometry(
      D.monitor.width,
      D.monitor.height,
      screenW + 0.20,
      screenH + 0.20,
      D.monitor.frontDepth,
      D.monitor.screenOffsetY,
      0.14,
      0.14,
      0.06,
    ),
  );
  addMesh(parts.monitorBezel, bezelGeo, matAbsPrimary, [0, monCenterY, monFrontCenterZ]);

  // Stepped inner recessed CRT bezel surround (gives realistic depth shadow around screen)
  const innerSurroundGeo = trackGeo(
    createHollowBezelGeometry(
      screenW + 0.38,
      screenH + 0.38,
      screenW + 0.06,
      screenH + 0.06,
      0.24,
      0,
      0.14,
      0.14,
      0.03,
    ),
  );
  addMesh(parts.monitorBezel, innerSurroundGeo, matAbsDarker, [
    0,
    screenY,
    D.monitor.frontFaceZ - 0.18,
  ]);

  // Dark inner CRT masking rim
  const maskRimGeo = trackGeo(
    createHollowBezelGeometry(
      screenW + 0.22,
      screenH + 0.22,
      screenW,
      screenH,
      0.16,
      0,
      0.14,
      0.14,
      0.02,
    ),
  );
  addMesh(parts.monitorBezel, maskRimGeo, matDarkTrim, [
    0,
    screenY,
    D.monitor.frontFaceZ - 0.26,
  ]);

  // Top-left "AIGC WORKSTATION" print
  const topLabelY = monCenterY + D.monitor.height / 2 - 0.15;
  addMesh(
    parts.monitorBezel,
    trackGeo(new THREE.PlaneGeometry(1.18, 0.14)),
    matDecalMonTopLeft,
    [-1.66, topLabelY, D.monitor.frontFaceZ + 0.006],
    [0, 0, 0],
    false,
  );

  // Top-right small dark diagonal stripe badge (////)
  addMesh(
    parts.monitorBezel,
    trackGeo(createBeveledBoxGeometry(0.32, 0.12, 0.03, 0.02, 0.008, 2)),
    matDarkTrim,
    [2.04, topLabelY, D.monitor.frontFaceZ - 0.005],
  );
  for (let i = 0; i < 4; i++) {
    addMesh(
      parts.monitorBezel,
      trackGeo(new THREE.BoxGeometry(0.026, 0.085, 0.015)),
      matAbsPrimary,
      [1.95 + i * 0.056, topLabelY, D.monitor.frontFaceZ + 0.01],
      [0, 0, -0.22],
      false,
    );
  }

  // Bottom-left IBM striped emblem
  addMesh(
    parts.monitorBezel,
    trackGeo(new THREE.PlaneGeometry(0.34, 0.17)),
    matDecalIbmFront,
    [-1.98, D.monitor.baseY + 0.25, D.monitor.frontFaceZ + 0.008],
    [0, 0, 0],
    false,
  );

  // Bottom-center "AI IMAGE GENERATION IV" plaque
  addMesh(
    parts.monitorBezel,
    trackGeo(createBeveledBoxGeometry(1.48, 0.21, 0.04, 0.02, 0.01, 2)),
    matAbsDarker,
    [-0.32, D.monitor.baseY + 0.24, D.monitor.frontFaceZ - 0.004],
  );
  addMesh(
    parts.monitorBezel,
    trackGeo(new THREE.PlaneGeometry(1.42, 0.18)),
    matDecalMonPlaque,
    [-0.32, D.monitor.baseY + 0.24, D.monitor.frontFaceZ + 0.018],
    [0, 0, 0],
    false,
  );

  // Bottom-right monitor dual tactile page-turn buttons (Prev ◀ / Next ▶) + center status LED
  const ctrlY = D.monitor.baseY + 0.24;
  const ctrlCenterX = 1.54;
  const monPageBtnBaseZ = D.monitor.frontFaceZ + 0.032;

  // Recessed warm-beige control bezel plate
  addMesh(
    parts.monitorBezel,
    trackGeo(createBeveledBoxGeometry(0.95, 0.2, 0.05, 0.02, 0.01, 2)),
    matAbsDarker,
    [ctrlCenterX, ctrlY, D.monitor.frontFaceZ - 0.012],
  );
  // Crisp dark switch well framing both buttons and center LED
  addMesh(
    parts.monitorBezel,
    trackGeo(new THREE.BoxGeometry(0.84, 0.146, 0.016)),
    matRecessShadow,
    [ctrlCenterX, ctrlY, D.monitor.frontFaceZ + 0.008],
    [0, 0, 0],
    false,
  );

  const createPageArrowGeometry = (direction: -1 | 1): THREE.ExtrudeGeometry => {
    const shape = new THREE.Shape();
    if (direction === -1) {
      shape.moveTo(-0.044, 0);
      shape.lineTo(0.036, 0.036);
      shape.lineTo(0.036, -0.036);
      shape.closePath();
    } else {
      shape.moveTo(0.044, 0);
      shape.lineTo(-0.036, -0.036);
      shape.lineTo(-0.036, 0.036);
      shape.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  const pageBtnGeo = trackGeo(createBeveledBoxGeometry(0.365, 0.124, 0.052, 0.014, 0.007, 2));

  // Left (Previous Page ◀) tactile button
  const monPagePrevMesh = registerControlMesh(
    addMesh(
      parts.monitorBezel,
      pageBtnGeo,
      matAbsPrimary,
      [ctrlCenterX - 0.222, ctrlY, monPageBtnBaseZ],
    ),
    'monPagePrev',
  );
  registerControlMesh(
    addMesh(
      monPagePrevMesh,
      createPageArrowGeometry(-1),
      matDarkTrim,
      [-0.004, 0, 0.025],
      [0, 0, 0],
      false,
    ),
    'monPagePrev',
  );

  // Right (Next Page ▶) tactile button
  const monPageNextMesh = registerControlMesh(
    addMesh(
      parts.monitorBezel,
      pageBtnGeo,
      matAbsPrimary,
      [ctrlCenterX + 0.222, ctrlY, monPageBtnBaseZ],
    ),
    'monPageNext',
  );
  registerControlMesh(
    addMesh(
      monPageNextMesh,
      createPageArrowGeometry(1),
      matDarkTrim,
      [0.004, 0, 0.025],
      [0, 0, 0],
      false,
    ),
    'monPageNext',
  );

  // Centered slim vertical green power/ready status LED between the two page buttons
  addMesh(
    parts.monitorBezel,
    trackGeo(new THREE.BoxGeometry(0.024, 0.072, 0.018)),
    matLedMonitorGreen,
    [ctrlCenterX, ctrlY, D.monitor.frontFaceZ + 0.014],
    [0, 0, 0],
    false,
  );
  haloMeshes.push(
    addMesh(
      parts.monitorBezel,
      trackGeo(new THREE.PlaneGeometry(0.075, 0.12)),
      matHaloMonitor,
      [ctrlCenterX, ctrlY, D.monitor.frontFaceZ + 0.025],
      [0, 0, 0],
      false,
    ),
  );

  // Right-side bezel thumbwheel & recessed vertical rocker (visible in Side View!)
  addMesh(
    parts.monitorBezel,
    trackGeo(createBeveledBoxGeometry(0.05, 0.42, 0.24, 0.02, 0.01, 2)),
    matAbsDarker,
    [D.monitor.width / 2 - 0.01, D.monitor.baseY + 0.65, monFrontCenterZ + 0.1],
  );
  const monSideRockerMesh = registerControlMesh(
    addMesh(
      parts.monitorBezel,
      trackGeo(createBeveledBoxGeometry(0.06, 0.18, 0.12, 0.015, 0.008, 2)),
      matAbsPrimary,
      [D.monitor.width / 2 + 0.01, D.monitor.baseY + 0.56, monFrontCenterZ + 0.1],
    ),
    'monSideRocker',
  );

  // ============================================================================
  // 4. CURVED CRT PHOSPHOR SCREEN & OUTER GLASS
  // ============================================================================
  const screenZ = D.monitor.frontFaceZ - 0.34;

  const crtPhosphorGeo = trackGeo(createCurvedCrtGeometry(screenW + 0.10, screenH + 0.08, 0.20, 28, 22));
  const phosphorMesh = addMesh(parts.crtGlass, crtPhosphorGeo, matCrtScreen, [0, screenY, screenZ], [0, 0, 0], false);
  phosphorMesh.userData.isCrtScreen = true;

  const crtGlassGeo = trackGeo(createCurvedCrtGeometry(screenW + 0.12, screenH + 0.10, 0.215, 28, 22));
  const glassMesh = addMesh(
    parts.crtGlass,
    crtGlassGeo,
    matCrtGlassCover,
    [0, screenY, screenZ + 0.025],
    [0, 0, 0],
    false,
  );
  glassMesh.renderOrder = 5;
  glassMesh.userData.isCrtScreen = true;
  interactiveTargets.push(glassMesh);

  // ============================================================================
  // 5. TAPERED CRT REAR SHELL, VENT LOUVERS & IBM SPEC PLATE
  // ============================================================================
  const seamZ = D.monitor.frontFaceZ - D.monitor.frontDepth + 0.02;
  const backFaceZ = seamZ - D.monitor.rearMidDepth - D.monitor.rearBackDepth;

  // Recessed seam shadow collar between bezel and rear shell
  addMesh(
    parts.monitorShell,
    trackGeo(createBeveledBoxGeometry(D.monitor.width - 0.08, D.monitor.height - 0.08, 0.08, 0.12, 0.02, 2)),
    matRecessShadow,
    [0, monCenterY, seamZ],
  );

  // Lofted tapered rear housing with true cutout windows for perforated side & top cooling louvers
  const crtRings = [
    { z: seamZ - 0.02, w: D.monitor.width - 0.04, h: D.monitor.height - 0.04, cy: monCenterY, r: 0.14 },
    { z: seamZ - 0.25, w: D.monitor.width - 0.12, h: D.monitor.height - 0.12, cy: monCenterY, r: 0.16 },
    { z: seamZ - D.monitor.rearMidDepth, w: 3.74, h: 3.12, cy: monCenterY - 0.14, r: 0.22 },
    { z: backFaceZ + 0.18, w: D.monitor.rearBackWidth + 0.08, h: D.monitor.rearBackHeight + 0.08, cy: monCenterY - 0.22, r: 0.22 },
    { z: backFaceZ, w: D.monitor.rearBackWidth - 0.1, h: D.monitor.rearBackHeight - 0.1, cy: monCenterY - 0.22, r: 0.16 },
    // Flat back-rim flange so the perforated center panel seats flush with zero curved-corner Z-fighting
    { z: backFaceZ, w: 2.76, h: 2.60, cy: monCenterY - 0.22, r: 0.08 },
  ];

  const sideWinMinY = monCenterY - 0.90;
  const sideWinMaxY = monCenterY + 0.46;
  const sideVMin = 0.08;
  const sideVMax = 0.92;
  const topVMin = 0.30;
  const topVMax = 0.72;
  const topHalfW = 1.18;

  const crtShellGeo = trackGeo(
    createLoftedCrtShellGeometry(crtRings, 5, {
      capBack: false,
      cutouts: [
        { ringIdx: 1, edge: 'top', vMin: topVMin, vMax: topVMax, minCoord: -topHalfW, maxCoord: topHalfW },
        { ringIdx: 2, edge: 'left', vMin: sideVMin, vMax: sideVMax, minCoord: sideWinMinY, maxCoord: sideWinMaxY },
        { ringIdx: 2, edge: 'right', vMin: sideVMin, vMax: sideVMax, minCoord: sideWinMinY, maxCoord: sideWinMaxY },
      ],
    }),
  );
  addMesh(parts.monitorShell, crtShellGeo, matAbsWeatheredPanel);

  // Inset dark interior CRT chassis liner visible through every hollowed cooling slot
  const crtInnerRings = crtRings.slice(0, 5).map((rg, idx) => ({
    z: idx === 4 ? rg.z + 0.056 : rg.z,
    w: rg.w - 0.11,
    h: rg.h - 0.11,
    cy: rg.cy,
    r: Math.max(0.06, rg.r - 0.04),
  }));
  addMesh(
    parts.monitorShell,
    trackGeo(createLoftedCrtShellGeometry(crtInnerRings, 5)),
    matRecessShadow,
    [0, 0, 0],
    [0, 0, 0],
    false,
  );

  // Rear lower protruding cable/electronics chin box (visible in Side & Back views)
  const rearLowerBoxY = D.monitor.baseY + 0.28;
  const rearLowerBoxZ = seamZ - D.monitor.rearMidDepth - 0.22;
  addMesh(
    parts.monitorShell,
    trackGeo(createBeveledBoxGeometry(2.55, 0.72, 1.35, 0.08, 0.035, 2)),
    matAbsWeatheredPanel,
    [0, rearLowerBoxY, rearLowerBoxZ],
  );

  // Shared scratch transform for instanced keycaps later in build
  const dummy = new THREE.Object3D();

  // 5A. Flush perforated backplate (true hollowed-out vertical cooling slots in 4.8cm ABS wall)
  const backSlots: CutoutSlot[] = [];
  for (let i = -8; i <= 8; i++) {
    if (i === 0) continue; // Center molded divider rib
    const sx = i * 0.116;
    backSlots.push({ x: sx, y: 1.07, w: 0.052, h: 0.21, r: 0.012 });
    backSlots.push({ x: sx, y: 0.77, w: 0.052, h: 0.22, r: 0.012 });
    backSlots.push({ x: sx, y: -0.94, w: 0.052, h: 0.24, r: 0.012 });
  }
  const backInnerRing = crtRings[5];
  addMesh(
    parts.monitorShell,
    trackGeo(
      createPerforatedPanelGeometry(
        backInnerRing.w + 0.02,
        backInnerRing.h + 0.02,
        0.048,
        backInnerRing.r,
        0.002,
        backSlots,
      ),
    ),
    matAbsWeatheredPanel,
    [0, backInnerRing.cy, backFaceZ],
    [0, Math.PI, 0],
  );

  // 5B. Flush perforated top sloped louver plate (vertical cooling slots on upper rear hood)
  const topZ1 = crtRings[1].z;
  const topY1 = crtRings[1].cy + crtRings[1].h / 2;
  const topZ2 = crtRings[2].z;
  const topY2 = crtRings[2].cy + crtRings[2].h / 2;
  const topDz = topZ1 - topZ2;
  const topDy = topY1 - topY2;
  const topSlopeLen = Math.hypot(topDz, topDy);
  const topVc = (topVMin + topVMax) / 2;
  const topWinH = (topVMax - topVMin) * topSlopeLen;
  const topSlots: CutoutSlot[] = [];
  for (let i = -8; i <= 8; i++) {
    if (i === 0) continue;
    topSlots.push({ x: i * 0.116, y: 0, w: 0.052, h: topWinH * 0.66, r: 0.012 });
  }
  addMesh(
    parts.monitorShell,
    trackGeo(
      createPerforatedPanelGeometry(
        topHalfW * 2 + 0.006,
        topWinH + 0.006,
        0.048,
        0.01,
        0.003,
        topSlots,
      ),
    ),
    matAbsWeatheredPanel,
    [0, THREE.MathUtils.lerp(topY1, topY2, topVc), THREE.MathUtils.lerp(topZ1, topZ2, topVc)],
    [-(Math.PI / 2 + Math.atan2(topDy, topDz)), 0, 0],
  );

  // 5C. Flush perforated left & right tapered side louver plates (2 cols x 10 horizontal slots)
  const sideZ2 = crtRings[2].z;
  const sideHw2 = crtRings[2].w / 2;
  const sideZ3 = crtRings[3].z;
  const sideHw3 = crtRings[3].w / 2;
  const sideDz = sideZ2 - sideZ3;
  const sideDx = sideHw2 - sideHw3;
  const sideSlopeLen = Math.hypot(sideDz, sideDx);
  const sideVc = (sideVMin + sideVMax) / 2;
  const sideWinW = (sideVMax - sideVMin) * sideSlopeLen;
  const sideWinH = sideWinMaxY - sideWinMinY;
  const sideYaw = Math.atan2(sideDx, sideDz);

  const sideSlots: CutoutSlot[] = [];
  for (let r = 0; r < 10; r++) {
    const sy = -0.56 + r * 0.125;
    for (const sx of [-0.22, 0.22]) {
      sideSlots.push({ x: sx, y: sy, w: 0.36, h: 0.042, r: 0.012 });
    }
  }
  const sideLouverGeo = trackGeo(
    createPerforatedPanelGeometry(
      sideWinW + 0.006,
      sideWinH + 0.006,
      0.048,
      0.01,
      0.003,
      sideSlots,
    ),
  );
  const sideCenterX = THREE.MathUtils.lerp(sideHw2, sideHw3, sideVc);
  const sideCenterZ = THREE.MathUtils.lerp(sideZ2, sideZ3, sideVc);
  const sideCenterY = (sideWinMinY + sideWinMaxY) / 2;

  for (const side of [-1, 1]) {
    addMesh(
      parts.monitorShell,
      sideLouverGeo,
      matAbsWeatheredPanel,
      [side * sideCenterX, sideCenterY, sideCenterZ],
      [0, side * (Math.PI / 2 + sideYaw), 0],
    );
  }

  // Rear Recessed IBM Spec Sticker (exact center of Back View)
  addMesh(
    parts.monitorShell,
    trackGeo(createBeveledBoxGeometry(1.18, 0.96, 0.04, 0.03, 0.01, 2)),
    matAbsDarker,
    [0, monCenterY - 0.26, backFaceZ - 0.01],
  );
  addMesh(
    parts.monitorShell,
    trackGeo(new THREE.PlaneGeometry(1.1, 0.88)),
    matDecalRearIbm,
    [0, monCenterY - 0.26, backFaceZ - 0.035],
    [0, Math.PI, 0],
    false,
  );

  // Rear 6 Recessed Screw Bosses + Chrome Screw Heads (exact Back View detail!)
  const screwGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14));
  screwGeo.rotateX(Math.PI / 2);
  const screwCoords: [number, number, number][] = [
    [-1.42, monCenterY + 1.00, backFaceZ + 0.04],
    [1.42, monCenterY + 1.00, backFaceZ + 0.04],
    [-1.42, monCenterY - 1.28, backFaceZ + 0.04],
    [1.42, monCenterY - 1.28, backFaceZ + 0.04],
    [-0.95, monCenterY - 0.65, backFaceZ + 0.02],
    [0.95, monCenterY - 0.65, backFaceZ + 0.02],
  ];
  for (const sc of screwCoords) {
    addMesh(parts.monitorShell, screwGeo, matRecessShadow, sc);
    addMesh(
      parts.monitorShell,
      trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.05, 12)).rotateX(Math.PI / 2),
      matChromeWire,
      [sc[0], sc[1], sc[2] - 0.02],
    );
  }

  // Rear Lower Cable Pocket & Black Strain-Relief Boot
  addMesh(
    parts.monitorShell,
    trackGeo(createBeveledBoxGeometry(0.46, 0.36, 0.1, 0.04, 0.015, 2)),
    matRecessShadow,
    [CABLE_ANCHORS.monitorStart.x, CABLE_ANCHORS.monitorStart.y, rearLowerBoxZ - 0.65],
  );
  addMesh(
    parts.monitorShell,
    trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 16)).rotateX(Math.PI / 2),
    matCableBlack,
    [CABLE_ANCHORS.monitorStart.x, CABLE_ANCHORS.monitorStart.y, rearLowerBoxZ - 0.72],
  );

  // ============================================================================
  // 6. MONITOR SWIVEL PEDESTAL STAND
  // ============================================================================
  const standBaseY = D.stand.baseY + D.stand.baseHeight / 2;
  addMesh(
    parts.monitorStand,
    trackGeo(createBeveledBoxGeometry(D.stand.baseWidth, D.stand.baseHeight, D.stand.baseDepth, 0.14, 0.03, 3)),
    matAbsPrimary,
    [0, standBaseY, D.stand.centerZ],
  );
  const standNeckY = D.stand.baseY + D.stand.baseHeight + D.stand.neckHeight / 2 - 0.02;
  // Hollowed swivel stand neck: top/bottom caps, front/rear end walls, dark interior core, and flush perforated louver sidewalls
  addMesh(
    parts.monitorStand,
    trackGeo(createBeveledBoxGeometry(D.stand.neckWidth, 0.08, D.stand.neckDepth, 0.12, 0.02, 2)),
    matAbsPrimary,
    [0, standNeckY + D.stand.neckHeight / 2 - 0.04, D.stand.centerZ],
  );
  addMesh(
    parts.monitorStand,
    trackGeo(createBeveledBoxGeometry(D.stand.neckWidth, 0.08, D.stand.neckDepth, 0.12, 0.02, 2)),
    matAbsPrimary,
    [0, standNeckY - D.stand.neckHeight / 2 + 0.04, D.stand.centerZ],
  );
  for (const endSign of [-1, 1]) {
    addMesh(
      parts.monitorStand,
      trackGeo(createBeveledBoxGeometry(D.stand.neckWidth, D.stand.neckHeight - 0.08, 0.24, 0.10, 0.015, 2)),
      matAbsPrimary,
      [0, standNeckY, D.stand.centerZ + endSign * (D.stand.neckDepth / 2 - 0.12)],
    );
  }
  addMesh(
    parts.monitorStand,
    trackGeo(new THREE.BoxGeometry(D.stand.neckWidth - 0.11, D.stand.neckHeight - 0.10, D.stand.neckDepth - 0.26)),
    matRecessShadow,
    [0, standNeckY, D.stand.centerZ],
    [0, 0, 0],
    false,
  );
  const standSlots: CutoutSlot[] = [];
  for (let r = 0; r < 5; r++) {
    standSlots.push({ x: 0, y: -0.12 + r * 0.06, w: 0.90, h: 0.028, r: 0.008 });
  }
  const standLouverGeo = trackGeo(
    createPerforatedPanelGeometry(D.stand.neckDepth - 0.42, D.stand.neckHeight - 0.10, 0.052, 0.015, 0.003, standSlots),
  );
  for (const side of [-1, 1]) {
    addMesh(
      parts.monitorStand,
      standLouverGeo,
      matAbsPrimary,
      [side * (D.stand.neckWidth / 2), standNeckY, D.stand.centerZ],
      [0, side * (Math.PI / 2), 0],
    );
  }
  // Soft physical contact shadow under swivel stand on desktop top cover
  const matStandContact = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const standShadowMesh = addMesh(
    parts.desktopTopCover,
    trackGeo(new THREE.PlaneGeometry(D.stand.baseWidth * 1.25, D.stand.baseDepth * 1.25)),
    matStandContact,
    [0, D.stand.baseY + 0.004, D.stand.centerZ],
    [-Math.PI / 2, 0, 0],
    false,
  );
  standShadowMesh.receiveShadow = false;

  // ============================================================================
  // 7. DESKTOP CASE CHASSIS (BASE, TOP COVER, FRONT PANEL, REAR I/O STEEL)
  // ============================================================================
  const deskCenterY = D.desktop.baseY + D.desktop.height / 2;
  const deskFrontZ = D.desktop.centerZ + D.desktop.depth / 2;
  const deskBackZ = D.desktop.centerZ - D.desktop.depth / 2;

  // 7A. Lower Base Pan (Dark Inner Chassis + Perforated Lower Side Skirts + 4 Rubber Feet)
  addMesh(
    parts.desktopBase,
    trackGeo(createBeveledBoxGeometry(D.desktop.width - 0.14, 0.44, D.desktop.depth - 0.14, 0.05, 0.015, 2)),
    matRecessShadow,
    [0, D.desktop.baseY + 0.23, D.desktop.centerZ],
    [0, 0, 0],
    false,
  );
  addMesh(
    parts.desktopBase,
    trackGeo(createBeveledBoxGeometry(D.desktop.width - 0.08, 0.06, D.desktop.depth - 0.08, 0.05, 0.015, 2)),
    matAbsWeatheredPanel,
    [0, D.desktop.baseY + 0.03, D.desktop.centerZ],
  );
  addMesh(
    parts.desktopBase,
    trackGeo(createBeveledBoxGeometry(D.desktop.width - 0.16, 0.405, 0.06, 0.02, 0.01, 2)),
    matAbsWeatheredPanel,
    [0, D.desktop.baseY + 0.205, deskBackZ + 0.045],
  );
  for (const side of [-1, 1]) {
    const deskSlots: CutoutSlot[] = [];
    for (let i = 0; i < 12; i++) {
      // Right wall (+X, rotY +pi/2): local -X points toward +Z front; Left wall (-X, rotY -pi/2): local +X points toward +Z front
      const slotZOffset = D.desktop.depth / 2 - 0.48 - i * 0.095;
      deskSlots.push({
        x: side > 0 ? -slotZOffset : slotZOffset,
        y: 0.015,
        w: 0.038,
        h: 0.16,
        r: 0.01,
      });
    }
    addMesh(
      parts.desktopBase,
      trackGeo(
        createPerforatedPanelGeometry(D.desktop.depth - 0.14, 0.405, 0.052, 0.02, 0.004, deskSlots),
      ),
      matAbsWeatheredPanel,
      [side * (D.desktop.width / 2 - 0.004), D.desktop.baseY + 0.205, D.desktop.centerZ],
      [0, side * (Math.PI / 2), 0],
    );
  }

  const footGeo = trackGeo(new THREE.CylinderGeometry(D.footRadius, D.footRadius * 0.92, D.footHeight, 20));
  for (const fx of [-2.05, 2.05]) {
    for (const fz of [deskFrontZ - 0.45, deskBackZ + 0.45]) {
      addMesh(parts.desktopBase, footGeo, matRubber, [fx, D.footHeight / 2, fz]);
    }
  }

  // 7B. Main U-Shaped Desktop Top/Side Enclosure (leaves real recessed 2.5cm parting gap at base seam!)
  const upperCoverH = D.desktop.height - 0.435;
  addMesh(
    parts.desktopTopCover,
    trackGeo(createBeveledBoxGeometry(D.desktop.width, upperCoverH, D.desktop.depth, 0.09, 0.045, 3)),
    matAbsWeatheredPanel,
    [0, D.desktop.baseY + 0.435 + upperCoverH / 2, D.desktop.centerZ],
  );
  // Small recessed side screw near rear-bottom on upper cover
  for (const side of [-1, 1]) {
    addMesh(
      parts.desktopTopCover,
      trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.04, 14)).rotateZ(Math.PI / 2),
      matAbsDarker,
      [side * (D.desktop.width / 2 - 0.015), D.desktop.baseY + 0.56, deskBackZ + 0.42],
    );
  }

  // 7C. Desktop Front Bezel Assembly (Angled Chin + Drive Bays + PROMPT/WORKFLOW/AIGC + LEDs)
  // Angled lower front chin protrusion (exact Side View trapezoid profile, upper 58% clean vertical face!)
  const chinGeo = trackGeo(
    createDesktopChinGeometry(D.desktop.width, D.desktop.height, D.desktop.chinOutset, 0.035),
  );
  addMesh(parts.desktopFrontBezel, chinGeo, matAbsPrimary, [0, deskCenterY, deskFrontZ - 0.02]);

  const frontSurfaceZ = deskFrontZ + 0.095;
  // Left Recessed Drive & AIGC Module Frame
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(createBeveledBoxGeometry(2.38, 1.12, 0.12, 0.03, 0.018, 2)),
    matAbsDarker,
    [-1.06, deskCenterY + 0.14, frontSurfaceZ - 0.01],
  );
  // Upper 5.25" Floppy Drive Slot & Latch Lever
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(createBeveledBoxGeometry(2.18, 0.46, 0.10, 0.02, 0.012, 2)),
    matAbsPrimary,
    [-1.06, deskCenterY + 0.41, frontSurfaceZ + 0.02],
  );
  // Horizontal floppy insertion slit
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.BoxGeometry(1.78, 0.068, 0.08)),
    matDarkTrim,
    [-1.06, deskCenterY + 0.42, frontSurfaceZ + 0.065],
  );
  // Classic IBM 5.25" rotating drive latch handle (rotates 90 deg on click)
  const floppy525LatchMesh = registerControlMesh(
    addMesh(
      parts.desktopFrontBezel,
      trackGeo(createBeveledBoxGeometry(0.32, 0.16, 0.11, 0.02, 0.01, 2)),
      matAbsDarker,
      [-1.06, deskCenterY + 0.42, frontSurfaceZ + 0.09],
    ),
    'floppy525Latch',
  );
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.BoxGeometry(0.08, 0.035, 0.04)),
    matLedFloppy,
    [-1.88, deskCenterY + 0.28, frontSurfaceZ + 0.07],
    [0, 0, 0],
    false,
  );
  haloMeshes.push(
    addMesh(
      parts.desktopFrontBezel,
      trackGeo(new THREE.PlaneGeometry(0.16, 0.09)),
      matHaloFloppy,
      [-1.88, deskCenterY + 0.28, frontSurfaceZ + 0.094],
      [0, 0, 0],
      false,
    ),
  );

  // Lower Left 4-Tile Graphic Plate: [GEN] | [PROMPT] | [WORKFLOW] | [AIGC]
  const tileFrameBaseZ = frontSurfaceZ + 0.065;
  const tileFrameMesh = addMesh(
    parts.desktopFrontBezel,
    trackGeo(createBeveledBoxGeometry(2.18, 0.42, 0.11, 0.02, 0.012, 2)),
    matDarkTrim,
    [-1.06, deskCenterY - 0.12, tileFrameBaseZ],
  );
  const tileDecalBaseZ = frontSurfaceZ + 0.125;
  const tileDecalMesh = addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.PlaneGeometry(2.12, 0.36)),
    matDecalDesktopPrompt,
    [-1.06, deskCenterY - 0.12, tileDecalBaseZ],
    [0, 0, 0],
    false,
  );
  tileDecalMesh.userData.isTilePlate = true;
  interactiveTargets.push(tileDecalMesh);

  // Right Side Dark Top Header Strip ("AIGC WORKSTATION   MODEL   AIGC 1985")
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(createBeveledBoxGeometry(2.12, 0.24, 0.08, 0.015, 0.008, 2)),
    matDarkTrim,
    [1.18, deskCenterY + 0.56, frontSurfaceZ + 0.02],
  );
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.PlaneGeometry(2.06, 0.21)),
    matDecalDesktopHdr,
    [1.18, deskCenterY + 0.56, frontSurfaceZ + 0.065],
    [0, 0, 0],
    false,
  );

  // Right Side Small Striped IBM Logo + Recessed Square Tactile Turbo/Speed Push-Button
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.PlaneGeometry(0.28, 0.14)),
    matDecalIbmFront,
    [0.36, deskCenterY + 0.22, frontSurfaceZ + 0.05],
    [0, 0, 0],
    false,
  );
  const desktopPowerBtnBaseZ = frontSurfaceZ + 0.08;
  const desktopPowerBtnMesh = registerControlMesh(
    addMesh(
      parts.desktopFrontBezel,
      trackGeo(createBeveledBoxGeometry(0.28, 0.26, 0.14, 0.02, 0.012, 2)),
      matAbsPrimary,
      [0.72, deskCenterY - 0.02, desktopPowerBtnBaseZ],
    ),
    'desktopPowerBtn',
  );

  // Right Side Black 3.5" Floppy Drive Module
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(createBeveledBoxGeometry(0.68, 0.62, 0.12, 0.02, 0.01, 2)),
    matDarkTrim,
    [1.36, deskCenterY + 0.08, frontSurfaceZ + 0.055],
  );
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.BoxGeometry(0.56, 0.045, 0.05)),
    matRecessShadow,
    [1.36, deskCenterY + 0.19, frontSurfaceZ + 0.115],
  );
  const floppy35EjectBaseZ = frontSurfaceZ + 0.118;
  const floppy35EjectMesh = registerControlMesh(
    addMesh(
      parts.desktopFrontBezel,
      trackGeo(createBeveledBoxGeometry(0.14, 0.09, 0.06, 0.01, 0.006, 2)),
      matAbsDarker,
      [1.56, deskCenterY + 0.06, floppy35EjectBaseZ],
    ),
    'floppy35Eject',
  );

  // Far-Right 3 Status Indicator LEDs & Printed Legend
  addMesh(
    parts.desktopFrontBezel,
    trackGeo(new THREE.PlaneGeometry(0.36, 0.36)),
    matDecalDesktopLed,
    [1.92, deskCenterY + 0.12, frontSurfaceZ + 0.05],
    [0, 0, 0],
    false,
  );
  const ledGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 12)).rotateX(Math.PI / 2);
  const haloDiscGeo = trackGeo(new THREE.PlaneGeometry(0.13, 0.13));
  addMesh(parts.desktopFrontBezel, ledGeo, matLedPower, [2.16, deskCenterY + 0.23, frontSurfaceZ + 0.055], [0, 0, 0], false);
  haloMeshes.push(addMesh(parts.desktopFrontBezel, haloDiscGeo, matHaloPower, [2.16, deskCenterY + 0.23, frontSurfaceZ + 0.079], [0, 0, 0], false));

  addMesh(parts.desktopFrontBezel, ledGeo, matLedDrive, [2.16, deskCenterY + 0.12, frontSurfaceZ + 0.055], [0, 0, 0], false);
  haloMeshes.push(addMesh(parts.desktopFrontBezel, haloDiscGeo, matHaloDrive, [2.16, deskCenterY + 0.12, frontSurfaceZ + 0.079], [0, 0, 0], false));

  addMesh(parts.desktopFrontBezel, ledGeo, matLedTurbo, [2.16, deskCenterY + 0.01, frontSurfaceZ + 0.055], [0, 0, 0], false);
  haloMeshes.push(addMesh(parts.desktopFrontBezel, haloDiscGeo, matHaloTurbo, [2.16, deskCenterY + 0.01, frontSurfaceZ + 0.079], [0, 0, 0], false));

  // ============================================================================
  // 8. DESKTOP REAR GALVANIZED STEEL I/O BULKHEAD (EXACT BACK VIEW MATCH!)
  // Remember: Looking from Back View (-Z looking toward +Z):
  //   Viewer's LEFT is +X in world space
  //   Viewer's RIGHT is -X in world space
  // ============================================================================
  const rearZ = deskBackZ - 0.02;

  // Recessed galvanized sheet-metal rear plate
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(D.desktop.width - 0.28, D.desktop.height - 0.22, 0.08, 0.04, 0.015, 2)),
    matGalvanizedSteel,
    [0, deskCenterY + 0.02, rearZ],
  );

  // 8A. PSU Cooling Fan Housing + 7 Blades + Concentric Chrome Wire Finger Guard (Upper-Left in Back View = +X)
  const fanX = 1.06;
  const fanY = deskCenterY + 0.24;
  addMesh(
    parts.desktopRearPanel,
    trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.10, 32)).rotateX(Math.PI / 2),
    matDarkTrim,
    [fanX, fanY, rearZ - 0.01],
  );
  // Fan hub + 7 curved/angled blades inside cavity
  addMesh(
    parts.desktopRearPanel,
    trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 20)).rotateX(Math.PI / 2),
    matRubber,
    [fanX, fanY, rearZ - 0.02],
  );
  for (let b = 0; b < 7; b++) {
    const ang = (b / 7) * Math.PI * 2;
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.36, 0.025)), matRubber);
    blade.position.set(fanX + Math.cos(ang) * 0.28, fanY + Math.sin(ang) * 0.28, rearZ - 0.015);
    blade.rotation.set(0.32, 0, ang - Math.PI / 2);
    parts.desktopRearPanel.add(blade);
  }
  // Concentric Chrome Wire Guard Rings
  for (const r of [0.16, 0.28, 0.40, 0.52]) {
    addMesh(
      parts.desktopRearPanel,
      trackGeo(new THREE.TorusGeometry(r, 0.014, 10, 36)),
      matChromeWire,
      [fanX, fanY, rearZ - 0.055],
    );
  }
  // Diagonal Wire Guard Cross Bars & 4 Corner Fan Mounting Screws
  for (const diag of [Math.PI / 4, -Math.PI / 4]) {
    addMesh(
      parts.desktopRearPanel,
      trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 1.18, 10)),
      matChromeWire,
      [fanX, fanY, rearZ - 0.055],
      [0, 0, diag],
    );
  }
  for (const sx of [-0.46, 0.46]) {
    for (const sy of [-0.46, 0.46]) {
      addMesh(
        parts.desktopRearPanel,
        trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12)).rotateX(Math.PI / 2),
        matChromeWire,
        [fanX + sx, fanY + sy, rearZ - 0.045],
      );
    }
  }

  // Far-left (+X) Vertical Serial Barcode Sticker
  addMesh(
    parts.desktopRearPanel,
    trackGeo(new THREE.PlaneGeometry(0.24, 0.68)),
    matDecalRearBarV,
    [1.96, deskCenterY + 0.24, rearZ - 0.045],
    [0, Math.PI, 0],
    false,
  );

  // 8B. PSU IEC C14 3-Prong Power Socket & Red Rocker Switch (Center-Left in Back View = +X 0.04)
  const iecX = 0.08;
  const iecY = deskCenterY + 0.36;
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(0.46, 0.32, 0.09, 0.02, 0.01, 2)),
    matDarkTrim,
    [iecX, iecY, rearZ - 0.03],
  );
  // 3 Brass IEC prongs inside socket
  for (const [px, py] of [[-0.10, -0.04], [0.10, -0.04], [0, 0.05]]) {
    addMesh(
      parts.desktopRearPanel,
      trackGeo(new THREE.BoxGeometry(0.03, 0.07, 0.08)),
      matBrassPin,
      [iecX + px, iecY + py, rearZ - 0.05],
    );
  }

  // Iconic Red PSU Rocker Switch directly beneath IEC inlet
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(0.32, 0.24, 0.08, 0.02, 0.008, 2)),
    matDarkTrim,
    [iecX, deskCenterY - 0.04, rearZ - 0.03],
  );
  const rearPsuSwitchMesh = registerControlMesh(
    addMesh(
      parts.desktopRearPanel,
      trackGeo(createBeveledBoxGeometry(0.24, 0.17, 0.08, 0.015, 0.008, 2)),
      matRedSwitch,
      [iecX, deskCenterY - 0.04, rearZ - 0.058],
      [0.14, 0, 0],
    ),
    'rearPsuSwitch',
  );

  // 8C. Upper-Right Barcode + Yellow WARNING + FCC Safety Plate (Right in Back View = -X)
  addMesh(
    parts.desktopRearPanel,
    trackGeo(new THREE.PlaneGeometry(1.18, 1.02)),
    matDecalRearWarn,
    [-1.12, deskCenterY + 0.22, rearZ - 0.045],
    [0, Math.PI, 0],
    false,
  );

  // 8D. Lower-Left Rear I/O Port Cluster (Back View Left = +X)
  const ioBaseY = D.desktop.baseY + 0.36;
  // Recessed dark I/O shield bay
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(2.48, 0.56, 0.06, 0.02, 0.01, 2)),
    matGalvanizedSteel,
    [0.95, ioBaseY + 0.08, rearZ - 0.025],
  );

  // Far-left Monitor Power/Video Black Socket (where black monitor cable plugs in)
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(0.28, 0.26, 0.09, 0.02, 0.008, 2)),
    matDarkTrim,
    [CABLE_ANCHORS.desktopPowerSocket.x, CABLE_ANCHORS.desktopPowerSocket.y, rearZ - 0.04],
  );

  // Helper for authentic metallic D-Sub ports (DB-25 Magenta / DB-9 Teal / Blue)
  const addDSubPort = (x: number, y: number, w: number, h: number, insertMat: THREE.Material) => {
    addMesh(
      parts.desktopRearPanel,
      trackGeo(createBeveledBoxGeometry(w + 0.16, h + 0.06, 0.07, 0.02, 0.008, 2)),
      matChromeWire,
      [x, y, rearZ - 0.04],
    );
    addMesh(
      parts.desktopRearPanel,
      trackGeo(new THREE.BoxGeometry(w, h, 0.06)),
      insertMat,
      [x, y, rearZ - 0.055],
    );
    for (const sx of [-w / 2 - 0.05, w / 2 + 0.05]) {
      addMesh(
        parts.desktopRearPanel,
        trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.07, 6)).rotateX(Math.PI / 2),
        matChromeWire,
        [x + sx, y, rearZ - 0.065],
      );
    }
  };

  // Magenta DB-25 Parallel Port (upper row, exact Back View color!)
  addDSubPort(0.95, ioBaseY + 0.26, 0.72, 0.14, matPortMagenta);
  // Teal-Green DB-9 Serial Port + Teal-Blue VGA/COM Port (lower row)
  addDSubPort(1.12, ioBaseY - 0.02, 0.50, 0.13, matPortTeal);
  addDSubPort(0.46, ioBaseY - 0.02, 0.34, 0.13, matPortBlue);

  // Dual Stacked USB/AUX Metallic Jacks + Circular Green PS/2 + Keyboard DIN Socket
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(0.24, 0.34, 0.08, 0.015, 0.008, 2)),
    matChromeWire,
    [-0.02, ioBaseY + 0.05, rearZ - 0.04],
  );
  addMesh(parts.desktopRearPanel, trackGeo(new THREE.BoxGeometry(0.16, 0.10, 0.05)), matDarkTrim, [-0.02, ioBaseY + 0.12, rearZ - 0.06]);
  addMesh(parts.desktopRearPanel, trackGeo(new THREE.BoxGeometry(0.16, 0.10, 0.05)), matDarkTrim, [-0.02, ioBaseY - 0.02, rearZ - 0.06]);

  // Circular Green PS/2 Port & Keyboard DIN Socket (receiving beige coiled cord!)
  const dinGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 18)).rotateX(Math.PI / 2);
  addMesh(parts.desktopRearPanel, dinGeo, matPortGreenPs2, [-0.38, ioBaseY + 0.16, rearZ - 0.04]);
  addMesh(parts.desktopRearPanel, dinGeo, matChromeWire, [CABLE_ANCHORS.desktopKeyboardPort.x, CABLE_ANCHORS.desktopKeyboardPort.y, rearZ - 0.04]);

  // 8E. Lower-Right 5 Vertical ISA/PCI Expansion Slot Brackets (Back View Right = -X)
  const slotCageX = -1.42;
  const slotCageY = D.desktop.baseY + 0.44;
  addMesh(
    parts.desktopRearPanel,
    trackGeo(createBeveledBoxGeometry(1.56, 0.72, 0.09, 0.02, 0.01, 2)),
    matRecessShadow,
    [slotCageX, slotCageY, rearZ - 0.015],
  );
  for (let i = 0; i < 5; i++) {
    const sx = -0.82 - i * 0.28;
    addMesh(
      parts.desktopRearPanel,
      trackGeo(createBeveledBoxGeometry(0.21, 0.62, 0.06, 0.01, 0.006, 2)),
      matGalvanizedSteel,
      [sx, slotCageY, rearZ - 0.042],
    );
    // Top mounting bracket screw
    addMesh(
      parts.desktopRearPanel,
      trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.05, 10)).rotateX(Math.PI / 2),
      matChromeWire,
      [sx, slotCageY + 0.26, rearZ - 0.065],
    );
    // Vertical D-Sub port on first expansion card (matches Back View!)
    if (i === 0) {
      addMesh(
        parts.desktopRearPanel,
        trackGeo(new THREE.BoxGeometry(0.11, 0.32, 0.06)),
        matDarkTrim,
        [sx, slotCageY - 0.04, rearZ - 0.065],
      );
    }
  }

  // ============================================================================
  // 9. RETRO MECHANICAL KEYBOARD (WEDGE CHASSIS + 94 INSTANCED SCULPTED KEYCAPS)
  // ============================================================================
  const kbZ = D.keyboard.centerZ;
  const kbBaseY = D.keyboard.footHeight;

  // Keyboard rubber feet (grounded at Y = 0!)
  for (const fx of [-2.18, 2.18]) {
    for (const fz of [kbZ - 0.72, kbZ + 0.72]) {
      addMesh(
        parts.keyboard,
        trackGeo(new THREE.CylinderGeometry(0.11, 0.11, D.keyboard.footHeight, 16)),
        matRubber,
        [fx, D.keyboard.footHeight / 2, fz],
      );
    }
  }

  // Main beveled wedge chassis
  const kbBodyGeo = trackGeo(
    createKeyboardWedgeGeometry(
      D.keyboard.width,
      D.keyboard.depth,
      D.keyboard.rearHeight,
      D.keyboard.frontHeight,
      0.04,
    ),
  );
  addMesh(parts.keyboard, kbBodyGeo, matAbsPrimary, [0, kbBaseY, kbZ]);

  // Tilted local frame matching the keyboard's top deck plane
  const keyDeck = new THREE.Group();
  keyDeck.position.set(0, kbBaseY + (D.keyboard.rearHeight + D.keyboard.frontHeight) * 0.5 - 0.02, kbZ);
  keyDeck.rotation.x = D.keyboard.slopeAngleRad;
  parts.keyboard.add(keyDeck);

  // Dark recessed keyplate tray under the keys
  addMesh(
    keyDeck,
    trackGeo(new THREE.BoxGeometry(4.78, 0.04, 1.32)),
    matRecessShadow,
    [0, -0.02, 0.06],
    [0, 0, 0],
    false,
  );

  // Bottom-right "AIGC WORKSTATION CE" keyboard decal
  addMesh(
    keyDeck,
    trackGeo(new THREE.PlaneGeometry(1.15, 0.14)),
    matDecalKbRight,
    [1.82, 0.025, 0.84],
    [-Math.PI / 2, 0, 0],
    false,
  );

  // Rear keyboard black cable grommet (visible in Back View!)
  addMesh(
    parts.keyboard,
    trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.16, 14)).rotateX(Math.PI / 2),
    matCableBlack,
    [CABLE_ANCHORS.keyboardExit.x, CABLE_ANCHORS.keyboardExit.y, kbZ - D.keyboard.depth / 2 - 0.04],
  );

  // Build authentic full retro keycap layout (Main QWERTY + Nav/Arrows + Numpad) via InstancedMesh
  type KeyDef = { x: number; row: number; w: number; h?: number; mod: boolean };
  const keys: KeyDef[] = [];
  const u = 0.215; // 1u pitch
  const gap = 0.022;
  const rowZ = (r: number) => -0.45 + r * 0.235;

  const pushRow = (startX: number, row: number, widths: [number, boolean][]) => {
    let cursor = startX;
    for (const [wu, mod] of widths) {
      keys.push({ x: cursor + (wu * u) / 2, row, w: wu * u - gap, mod });
      cursor += wu * u;
    }
  };

  // Main QWERTY block (x from -2.35 to +0.88 = 15u wide)
  const mainX = -2.36;
  pushRow(mainX, 0, [
    [1, true], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [2, true],
  ]);
  pushRow(mainX, 1, [
    [1.5, true], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [1.5, true],
  ]);
  pushRow(mainX, 2, [
    [1.75, true], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [1, false], [1, false], [1, false], [1, false], [1, false],
    [2.25, true],
  ]);
  pushRow(mainX, 3, [
    [2.25, true], [1, false], [1, false], [1, false], [1, false], [1, false],
    [1, false], [1, false], [1, false], [1, false], [1, false], [2.75, true],
  ]);
  pushRow(mainX, 4, [
    [1.5, true], [1.25, true], [1.25, true], [6.25, false], [1.25, true], [1.25, true], [2.25, true],
  ]);

  // Center Nav Cluster & Inverted-T Arrow Keys
  const navX = 0.94;
  pushRow(navX, 0, [[1, true], [1, true], [1, true]]);
  pushRow(navX, 1, [[1, true], [1, true], [1, true]]);
  keys.push({ x: navX + 1.5 * u, row: 3, w: u - gap, mod: true });
  pushRow(navX, 4, [[1, true], [1, true], [1, true]]);

  // Right Numeric Keypad
  const numX = 1.66;
  pushRow(numX, 0, [[1, true], [1, true], [1, true], [1, true]]);
  pushRow(numX, 1, [[1, false], [1, false], [1, false], [1, true]]);
  pushRow(numX, 2, [[1, false], [1, false], [1, false], [1, true]]);
  pushRow(numX, 3, [[1, false], [1, false], [1, false], [1, true]]);
  pushRow(numX, 4, [[2, false], [1, false], [1, true]]);

  const keyGeo = trackGeo(createSculptedKeycapGeometry());
  type IndexedKeyDef = KeyDef & { globalIdx: number };
  const indexedKeys: IndexedKeyDef[] = keys.map((k, globalIdx) => ({ ...k, globalIdx }));
  const alphaKeys = indexedKeys.filter((k) => !k.mod);
  const modKeys = indexedKeys.filter((k) => k.mod);
  const alphaGlobalMap = alphaKeys.map((k) => k.globalIdx);
  const modGlobalMap = modKeys.map((k) => k.globalIdx);
  const keySlotMap = new Map<number, { def: IndexedKeyDef; isMod: boolean; localIdx: number }>();

  const buildKeyInstanced = (list: IndexedKeyDef[], mat: THREE.Material, isMod: boolean) => {
    const inst = new THREE.InstancedMesh(keyGeo, mat, list.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    list.forEach((k, i) => {
      dummy.position.set(k.x, 0.085, rowZ(k.row));
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(k.w, 0.145, u - gap);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      keySlotMap.set(k.globalIdx, { def: k, isMod, localIdx: i });
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    keyDeck.add(inst);
    return inst;
  };

  const alphaInst = buildKeyInstanced(alphaKeys, matKeyAlpha, false);
  const modInst = buildKeyInstanced(modKeys, matKeyMod, true);
  alphaInst.userData.keyGroup = 'alpha';
  modInst.userData.keyGroup = 'mod';
  interactiveTargets.push(alphaInst, modInst);

  // Crisp single-draw-call merged legend quads resting just above sculpted keycap top faces
  const legendPositions: number[] = [];
  const legendNormals: number[] = [];
  const legendUvs: number[] = [];
  const legendIndices: number[] = [];
  const keyDepthTop = (u - gap) * 0.74;
  const keyTopY = 0.085 + 0.145 * 0.5 + 0.0018;
  const atlasCols = 16;
  const atlasRows = 6;

  keys.forEach((k, idx) => {
    const kwTop = k.w * 0.76;
    const hw = kwTop / 2;
    const hd = keyDepthTop / 2;
    const kz = rowZ(k.row);

    const col = idx % atlasCols;
    const row = Math.floor(idx / atlasCols);
    const u0 = col / atlasCols;
    const u1 = (col + 1) / atlasCols;
    // Canvas row 0 is top of image => V = 1 - row / atlasRows
    const v1 = 1 - row / atlasRows;
    const v0 = 1 - (row + 1) / atlasRows;

    const baseV = idx * 4;
    legendPositions.push(
      k.x - hw, keyTopY, kz + hd,
      k.x + hw, keyTopY, kz + hd,
      k.x + hw, keyTopY, kz - hd,
      k.x - hw, keyTopY, kz - hd,
    );
    for (let j = 0; j < 4; j++) legendNormals.push(0, 1, 0);
    legendUvs.push(
      u0, v0,
      u1, v0,
      u1, v1,
      u0, v1,
    );
    legendIndices.push(baseV, baseV + 1, baseV + 2, baseV, baseV + 2, baseV + 3);
  });

  const legendGeo = trackGeo(new THREE.BufferGeometry());
  const legendPosAttr = new THREE.Float32BufferAttribute(legendPositions, 3);
  legendGeo.setAttribute('position', legendPosAttr);
  legendGeo.setAttribute('normal', new THREE.Float32BufferAttribute(legendNormals, 3));
  legendGeo.setAttribute('uv', new THREE.Float32BufferAttribute(legendUvs, 2));
  legendGeo.setIndex(legendIndices);
  addMesh(keyDeck, legendGeo, matKeyLegend, [0, 0, 0], [0, 0, 0], false);

  // ============================================================================
  // 10. PHYSICAL CABLES (BLACK MONITOR CABLE & BEIGE COILED KEYBOARD CORD)
  // ============================================================================
  // 10A. Black Monitor Power/Video Cable (exact Side View & Back View sweep!)
  const monCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(CABLE_ANCHORS.monitorStart.x, CABLE_ANCHORS.monitorStart.y, CABLE_ANCHORS.monitorStart.z),
    new THREE.Vector3(CABLE_ANCHORS.monitorStart.x + 0.25, CABLE_ANCHORS.monitorStart.y - 0.18, deskBackZ - 0.52),
    new THREE.Vector3(1.18, 1.32, deskBackZ - 0.68),
    new THREE.Vector3(1.75, 0.72, deskBackZ - 0.45),
    new THREE.Vector3(
      CABLE_ANCHORS.desktopPowerSocket.x,
      CABLE_ANCHORS.desktopPowerSocket.y,
      CABLE_ANCHORS.desktopPowerSocket.z,
    ),
  ]);
  addMesh(
    parts.cables,
    trackGeo(new THREE.TubeGeometry(monCurve, 48, 0.055, 12, false)),
    matCableBlack,
  );

  // 10B. Beige Helical Coiled Keyboard Cord (sweeps outside -X chassis flank and behind rear slot cage)
  const coiledPts = generateCoiledCordPoints(KEYBOARD_CORD_SPINE, {
    coilStartT: 0.26,
    coilEndT: 0.88,
    turns: 36,
    coilRadius: 0.072,
    samples: 440,
  });
  const coiledVectors = coiledPts.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const coiledCurve = new THREE.CatmullRomCurve3(coiledVectors);
  addMesh(
    parts.cables,
    trackGeo(new THREE.TubeGeometry(coiledCurve, 440, 0.024, 7, false)),
    matCableBeige,
  );

  // ============================================================================
  // 10C. EXTERNAL IBM AIGC DISK STORAGE UNIT + SHIELDED DB-25 DATA TRUNK CABLE
  // ============================================================================
  const diskUnit = buildDiskStorageUnit({
    diskGroup: parts.diskStorage,
    cablesGroup: parts.cables,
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
  });

  // ============================================================================
  // 11. SHADING MODE & PATINA STATE MANAGEMENT
  // ============================================================================
  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      originalMaterials.set(obj, obj.material);
    }
  });

  const applyExplodedOffsets = (offsets: ExplodedOffsets) => {
    (Object.keys(parts) as (keyof WorkstationParts)[]).forEach((key) => {
      const off = offsets[key];
      parts[key].position.set(off.x, off.y, off.z);
    });
  };

  const setShadingMode = (mode: ShadingMode) => {
    haloMeshes.forEach((h) => {
      h.visible = mode === 'pbr';
    });
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (haloMeshes.includes(obj)) return;
      if (mode === 'pbr') {
        const orig = originalMaterials.get(obj);
        if (orig) obj.material = orig;
      } else if (mode === 'clay') {
        obj.material = obj === glassMesh ? matCrtGlassCover : matClay;
      } else {
        obj.material = matWireframe;
      }
    });
  };

  const setAppearance = (
    source: TextureSourceMode,
    patina: PatinaPreset,
    maxAnisotropy: number,
    atlasImg: HTMLImageElement | null,
  ) => {
    if (source === 'atlas' && atlasImg) {
      const nextAtlas = buildAtlasTextureOverrides(atlasImg, patina, maxAnisotropy);
      activeAtlasOverrides?.dispose();
      activeAtlasOverrides = nextAtlas;

      matAbsPrimary.map = nextAtlas.abs.color;
      matAbsPrimary.normalMap = nextAtlas.abs.normal;
      matAbsPrimary.roughnessMap = nextAtlas.abs.roughness;
      matAbsPrimary.needsUpdate = true;

      matAbsWeatheredPanel.map = nextAtlas.abs.weatheredPanel;
      matAbsWeatheredPanel.normalMap = nextAtlas.abs.normal;
      matAbsWeatheredPanel.roughnessMap = nextAtlas.abs.roughness;
      matAbsWeatheredPanel.needsUpdate = true;

      matAbsDarker.map = nextAtlas.abs.color;
      matAbsDarker.normalMap = nextAtlas.abs.normal;
      matAbsDarker.needsUpdate = true;

      matGalvanizedSteel.map = nextAtlas.steel.color;
      matGalvanizedSteel.normalMap = nextAtlas.steel.normal;
      matGalvanizedSteel.needsUpdate = true;

      matKeyAlpha.color.setHex(0xffffff);
      matKeyAlpha.map = nextAtlas.keyAlphaColor;
      matKeyAlpha.normalMap = nextAtlas.abs.normal;
      matKeyAlpha.needsUpdate = true;

      matKeyMod.color.setHex(0xffffff);
      matKeyMod.map = nextAtlas.keyModColor;
      matKeyMod.normalMap = nextAtlas.abs.normal;
      matKeyMod.needsUpdate = true;
      return;
    }

    const nextAbs = buildAbsPlasticTextures(patina, maxAnisotropy);
    const nextSteel = buildGalvanizedSteelTextures(maxAnisotropy);
    if (activeDynamicAbs) {
      activeDynamicAbs.color.dispose();
      activeDynamicAbs.bump.dispose();
      activeDynamicAbs.normal.dispose();
      activeDynamicAbs.roughness.dispose();
      activeDynamicAbs.weatheredPanel.dispose();
    }
    if (activeDynamicSteel) {
      activeDynamicSteel.color.dispose();
      activeDynamicSteel.bump.dispose();
      activeDynamicSteel.normal.dispose();
    }
    activeDynamicAbs = nextAbs;
    activeDynamicSteel = nextSteel;

    matAbsPrimary.map = nextAbs.color;
    matAbsPrimary.normalMap = nextAbs.normal;
    matAbsPrimary.roughnessMap = nextAbs.roughness;
    matAbsPrimary.needsUpdate = true;

    matAbsWeatheredPanel.map = nextAbs.weatheredPanel;
    matAbsWeatheredPanel.normalMap = nextAbs.normal;
    matAbsWeatheredPanel.roughnessMap = nextAbs.roughness;
    matAbsWeatheredPanel.needsUpdate = true;

    matAbsDarker.map = nextAbs.color;
    matAbsDarker.normalMap = nextAbs.normal;
    matAbsDarker.needsUpdate = true;

    matGalvanizedSteel.map = nextSteel.color;
    matGalvanizedSteel.normalMap = nextSteel.normal;
    matGalvanizedSteel.needsUpdate = true;

    matKeyAlpha.color.setHex(0xbba482);
    matKeyAlpha.map = null;
    matKeyAlpha.normalMap = nextAbs.normal;
    matKeyAlpha.needsUpdate = true;

    matKeyMod.color.setHex(0x8a775d);
    matKeyMod.map = null;
    matKeyMod.normalMap = nextAbs.normal;
    matKeyMod.needsUpdate = true;
  };

  // ============================================================================
  // 12. INTERACTIVE KEYCAP & HARDWARE CONTROL STATE MACHINE
  // ============================================================================
  let crtState: CrtScreenState = { ...DEFAULT_CRT_SCREEN_STATE };
  let crtPowered = true;
  let boostUntilSec = 0;
  let promptPresetIdx = 0;

  const activeKeyPresses = new Map<number, number>();
  let monPagePrevPress = 0;
  let monPageNextPress = 0;
  let monSideRockerTarget = 0;
  let floppyLatchTarget = 0;
  let desktopTurboPress = 0;
  let floppy35Press = 0;
  let tilePlatePress = 0;

  const applyKeyDepression = (globalIdx: number, pressNorm: number) => {
    const slot = keySlotMap.get(globalIdx);
    if (!slot) return;
    const dy = pressNorm * 0.044;
    const inst = slot.isMod ? modInst : alphaInst;
    dummy.position.set(slot.def.x, 0.085 - dy, rowZ(slot.def.row));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(slot.def.w, 0.145, u - gap);
    dummy.updateMatrix();
    inst.setMatrixAt(slot.localIdx, dummy.matrix);
    inst.instanceMatrix.needsUpdate = true;

    const baseV = globalIdx * 4;
    for (let j = 0; j < 4; j++) {
      legendPosAttr.setY(baseV + j, keyTopY - dy);
    }
    legendPosAttr.needsUpdate = true;
  };

  const getKeyLabel = (globalIdx: number): string => {
    const raw = KEYCAP_LEGEND_LIST[globalIdx] ?? '';
    return raw === '' ? 'Space' : raw;
  };

  const resolveHit = (hit: THREE.Intersection) => {
    if (hit.object === alphaInst && typeof hit.instanceId === 'number') {
      const globalIdx = alphaGlobalMap[hit.instanceId];
      if (typeof globalIdx === 'number') {
        return { kind: 'key' as const, globalIdx, label: getKeyLabel(globalIdx) };
      }
    }
    if (hit.object === modInst && typeof hit.instanceId === 'number') {
      const globalIdx = modGlobalMap[hit.instanceId];
      if (typeof globalIdx === 'number') {
        return { kind: 'key' as const, globalIdx, label: getKeyLabel(globalIdx) };
      }
    }
    if (hit.object.userData.isTilePlate) {
      const ux = hit.uv?.x ?? 0.5;
      const controlId: HardwareControlId =
        ux < 0.19
          ? 'tileGen'
          : ux < 0.46
            ? 'tilePrompt'
            : ux < 0.78
              ? 'tileWorkflow'
              : 'tileAigc';
      return { kind: 'control' as const, controlId };
    }
    if (typeof hit.object.userData.diskIndex === 'number') {
      const source = hit.object.userData.diskPart === 'button' ? ('button' as const) : ('cartridge' as const);
      return { kind: 'disk' as const, diskIndex: hit.object.userData.diskIndex as number, source };
    }
    if (hit.object.userData.isCrtScreen) {
      return { kind: 'crtScreen' as const };
    }
    const controlId = hit.object.userData.controlId as HardwareControlId | undefined;
    if (controlId) {
      return { kind: 'control' as const, controlId };
    }
    return null;
  };

  const refreshCrtScreen = () => {
    textures.updateCrtScreen(crtState);
    if (crtPowered) {
      const shade = 0.88 + crtState.brightnessLevel * 0.04;
      matCrtScreen.color.setRGB(shade, shade, shade);
    }
  };

  const triggerKeyByIndex = (globalIdx: number): string => {
    const label = getKeyLabel(globalIdx);
    activeKeyPresses.set(globalIdx, 1.0);
    applyKeyDepression(globalIdx, 1.0);
    boostUntilSec = performance.now() / 1000 + 0.9;
    crtState = applyKeyToCrtState(crtState, label);
    refreshCrtScreen();
    return label;
  };

  const triggerKeyByPhysicalKey = (physicalKey: string): string | null => {
    let targetLabel = physicalKey;
    if (physicalKey === ' ') targetLabel = '';
    else if (physicalKey === 'Backspace') targetLabel = 'Bksp';
    else if (physicalKey === 'Enter') targetLabel = 'Enter';
    else if (physicalKey === 'Tab') targetLabel = 'Tab';
    else if (physicalKey === 'ArrowUp') targetLabel = '↑';
    else if (physicalKey === 'ArrowDown') targetLabel = '↓';
    else if (physicalKey === 'ArrowLeft') targetLabel = '←';
    else if (physicalKey === 'ArrowRight') targetLabel = '→';
    else if (physicalKey.length === 1) targetLabel = physicalKey.toUpperCase();

    const idx = KEYCAP_LEGEND_LIST.findIndex((l) => l === targetLabel);
    if (idx < 0) return null;
    return triggerKeyByIndex(idx);
  };

  const triggerControl = (controlId: HardwareControlId) => {
    const nowSec = performance.now() / 1000;
    boostUntilSec = nowSec + 1.35;

    if (controlId === 'rearPsuSwitch') {
      return { controlId, togglePower: true };
    }

    if (controlId === 'monPagePrev') {
      monPagePrevPress = 1.0;
      monPagePrevMesh.position.z = monPageBtnBaseZ - 0.024;
      crtState = {
        ...crtState,
        statusText: 'PREV PAGE',
      };
      refreshCrtScreen();
      return { controlId, pageDelta: -1 as const };
    }

    if (controlId === 'monPageNext') {
      monPageNextPress = 1.0;
      monPageNextMesh.position.z = monPageBtnBaseZ - 0.024;
      crtState = {
        ...crtState,
        statusText: 'NEXT PAGE',
      };
      refreshCrtScreen();
      return { controlId, pageDelta: 1 as const };
    }

    if (controlId === 'monSideRocker') {
      monSideRockerTarget = monSideRockerTarget === 0 ? 0.22 : 0;
      crtState = {
        ...crtState,
        brightnessLevel: (crtState.brightnessLevel + 1) % 4,
        statusText: 'CRT CAL',
      };
      refreshCrtScreen();
      return { controlId };
    }

    if (controlId === 'floppy525Latch') {
      const nextMounted = !crtState.floppyMounted;
      floppyLatchTarget = nextMounted ? 0 : Math.PI / 2;
      crtState = {
        ...crtState,
        floppyMounted: nextMounted,
        statusText: nextMounted ? 'FD0 MOUNTED' : 'FD0 OPEN',
      };
      refreshCrtScreen();
      return { controlId, mounted: nextMounted };
    }

    if (controlId === 'desktopPowerBtn') {
      desktopTurboPress = 1.0;
      desktopPowerBtnMesh.position.z = desktopPowerBtnBaseZ - 0.035;
      crtState = {
        ...crtState,
        turboMode: !crtState.turboMode,
        statusText: !crtState.turboMode ? 'TURBO 2X' : 'NORMAL',
      };
      refreshCrtScreen();
      return { controlId };
    }

    if (controlId === 'floppy35Eject') {
      floppy35Press = 1.0;
      floppy35EjectMesh.position.z = floppy35EjectBaseZ - 0.024;
      crtState = {
        ...crtState,
        statusText: 'FD1 SEEK',
      };
      refreshCrtScreen();
      return { controlId };
    }

    if (controlId === 'tileGen') {
      tilePlatePress = 1.0;
      crtState = {
        ...crtState,
        genCount: crtState.genCount + 1,
        activeRailIdx: 4,
        statusText: `PASS #${crtState.genCount + 1}`,
      };
      refreshCrtScreen();
      return { controlId };
    }

    if (controlId === 'tilePrompt') {
      tilePlatePress = 1.0;
      promptPresetIdx = (promptPresetIdx + 1) % RETRO_PROMPT_PRESETS.length;
      crtState = {
        ...crtState,
        promptText: RETRO_PROMPT_PRESETS[promptPresetIdx],
        activeRailIdx: 1,
        statusText: 'PROMPT SET',
      };
      refreshCrtScreen();
      return { controlId };
    }

    if (controlId === 'tileWorkflow') {
      tilePlatePress = 1.0;
      crtState = {
        ...crtState,
        activeRailIdx: (crtState.activeRailIdx + 1) % 7,
        statusText: 'NODE NEXT',
      };
      refreshCrtScreen();
      return { controlId };
    }

    // tileAigc
    tilePlatePress = 1.0;
    crtState = {
      ...crtState,
      statusText: 'AIGC-IV OK',
    };
    refreshCrtScreen();
    return { controlId };
  };

  const triggerDiskByIndex = (diskIndex: number) => {
    const safeIdx = Math.max(0, Math.min(DISK_CARTRIDGES.length - 1, diskIndex));
    const spec = DISK_CARTRIDGES[safeIdx];
    const nowSec = performance.now() / 1000;
    boostUntilSec = nowSec + 1.5;

    diskUnit.triggerButtonPress(safeIdx);
    crtState = toggleDiskSelection(crtState, safeIdx);
    refreshCrtScreen();
    return {
      diskIndex: safeIdx,
      mounted: crtState.activeDiskIndex === safeIdx,
      slotCode: spec.slotCode,
      title: spec.title,
    };
  };

  const setActiveDiskPageIndex = (pageIndex: number) => {
    if (crtState.activeDiskIndex === null) return;
    const spec = DISK_CARTRIDGES[crtState.activeDiskIndex];
    if (!spec) return;
    const maxIdx = Math.max(0, spec.previewPages.length - 1);
    const clamped = Math.max(0, Math.min(maxIdx, pageIndex));
    crtState = {
      ...crtState,
      activeDiskPageIndex: clamped,
      activeCrtPageNumber: null,
    };
    refreshCrtScreen();
  };

  const setCrtPageNumber = (pageNumber: number | null) => {
    const normalized =
      typeof pageNumber === 'number' && Number.isFinite(pageNumber)
        ? Math.max(1, Math.min(42, Math.floor(pageNumber)))
        : null;
    if (crtState.activeCrtPageNumber === normalized) return;
    crtState = {
      ...crtState,
      activeCrtPageNumber: normalized,
    };
    refreshCrtScreen();
  };

  const stepInteractions = (dt: number): boolean => {
    let moving = false;
    const decay = Math.min(1, dt * 11.5);

    for (const [idx, val] of activeKeyPresses.entries()) {
      const next = val - decay;
      if (next <= 0.01) {
        activeKeyPresses.delete(idx);
        applyKeyDepression(idx, 0);
      } else {
        activeKeyPresses.set(idx, next);
        applyKeyDepression(idx, next);
        moving = true;
      }
    }

    // Damped 5.25" floppy latch, side rocker & rear PSU rocker
    if (Math.abs(floppy525LatchMesh.rotation.z - floppyLatchTarget) > 0.005) {
      floppy525LatchMesh.rotation.z = THREE.MathUtils.damp(floppy525LatchMesh.rotation.z, floppyLatchTarget, 14, dt);
      moving = true;
    }
    if (Math.abs(monSideRockerMesh.rotation.x - monSideRockerTarget) > 0.005) {
      monSideRockerMesh.rotation.x = THREE.MathUtils.damp(monSideRockerMesh.rotation.x, monSideRockerTarget, 14, dt);
      moving = true;
    }

    const rearRockerTargetX = crtPowered ? 0.14 : -0.14;
    if (Math.abs(rearPsuSwitchMesh.rotation.x - rearRockerTargetX) > 0.005) {
      rearPsuSwitchMesh.rotation.x = THREE.MathUtils.damp(rearPsuSwitchMesh.rotation.x, rearRockerTargetX, 16, dt);
      moving = true;
    }

    // Spring-return tactile push buttons
    if (monPagePrevPress > 0.01) {
      monPagePrevPress = THREE.MathUtils.damp(monPagePrevPress, 0, 16, dt);
      monPagePrevMesh.position.z = monPageBtnBaseZ - monPagePrevPress * 0.024;
      moving = true;
    } else if (monPagePrevMesh.position.z !== monPageBtnBaseZ) {
      monPagePrevMesh.position.z = monPageBtnBaseZ;
    }

    if (monPageNextPress > 0.01) {
      monPageNextPress = THREE.MathUtils.damp(monPageNextPress, 0, 16, dt);
      monPageNextMesh.position.z = monPageBtnBaseZ - monPageNextPress * 0.024;
      moving = true;
    } else if (monPageNextMesh.position.z !== monPageBtnBaseZ) {
      monPageNextMesh.position.z = monPageBtnBaseZ;
    }

    if (desktopTurboPress > 0.01) {
      desktopTurboPress = THREE.MathUtils.damp(desktopTurboPress, 0, 14, dt);
      desktopPowerBtnMesh.position.z = desktopPowerBtnBaseZ - desktopTurboPress * 0.035;
      moving = true;
    } else if (desktopPowerBtnMesh.position.z !== desktopPowerBtnBaseZ) {
      desktopPowerBtnMesh.position.z = desktopPowerBtnBaseZ;
    }

    if (floppy35Press > 0.01) {
      floppy35Press = THREE.MathUtils.damp(floppy35Press, 0, 14, dt);
      floppy35EjectMesh.position.z = floppy35EjectBaseZ - floppy35Press * 0.024;
      moving = true;
    } else if (floppy35EjectMesh.position.z !== floppy35EjectBaseZ) {
      floppy35EjectMesh.position.z = floppy35EjectBaseZ;
    }

    if (tilePlatePress > 0.01) {
      tilePlatePress = THREE.MathUtils.damp(tilePlatePress, 0, 14, dt);
      tileFrameMesh.position.z = tileFrameBaseZ - tilePlatePress * 0.02;
      tileDecalMesh.position.z = tileDecalBaseZ - tilePlatePress * 0.02;
      moving = true;
    } else if (tileFrameMesh.position.z !== tileFrameBaseZ) {
      tileFrameMesh.position.z = tileFrameBaseZ;
      tileDecalMesh.position.z = tileDecalBaseZ;
    }

    if (diskUnit.stepDiskAnimations(dt, crtState.activeDiskIndex)) {
      moving = true;
    }

    return moving;
  };

  const updateLedAnimation = (elapsedSec: number, powered: boolean) => {
    const boostActive = elapsedSec < boostUntilSec;
    const s = computeLedPulseState(elapsedSec, powered, {
      boostActive,
      turboMode: crtState.turboMode,
    });

    matLedMonitorGreen.color.copy(LED_GREEN_OFF).lerp(LED_GREEN_LIT, s.monitorGreen);
    matLedMonitorGreen.emissiveIntensity = powered ? 0.22 + s.monitorGreen * 1.9 : 0.02;
    matHaloMonitor.opacity = powered ? s.monitorGreen * 0.55 : 0;

    matLedPower.color.copy(LED_GREEN_OFF).lerp(LED_GREEN_LIT, s.powerGreen);
    matLedPower.emissiveIntensity = powered ? 0.24 + s.powerGreen * 2.1 : 0.02;
    matHaloPower.opacity = powered ? s.powerGreen * 0.65 : 0;

    matLedDrive.color.copy(LED_DRIVE_OFF).lerp(LED_DRIVE_LIT, s.driveAmber);
    matLedDrive.emissiveIntensity = powered ? 0.04 + s.driveAmber * 3.4 : 0.02;
    matHaloDrive.opacity = powered ? Math.pow(s.driveAmber, 1.3) * 0.85 : 0;

    matLedTurbo.color.copy(LED_TURBO_OFF).lerp(LED_TURBO_LIT, s.turboAmber);
    matLedTurbo.emissiveIntensity = powered ? 0.1 + s.turboAmber * 2.75 : 0.02;
    matHaloTurbo.opacity = powered ? Math.pow(s.turboAmber, 1.3) * 0.72 : 0;

    matLedFloppy.color.copy(LED_FLOPPY_OFF).lerp(LED_FLOPPY_LIT, s.floppyAmber);
    matLedFloppy.emissiveIntensity = powered ? 0.04 + s.floppyAmber * 3.5 : 0.02;
    matHaloFloppy.opacity = powered ? Math.pow(s.floppyAmber, 1.2) * 0.88 : 0;

    crtShaderUniforms.uCrtTime.value = elapsedSec;
    crtShaderUniforms.uCrtPowered.value = powered ? 1 : 0;

    if (powered) {
      const baseShade = 0.88 + crtState.brightnessLevel * 0.04;
      const flicker =
        1 +
        0.011 * Math.sin(elapsedSec * 7.3) +
        0.007 * Math.sin(elapsedSec * 19.7 + 1.1);
      const val = baseShade * flicker;
      matCrtScreen.color.setRGB(val, val * 0.996, val * 0.988);
    }

    diskUnit.updateDiskLeds(elapsedSec, powered, crtState.activeDiskIndex, boostActive);
  };

  const setCrtPower = (on: boolean) => {
    crtPowered = on;
    crtShaderUniforms.uCrtPowered.value = on ? 1 : 0;
    if (on) {
      const shade = 0.88 + crtState.brightnessLevel * 0.04;
      matCrtScreen.color.setRGB(shade, shade, shade);
    } else {
      matCrtScreen.color.setRGB(0.08, 0.09, 0.11);
    }
    updateLedAnimation(performance.now() / 1000, on);
  };

  const getTriangleCount = () => {
    let tris = 0;
    root.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        const idxCount = obj.geometry.index
          ? obj.geometry.index.count
          : obj.geometry.attributes.position.count;
        tris += (idxCount / 3) * obj.count;
      } else if (obj instanceof THREE.Mesh) {
        const idxCount = obj.geometry.index
          ? obj.geometry.index.count
          : obj.geometry.attributes.position.count;
        tris += idxCount / 3;
      }
    });
    return Math.round(tris);
  };

  const dispose = () => {
    geometriesToDispose.forEach((g) => g.dispose());
    materialsToDispose.forEach((m) => m.dispose());
    activeAtlasOverrides?.dispose();
    if (activeDynamicAbs) {
      activeDynamicAbs.color.dispose();
      activeDynamicAbs.bump.dispose();
      activeDynamicAbs.normal.dispose();
      activeDynamicAbs.roughness.dispose();
      activeDynamicAbs.weatheredPanel.dispose();
    }
    if (activeDynamicSteel) {
      activeDynamicSteel.color.dispose();
      activeDynamicSteel.bump.dispose();
      activeDynamicSteel.normal.dispose();
    }
  };

  return {
    root,
    parts,
    applyExplodedOffsets,
    setShadingMode,
    setAppearance,
    setCrtPower,
    updateLedAnimation,
    interactiveTargets,
    resolveHit,
    triggerKeyByIndex,
    triggerKeyByPhysicalKey,
    triggerControl,
    triggerDiskByIndex,
    setActiveDiskPageIndex,
    setCrtPageNumber,
    stepInteractions,
    getTriangleCount,
    dispose,
  };
}
