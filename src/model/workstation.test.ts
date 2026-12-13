import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATLAS_CROP_REGIONS,
  CABLE_ANCHORS,
  CAMERA_PRESETS,
  CameraPresetId,
  DEFAULT_CRT_SCREEN_STATE,
  DISK_BOX_CABLE_SPINE,
  DISK_CARTRIDGES,
  KEYBOARD_CORD_SPINE,
  MAX_ORBIT_POLAR_ANGLE,
  WORKSTATION_DIMS,
  applyKeyToCrtState,
  computeExplodedOffsets,
  computeLedPulseState,
  computeResponsiveCameraFraming,
  generateCoiledCordPoints,
  getViewportLayoutMode,
  toggleDiskSelection,
} from './dimensions';
import {
  generateBlenderPythonScript,
  getBlenderMaterialSpecs,
} from '../blender/generateBlenderScript';
import { KEYCAP_LEGEND_LIST, tokenizeSpineVerticalTitle } from '../scene/textures';

test('desktop chassis and swivel stand align flush with zero floating gaps', () => {
  const desktopTopY = WORKSTATION_DIMS.desktop.baseY + WORKSTATION_DIMS.desktop.height;
  assert.equal(WORKSTATION_DIMS.footHeight, WORKSTATION_DIMS.desktop.baseY);
  assert.ok(Math.abs(desktopTopY - WORKSTATION_DIMS.stand.baseY) < 1e-6);

  // Monitor sits slightly nested into swivel stand collar so no gap shows in Side/Back views
  const standTopY =
    WORKSTATION_DIMS.stand.baseY +
    WORKSTATION_DIMS.stand.baseHeight +
    WORKSTATION_DIMS.stand.neckHeight;
  assert.ok(WORKSTATION_DIMS.monitor.baseY < standTopY);
  assert.ok(WORKSTATION_DIMS.monitor.baseY > WORKSTATION_DIMS.stand.baseY);

  // Monitor stays strictly narrower than the desktop chassis base while maximizing screen share
  assert.ok(WORKSTATION_DIMS.monitor.width < WORKSTATION_DIMS.desktop.width);
  assert.ok(WORKSTATION_DIMS.monitor.screenWidth / WORKSTATION_DIMS.monitor.width >= 0.84);
});

test('exploded offsets return zero displacement at t=0 and clean separation at t=1', () => {
  const collapsed = computeExplodedOffsets(0);
  for (const offset of Object.values(collapsed)) {
    assert.deepEqual(offset, { x: 0, y: 0, z: 0 });
  }

  const expanded = computeExplodedOffsets(1);
  assert.ok(expanded.monitorBezel.z > expanded.crtGlass.z);
  assert.ok(expanded.crtGlass.z > expanded.monitorShell.z);
  assert.ok(expanded.monitorShell.y > expanded.monitorStand.y);
  assert.ok(expanded.keyboard.z > expanded.desktopFrontBezel.z);
  assert.ok(expanded.desktopRearPanel.z < 0);
});

test('coiled keyboard cable clears desktop chassis, chin, rear slot cage, and keyboard without clipping', () => {
  const pts = generateCoiledCordPoints(KEYBOARD_CORD_SPINE, {
    coilStartT: 0.26,
    coilEndT: 0.88,
    turns: 36,
    coilRadius: 0.072,
    samples: 440,
  });
  assert.equal(pts.length, 441);

  const first = pts[0];
  const last = pts[pts.length - 1];
  assert.ok(
    Math.hypot(
      first.x - KEYBOARD_CORD_SPINE[0].x,
      first.y - KEYBOARD_CORD_SPINE[0].y,
      first.z - KEYBOARD_CORD_SPINE[0].z,
    ) < 0.01,
  );
  const endAnchor = KEYBOARD_CORD_SPINE[KEYBOARD_CORD_SPINE.length - 1];
  assert.ok(
    Math.hypot(last.x - endAnchor.x, last.y - endAnchor.y, last.z - endAnchor.z) < 0.01,
  );

  // Desktop body + front chin + rear expansion slot cage AABB (plus 0.024 tube radius clearance)
  const tubeMargin = 0.026;
  const deskHalfW = WORKSTATION_DIMS.desktop.width / 2 + tubeMargin; // 2.526
  const deskMinZ = WORKSTATION_DIMS.desktop.centerZ - WORKSTATION_DIMS.desktop.depth / 2 - 0.08 - tubeMargin; // -2.181 (rear I/O & slot cage)
  const deskMaxZ = WORKSTATION_DIMS.desktop.centerZ + WORKSTATION_DIMS.desktop.depth / 2 + 0.30 + tubeMargin; // +1.901 (front chin)
  const kbMinZ = WORKSTATION_DIMS.keyboard.centerZ - WORKSTATION_DIMS.keyboard.depth / 2 - tubeMargin; // +2.004

  for (let i = 10; i < pts.length - 14; i++) {
    const p = pts[i];
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
    assert.ok(p.y > 0.04, `expected cable point y > 0.04 above desk, got ${p.y}`);

    const insideDesktopFootprint =
      p.x > -deskHalfW && p.x < deskHalfW && p.z > deskMinZ && p.z < deskMaxZ;
    assert.ok(
      !insideDesktopFootprint,
      `cable point [${i}] (${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)}) clips desktop/slot cage`,
    );

    const insideKeyboardFootprint = p.x > -2.64 && p.x < 2.64 && p.z > kbMinZ;
    assert.ok(
      !insideKeyboardFootprint,
      `cable point [${i}] (${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)}) clips keyboard body`,
    );
  }
});

test('camera presets include exact 3-view orthographic axes and disk box close-up', () => {
  assert.equal(CAMERA_PRESETS.front.position.x, CAMERA_PRESETS.front.target.x);
  assert.ok(CAMERA_PRESETS.front.position.z > 8);
  assert.equal(CAMERA_PRESETS.back.position.x, CAMERA_PRESETS.back.target.x);
  assert.ok(CAMERA_PRESETS.back.position.z < -8);
  assert.ok(CAMERA_PRESETS.side.position.x > 8);
  assert.equal(CAMERA_PRESETS.side.position.z, CAMERA_PRESETS.side.target.z);
  assert.ok(CAMERA_PRESETS.diskBox.position.x > WORKSTATION_DIMS.desktop.width / 2);
});

test('Blender Python script generator outputs valid Cycles hard-surface script', () => {
  const script = generateBlenderPythonScript({
    patina: 'aged1985',
    lighting: 'blueprint',
    crtGlowStrength: 1.65,
    bevelSegments: 3,
    cyclesSamples: 128,
  });

  assert.ok(script.includes('import bpy'));
  assert.ok(script.includes("scene.render.engine = 'CYCLES'"));
  assert.ok(script.includes('HS_Bevel'));
  assert.ok(script.includes('HS_WeightedNormal'));
  assert.ok(script.includes('MAT_ABS_Beige_1985'));
  assert.ok(script.includes('ShaderNodeAmbientOcclusion'));
  assert.ok(script.includes('Cam_Front_Ortho'));
  assert.ok(script.includes('Cam_Right_Ortho'));
  assert.ok(script.includes('Cam_Back_Ortho'));

  const specs = getBlenderMaterialSpecs('aged1985');
  assert.equal(specs.length, 4);
});

test('atlas crop regions stay normalized inside [0, 1] and keycap legend list matches 89 physical keys', () => {
  for (const [name, region] of Object.entries(ATLAS_CROP_REGIONS)) {
    assert.ok(region.x >= 0 && region.x < 1, `${name}.x out of bounds`);
    assert.ok(region.y >= 0 && region.y < 1, `${name}.y out of bounds`);
    assert.ok(region.w > 0 && region.x + region.w <= 1, `${name}.x+w out of bounds`);
    assert.ok(region.h > 0 && region.y + region.h <= 1, `${name}.y+h out of bounds`);
  }

  // 60 main + 10 nav/arrows + 19 numpad = 89 sculpted keys
  assert.equal(KEYCAP_LEGEND_LIST.length, 89);
  assert.equal(KEYCAP_LEGEND_LIST[0], 'Esc');
  assert.equal(KEYCAP_LEGEND_LIST[KEYCAP_LEGEND_LIST.length - 1], 'Ent');
});

test('LED activity waveform stays off when unpowered and dynamically flickers when running', () => {
  const off = computeLedPulseState(1.25, false);
  assert.deepEqual(off, {
    monitorGreen: 0,
    powerGreen: 0,
    driveAmber: 0,
    turboAmber: 0,
    floppyAmber: 0,
  });

  let minDrive = 1;
  let maxDrive = 0;
  let minFloppy = 1;
  let maxFloppy = 0;
  let minTurbo = 1;
  let maxTurbo = 0;

  for (let i = 0; i < 80; i++) {
    const s = computeLedPulseState(i * 0.05, true);
    for (const val of Object.values(s)) {
      assert.ok(val >= 0 && val <= 1, `expected LED value in [0, 1], got ${val}`);
    }
    minDrive = Math.min(minDrive, s.driveAmber);
    maxDrive = Math.max(maxDrive, s.driveAmber);
    minFloppy = Math.min(minFloppy, s.floppyAmber);
    maxFloppy = Math.max(maxFloppy, s.floppyAmber);
    minTurbo = Math.min(minTurbo, s.turboAmber);
    maxTurbo = Math.max(maxTurbo, s.turboAmber);
  }

  assert.ok(maxDrive - minDrive > 0.6, 'DRIVE LED should dynamically flicker');
  assert.ok(maxFloppy - minFloppy > 0.8, 'Floppy LED should flash periodically');
  assert.ok(maxTurbo - minTurbo > 0.5, 'TURBO LED should pulse smoothly');

  const turboState = computeLedPulseState(0.5, true, { boostActive: true, turboMode: true });
  assert.ok(turboState.driveAmber > 0 && turboState.turboAmber >= 0.45);
});

test('interactive keyboard typing updates CRT prompt, rail index, and generation counter', () => {
  let state = { ...DEFAULT_CRT_SCREEN_STATE };
  state = applyKeyToCrtState(state, 'Bksp');
  assert.equal(state.promptText, '1985 beige crt p');
  assert.equal(state.lastKey, 'BKSP');

  state = applyKeyToCrtState(state, 'X');
  assert.equal(state.promptText, '1985 beige crt px');
  assert.equal(state.lastKey, 'X');

  state = applyKeyToCrtState(state, 'Space');
  assert.equal(state.promptText, '1985 beige crt px ');
  assert.equal(state.lastKey, 'SPACE');

  state = applyKeyToCrtState(state, 'Tab');
  assert.equal(state.activeRailIdx, 5);

  state = applyKeyToCrtState(state, 'Enter');
  assert.equal(state.genCount, 1);
  assert.equal(state.statusText, 'PASS #1');

  state = applyKeyToCrtState(state, 'Esc');
  assert.equal(state.promptText, DEFAULT_CRT_SCREEN_STATE.promptText);
  assert.equal(state.statusText, 'RESET');
});

test('enlarged two-tier disk storage tower sits forward beside keyboard and reaches monitor lower rim', () => {
  const ds = WORKSTATION_DIMS.diskStorage;
  assert.equal(ds.footHeight, ds.baseY);
  const diskLeftWallX = ds.centerX - ds.width / 2;
  const desktopRightWallX = WORKSTATION_DIMS.desktop.width / 2;
  const keyboardRightEdgeX = WORKSTATION_DIMS.keyboard.width / 2;
  assert.ok(
    diskLeftWallX > desktopRightWallX + 0.4,
    `expected clean desk gap between desktop (+${desktopRightWallX}) and disk box (+${diskLeftWallX})`,
  );
  assert.ok(
    diskLeftWallX > keyboardRightEdgeX + 0.3,
    `expected clean desk gap between keyboard (+${keyboardRightEdgeX}) and disk box (+${diskLeftWallX})`,
  );
  assert.ok(ds.centerZ > 1.5, 'disk box should be positioned forward near the keyboard right region');
  assert.ok(ds.height > ds.width, 'elongated two-tier disk tower should be taller than wide');
  assert.ok(
    ds.baseY + ds.height > WORKSTATION_DIMS.monitor.baseY + 1.0,
    'elongated two-tier disk tower should rise cleanly beside the monitor bezel',
  );
});

test('shielded DB-25 data trunk cable connects disk box to desktop rear without clipping either chassis', () => {
  assert.deepEqual(DISK_BOX_CABLE_SPINE[0], CABLE_ANCHORS.diskBoxPort);
  assert.deepEqual(
    DISK_BOX_CABLE_SPINE[DISK_BOX_CABLE_SPINE.length - 1],
    CABLE_ANCHORS.desktopDiskPort,
  );

  // Sample smooth curve points with zero coil amplitude to verify exact Catmull-Rom clearance
  const pts = generateCoiledCordPoints(DISK_BOX_CABLE_SPINE, {
    coilStartT: 1,
    coilEndT: 1,
    coilRadius: 0,
    samples: 140,
  });

  const ds = WORKSTATION_DIMS.diskStorage;
  const diskMinX = ds.centerX - ds.width / 2 - 0.04;
  const diskMaxX = ds.centerX + ds.width / 2 + 0.04;
  const diskMinZ = ds.centerZ - ds.depth / 2 - 0.04;
  const diskMaxZ = ds.centerZ + ds.depth / 2 + 0.04;

  const deskHalfW = WORKSTATION_DIMS.desktop.width / 2 + 0.04;
  const deskMinZ = WORKSTATION_DIMS.desktop.centerZ - WORKSTATION_DIMS.desktop.depth / 2 - 0.05;
  const deskMaxZ = WORKSTATION_DIMS.desktop.centerZ + WORKSTATION_DIMS.desktop.depth / 2 + 0.04;

  for (let i = 3; i < pts.length - 3; i++) {
    const p = pts[i];
    assert.ok(p.y > 0.05, `DB-25 cable dips too close to desk floor: y=${p.y}`);
    const clipsDisk = p.x > diskMinX && p.x < diskMaxX && p.z > diskMinZ && p.z < diskMaxZ;
    assert.ok(
      !clipsDisk,
      `DB-25 cable point [${i}] (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) clips Disk Box`,
    );
    const clipsDesk = p.x > -deskHalfW && p.x < deskHalfW && p.z > deskMinZ && p.z < deskMaxZ;
    assert.ok(
      !clipsDesk,
      `DB-25 cable point [${i}] (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}) clips Desktop PC`,
    );
  }
});

test('20 dual-tier disk cartridges support clean mount, switch, and eject transitions', () => {
  assert.equal(DISK_CARTRIDGES.length, 20);
  let state = { ...DEFAULT_CRT_SCREEN_STATE };
  assert.equal(state.activeDiskIndex, null);

  state = toggleDiskSelection(state, 2);
  assert.equal(state.activeDiskIndex, 2);
  assert.equal(state.statusText, 'DSK-03');

  // Switch cleanly to an upper-tier slot (DSK-15)
  state = toggleDiskSelection(state, 14);
  assert.equal(state.activeDiskIndex, 14);
  assert.equal(state.statusText, 'DSK-15');

  // Clicking the active disk ejects it back to null
  state = toggleDiskSelection(state, 14);
  assert.equal(state.activeDiskIndex, null);
  assert.equal(state.statusText, 'DISK EJECT');
});

test('responsive camera framing keeps 3D workstation clear of overlays across split and stacked screens', () => {
  assert.equal(getViewportLayoutMode(1600, 900), 'split');
  assert.equal(getViewportLayoutMode(1024, 768), 'split');
  assert.equal(getViewportLayoutMode(768, 900), 'stacked');
  assert.equal(getViewportLayoutMode(420, 820), 'stacked');

  // Wide 16:9 desktop preserves exact tuned preset framing
  const wideHero = computeResponsiveCameraFraming('hero', 1600, 900);
  assert.deepEqual(wideHero.position, CAMERA_PRESETS.hero.position);
  assert.deepEqual(wideHero.target, CAMERA_PRESETS.hero.target);

  // Narrower landscape split pulls camera back and shifts target X rightwards so model stays on left
  const narrowSplitHero = computeResponsiveCameraFraming('hero', 1024, 768);
  assert.ok(narrowSplitHero.position.z > CAMERA_PRESETS.hero.position.z);
  assert.ok(narrowSplitHero.target.x > CAMERA_PRESETS.hero.target.x);

  const narrowSplitCrt = computeResponsiveCameraFraming('crt', 1024, 768);
  assert.ok(narrowSplitCrt.position.z > CAMERA_PRESETS.crt.position.z);

  // Stacked portrait/mobile centers monitor & workstation in the upper half (lower target Y lifts model up)
  const mobileHero = computeResponsiveCameraFraming('hero', 420, 820);
  assert.ok(mobileHero.target.y < CAMERA_PRESETS.hero.target.y);
  assert.ok(mobileHero.position.z > CAMERA_PRESETS.hero.position.z);

  const mobileCrt = computeResponsiveCameraFraming('crt', 420, 820);
  assert.equal(mobileCrt.target.x, 0);
  assert.ok(mobileCrt.target.y < CAMERA_PRESETS.crt.target.y);
});

test('vertical disk spine tokenizer splits mixed CJK and ASCII titles for upright typesetting', () => {
  for (const spec of DISK_CARTRIDGES) {
    const tokens = tokenizeSpineVerticalTitle(spec.title);
    assert.ok(tokens.length > 0, `expected non-empty tokens for ${spec.slotCode}`);
    const totalUnits = tokens.reduce((sum, token) => sum + token.weight, 0);
    assert.ok(
      totalUnits >= 5 && totalUnits <= 12.5,
      `${spec.slotCode} vertical weight ${totalUnits.toFixed(2)} out of readable range`,
    );
  }

  const coffeeTokens = tokenizeSpineVerticalTitle('全套VI品牌 · ZRH COFFEE');
  assert.deepEqual(
    coffeeTokens.map((t) => [t.text, t.kind]),
    [
      ['全', 'cjk'],
      ['套', 'cjk'],
      ['VI', 'ascii'],
      ['品', 'cjk'],
      ['牌', 'cjk'],
      ['·', 'dot'],
      ['ZRH', 'ascii'],
      ['COFFEE', 'ascii'],
    ],
  );
});

test('all camera presets and responsive framings stay within MAX_ORBIT_POLAR_ANGLE so transitions always converge', () => {
  const computePolarAngle = (
    pos: { x: number; y: number; z: number },
    tgt: { x: number; y: number; z: number },
  ) => {
    const dx = pos.x - tgt.x;
    const dy = pos.y - tgt.y;
    const dz = pos.z - tgt.z;
    const radius = Math.hypot(dx, dy, dz);
    assert.ok(radius > 0.1, 'camera radius must be positive');
    return Math.acos(Math.max(-1, Math.min(1, dy / radius)));
  };

  const presetIds = Object.keys(CAMERA_PRESETS) as CameraPresetId[];
  const viewports: Array<[number, number]> = [
    [1920, 1080],
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [768, 900],
    [420, 820],
  ];

  for (const id of presetIds) {
    const base = CAMERA_PRESETS[id];
    const basePhi = computePolarAngle(base.position, base.target);
    assert.ok(
      basePhi <= MAX_ORBIT_POLAR_ANGLE,
      `base preset "${id}" polar angle ${basePhi.toFixed(4)} exceeds MAX_ORBIT_POLAR_ANGLE ${MAX_ORBIT_POLAR_ANGLE.toFixed(4)}`,
    );

    for (const [w, h] of viewports) {
      const framing = computeResponsiveCameraFraming(id, w, h);
      const phi = computePolarAngle(framing.position, framing.target);
      assert.ok(
        phi <= MAX_ORBIT_POLAR_ANGLE,
        `preset "${id}" at ${w}x${h} polar angle ${phi.toFixed(4)} exceeds MAX_ORBIT_POLAR_ANGLE ${MAX_ORBIT_POLAR_ANGLE.toFixed(4)}`,
      );
    }
  }
});


