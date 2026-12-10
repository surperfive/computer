import * as THREE from 'three';

/**
 * Creates a centered 2D rounded rectangle Shape.
 */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

export interface CutoutSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
}

/**
 * Clockwise rounded-rectangle Path for punching clean holes inside CCW ExtrudeGeometry shapes.
 */
function createCwRoundedHolePath(
  cx: number,
  cy: number,
  width: number,
  height: number,
  radius: number,
): THREE.Path {
  const path = new THREE.Path();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw * 0.9, hh * 0.9);

  path.moveTo(cx - hw + r, cy - hh);
  path.quadraticCurveTo(cx - hw, cy - hh, cx - hw, cy - hh + r);
  path.lineTo(cx - hw, cy + hh - r);
  path.quadraticCurveTo(cx - hw, cy + hh, cx - hw + r, cy + hh);
  path.lineTo(cx + hw - r, cy + hh);
  path.quadraticCurveTo(cx + hw, cy + hh, cx + hw, cy + hh - r);
  path.lineTo(cx + hw, cy - hh + r);
  path.quadraticCurveTo(cx + hw, cy - hh, cx + hw - r, cy - hh);
  path.lineTo(cx - hw + r, cy - hh);
  return path;
}

/**
 * Extrudes a perforated ABS panel whose outer flush face sits at Z = 0 and whose
 * real wall thickness extends inward to Z = -depth, with true hollowed-out slot cutouts.
 */
export function createPerforatedPanelGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius = 0.03,
  bevelSize = 0.004,
  slots: CutoutSlot[] = [],
): THREE.BufferGeometry {
  const innerW = Math.max(0.02, width - bevelSize * 2);
  const innerH = Math.max(0.02, height - bevelSize * 2);
  const outer = createRoundedRectShape(
    innerW,
    innerH,
    Math.max(0.005, cornerRadius - bevelSize * 0.4),
  );

  for (const s of slots) {
    // Expand 2D hole path by bevelSize*2 so beveled inner walls settle at exact slot (w, h)
    const hw = s.w + bevelSize * 2;
    const hh = s.h + bevelSize * 2;
    const hr = s.r ?? Math.min(s.w, s.h) * 0.25;
    outer.holes.push(createCwRoundedHolePath(s.x, s.y, hw, hh, hr + bevelSize));
  }

  const innerD = Math.max(0.008, depth - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 4,
  });

  // Shift so outer flush face is at local Z = 0 and thickness extends inward to Z = -depth
  geo.translate(0, 0, -(innerD + bevelSize));
  normalizeBoxUVs(geo, Math.max(width, height, depth));
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (_x, _y, z) => {
    if (z >= -bevelSize * 1.15) return 1.0;
    const depthT = Math.min(1, (-z) / Math.max(0.01, depth));
    return 1.0 - 0.52 * depthT;
  });
  return geo;
}

function applyVertexColorAO(
  geo: THREE.BufferGeometry,
  aoFn: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number,
) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const ao = Math.max(
      0.45,
      Math.min(
        1.0,
        aoFn(
          pos.getX(i),
          pos.getY(i),
          pos.getZ(i),
          norm ? norm.getX(i) : 0,
          norm ? norm.getY(i) : 1,
          norm ? norm.getZ(i) : 0,
        ),
      ),
    );
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * Extrudes a centered chamfered/beveled box with authentic hard-surface edge highlights.
 */
export function createBeveledBoxGeometry(
  width: number,
  height: number,
  depth: number,
  cornerRadius = 0.06,
  bevelSize = 0.035,
  bevelSegments = 3,
): THREE.BufferGeometry {
  const innerW = Math.max(0.02, width - bevelSize * 2);
  const innerH = Math.max(0.02, height - bevelSize * 2);
  const innerD = Math.max(0.01, depth - bevelSize * 2);
  const shape = createRoundedRectShape(innerW, innerH, Math.max(0.01, cornerRadius - bevelSize * 0.5));

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments,
    curveSegments: 8,
  });

  geo.translate(0, 0, -innerD / 2);
  normalizeBoxUVs(geo, Math.max(width, height, depth));
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (_x, y, _z, _nx, ny) => {
    // Subtle downward-face & bottom-edge ground bounce darkening
    if (ny < -0.5) return 0.78;
    const hNorm = (y + height / 2) / Math.max(0.05, height);
    return 0.88 + 0.12 * Math.min(1, hNorm * 1.4);
  });
  return geo;
}

/**
 * Creates a true hollow CRT front bezel frame with a beveled recessed aperture.
 */
export function createHollowBezelGeometry(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  depth: number,
  innerOffsetY: number,
  outerR = 0.12,
  innerR = 0.14,
  bevel = 0.045,
): THREE.BufferGeometry {
  const outer = createRoundedRectShape(outerW - bevel * 2, outerH - bevel * 2, Math.max(0.02, outerR - bevel * 0.4));

  // Cut screen aperture hole (counter-clockwise path)
  const hole = new THREE.Path();
  const hw = innerW / 2;
  const hh = innerH / 2;
  const r = Math.min(innerR, hw * 0.4, hh * 0.4);
  const oy = innerOffsetY;

  hole.moveTo(-hw + r, oy - hh);
  hole.quadraticCurveTo(-hw, oy - hh, -hw, oy - hh + r);
  hole.lineTo(-hw, oy + hh - r);
  hole.quadraticCurveTo(-hw, oy + hh, -hw + r, oy + hh);
  hole.lineTo(hw - r, oy + hh);
  hole.quadraticCurveTo(hw, oy + hh, hw, oy + hh - r);
  hole.lineTo(hw, oy - hh + r);
  hole.quadraticCurveTo(hw, oy - hh, hw - r, oy - hh);
  hole.lineTo(-hw + r, oy - hh);

  outer.holes.push(hole);

  const innerD = Math.max(0.05, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -innerD / 2);
  normalizeBoxUVs(geo, Math.max(outerW, outerH));
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (x, y, z, _nx, ny) => {
    const dx = Math.max(0, Math.abs(x) - innerW / 2);
    const dy = Math.max(0, Math.abs(y - innerOffsetY) - innerH / 2);
    const distInner = Math.hypot(dx, dy);
    // Deep recessed CRT aperture throat gets strong ambient occlusion
    let ao = 1.0;
    if (distInner < 0.14) {
      const zDepth = Math.max(0, (depth * 0.35 - z) / (depth * 0.75));
      ao *= 0.62 + 0.38 * (1 - Math.min(1, zDepth));
    }
    if (ny < -0.5) ao *= 0.84;
    return ao;
  });
  return geo;
}

export interface LoftCutoutWindow {
  ringIdx: number;
  edge: 'top' | 'left' | 'right';
  vMin: number;
  vMax: number;
  minCoord: number;
  maxCoord: number;
}

/**
 * Creates the custom lofted tapered CRT rear shell matching the Side View and Back View silhouettes,
 * supporting true rectangular cutout openings for perforated cooling louver panels.
 */
export function createLoftedCrtShellGeometry(
  rings: { z: number; w: number; h: number; cy: number; r: number }[],
  cornerSamples = 5,
  options: { capBack?: boolean; cutouts?: LoftCutoutWindow[] } = {},
): THREE.BufferGeometry {
  const { capBack = true, cutouts = [] } = options;

  // Sample points around a rounded rectangle in CCW order looking from +Z
  const sampleRing = (ring: { z: number; w: number; h: number; cy: number; r: number }) => {
    const pts: THREE.Vector3[] = [];
    const hw = ring.w / 2;
    const hh = ring.h / 2;
    const r = Math.min(ring.r, hw * 0.45, hh * 0.45);
    const corners = [
      { cx: hw - r, cy: ring.cy + hh - r, a0: 0, a1: Math.PI / 2 },
      { cx: -hw + r, cy: ring.cy + hh - r, a0: Math.PI / 2, a1: Math.PI },
      { cx: -hw + r, cy: ring.cy - hh + r, a0: Math.PI, a1: Math.PI * 1.5 },
      { cx: hw - r, cy: ring.cy - hh + r, a0: Math.PI * 1.5, a1: Math.PI * 2 },
    ];
    for (const c of corners) {
      for (let i = 0; i <= cornerSamples; i++) {
        const a = c.a0 + (c.a1 - c.a0) * (i / cornerSamples);
        pts.push(new THREE.Vector3(c.cx + Math.cos(a) * r, c.cy + Math.sin(a) * r, ring.z));
      }
    }
    return pts;
  };

  const ringPoints = rings.map(sampleRing);
  const ringLen = ringPoints[0].length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri < ringPoints.length; ri++) {
    const vCoord = ri / Math.max(1, ringPoints.length - 1);
    for (let pi = 0; pi < ringLen; pi++) {
      const p = ringPoints[ri][pi];
      positions.push(p.x, p.y, p.z);
      uvs.push(pi / ringLen, vCoord);
    }
  }

  const perCorner = cornerSamples + 1;
  const topEdgePi = cornerSamples;
  const leftEdgePi = 2 * perCorner - 1;
  const rightEdgePi = 4 * perCorner - 1;

  const findCutout = (ri: number, pi: number): LoftCutoutWindow | undefined => {
    for (const c of cutouts) {
      if (c.ringIdx !== ri) continue;
      if (c.edge === 'top' && pi === topEdgePi) return c;
      if (c.edge === 'left' && pi === leftEdgePi) return c;
      if (c.edge === 'right' && pi === rightEdgePi) return c;
    }
    return undefined;
  };

  for (let ri = 0; ri < ringPoints.length - 1; ri++) {
    for (let pi = 0; pi < ringLen; pi++) {
      const nextPi = (pi + 1) % ringLen;
      const a = ri * ringLen + pi;
      const b = ri * ringLen + nextPi;
      const c = (ri + 1) * ringLen + nextPi;
      const d = (ri + 1) * ringLen + pi;

      const cutout = findCutout(ri, pi);
      if (!cutout) {
        // Outward CCW winding as rings progress toward -Z (front -> back)
        indices.push(a, c, b, a, d, c);
        continue;
      }

      // Subdivide the planar side/top quad into a 3x3 frame around the cutout hole
      const pA = ringPoints[ri][pi];
      const pB = ringPoints[ri][nextPi];
      const pD = ringPoints[ri + 1][pi];
      const pC = ringPoints[ri + 1][nextPi];
      const vVals = [0, cutout.vMin, cutout.vMax, 1];
      const grid: number[][] = [];

      for (let rIdx = 0; rIdx < 4; rIdx++) {
        const v = vVals[rIdx];
        const pStart = new THREE.Vector3().lerpVectors(pA, pD, v);
        const pEnd = new THREE.Vector3().lerpVectors(pB, pC, v);

        const coords =
          cutout.edge === 'top'
            ? [pStart.x, cutout.maxCoord, cutout.minCoord, pEnd.x]
            : cutout.edge === 'left'
              ? [pStart.y, cutout.maxCoord, cutout.minCoord, pEnd.y]
              : [pStart.y, cutout.minCoord, cutout.maxCoord, pEnd.y];

        const rowVerts: number[] = [];
        for (let cIdx = 0; cIdx < 4; cIdx++) {
          if (rIdx === 0 && cIdx === 0) {
            rowVerts.push(a);
          } else if (rIdx === 0 && cIdx === 3) {
            rowVerts.push(b);
          } else if (rIdx === 3 && cIdx === 0) {
            rowVerts.push(d);
          } else if (rIdx === 3 && cIdx === 3) {
            rowVerts.push(c);
          } else {
            const x = cutout.edge === 'top' ? coords[cIdx] : pStart.x;
            const y = cutout.edge === 'top' ? pStart.y : coords[cIdx];
            const z = pStart.z;
            const idx = positions.length / 3;
            positions.push(x, y, z);
            uvs.push(0.5, 0.5);
            rowVerts.push(idx);
          }
        }
        grid.push(rowVerts);
      }

      for (let rIdx = 0; rIdx < 3; rIdx++) {
        for (let cIdx = 0; cIdx < 3; cIdx++) {
          if (rIdx === 1 && cIdx === 1) continue; // Open cutout window!
          const qa = grid[rIdx][cIdx];
          const qb = grid[rIdx][cIdx + 1];
          const qc = grid[rIdx + 1][cIdx + 1];
          const qd = grid[rIdx + 1][cIdx];
          indices.push(qa, qc, qb, qa, qd, qc);
        }
      }
    }
  }

  // Cap the back face (last ring, facing -Z) unless replaced by a perforated rear backplate
  if (capBack) {
    const lastRing = rings[rings.length - 1];
    const backCenterIdx = positions.length / 3;
    positions.push(0, lastRing.cy, lastRing.z);
    uvs.push(0.5, 0.5);
    const lastBase = (ringPoints.length - 1) * ringLen;
    for (let pi = 0; pi < ringLen; pi++) {
      const nextPi = (pi + 1) % ringLen;
      indices.push(backCenterIdx, lastBase + nextPi, lastBase + pi);
    }
  }

  // Cap the front face (first ring, facing +Z) so exploded view has solid rear wall
  const firstRing = rings[0];
  const frontCenterIdx = positions.length / 3;
  positions.push(0, firstRing.cy, firstRing.z);
  uvs.push(0.5, 0.5);
  for (let pi = 0; pi < ringLen; pi++) {
    const nextPi = (pi + 1) % ringLen;
    indices.push(frontCenterIdx, pi, nextPi);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  normalizeBoxUVs(geo, 4.2);
  geo.computeVertexNormals();
  const minY = Math.min(...rings.map((r) => r.cy - r.h / 2));
  applyVertexColorAO(geo, (_x, y, _z, _nx, ny) => {
    let ao = 1.0;
    if (ny < -0.4) ao *= 0.80;
    const hAboveBottom = y - minY;
    if (hAboveBottom < 0.45) {
      ao *= 0.84 + 0.16 * (hAboveBottom / 0.45);
    }
    return ao;
  });
  return geo;
}

/**
 * Generates a subtly convex curved CRT display mesh so studio reflections roll across the glass.
 */
export function createCurvedCrtGeometry(
  width: number,
  height: number,
  bulge = 0.11,
  segX = 24,
  segY = 18,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i) / (width / 2);
    const ny = pos.getY(i) / (height / 2);
    const r2 = Math.min(1.6, nx * nx * 0.72 + ny * ny * 0.72);
    const z = bulge * Math.cos(r2 * 0.95);
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes the retro angled-chin desktop front profile along X (matches Side View).
 * Keeps upper front face near z = 0.08 while lower 38% angles smoothly forward as a chin lip.
 */
export function createDesktopChinGeometry(
  width: number,
  height: number,
  chinOutset: number,
  bevel = 0.03,
): THREE.BufferGeometry {
  // 2D shape in (Z, Y) plane, then rotated around Y so extrusion runs along X
  const shape = new THREE.Shape();
  const h = height - bevel * 2;
  const backZ = -0.18;
  const upperFrontZ = 0.06;
  const chinFrontZ = upperFrontZ + chinOutset * 0.65;

  shape.moveTo(backZ, 0);
  shape.lineTo(chinFrontZ, 0);
  shape.lineTo(chinFrontZ, h * 0.24);
  shape.lineTo(upperFrontZ, h * 0.42);
  shape.lineTo(upperFrontZ, h);
  shape.lineTo(backZ, h);
  shape.closePath();

  const innerW = Math.max(0.1, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });

  // Rotate so shape X becomes +Z, shape Y stays +Y, extrusion Z becomes X
  geo.translate(0, -h / 2, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, width);
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (_x, y, z, _nx, ny) => {
    let ao = 1.0;
    if (ny < -0.5) ao *= 0.76;
    if (y < -h * 0.25) ao *= 0.86;
    if (y > -h * 0.14 && y < h * 0.08 && z > 0.04) ao *= 0.90;
    return ao;
  });
  return geo;
}

/**
 * Extrudes the retro IBM Model M / XT ergonomic wedge keyboard chassis along X (matches Side View).
 */
export function createKeyboardWedgeGeometry(
  width: number,
  depth: number,
  rearH: number,
  frontH: number,
  bevel = 0.035,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hd = depth / 2 - bevel;
  // In shape space: x = z coordinate (+x is front), y = height from bottom
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(hd, frontH - bevel);
  shape.lineTo(hd - 0.18, frontH + 0.02 - bevel);
  shape.lineTo(-hd + 0.12, rearH - bevel);
  shape.lineTo(-hd, rearH - bevel - 0.04);
  shape.closePath();

  const innerW = Math.max(0.2, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });

  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, width);
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (_x, y, _z, _nx, ny) => {
    if (ny < -0.5 || y < 0.08) return 0.78;
    return 0.92 + 0.08 * Math.min(1, y / Math.max(0.1, rearH));
  });
  return geo;
}

/**
 * Creates a tapered, subtly dished PBT sculpted keycap geometry for InstancedMesh rendering.
 */
export function createSculptedKeycapGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1, 2, 1, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0) {
      // Taper top face inward like vintage IBM cylindrical keycaps
      const tx = x * 0.78;
      const tz = z * 0.78;
      // Subtle concave dish in the center of the top face
      const dish = Math.abs(x) < 0.1 && Math.abs(z) < 0.1 ? -0.025 : 0;
      pos.setXYZ(i, tx, y + dish, tz);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  applyVertexColorAO(geo, (x, y, z) => {
    if (y < 0) return 0.58; // Dark key-well skirt occlusion between keys
    if (Math.abs(x) < 0.1 && Math.abs(z) < 0.1) return 0.94;
    return 1.0;
  });
  return geo;
}

/**
 * Triplanar-style box UV projection so procedural ABS grain never stretches on beveled extrusions.
 */
function normalizeBoxUVs(geo: THREE.BufferGeometry, scale: number) {
  geo.computeVertexNormals();
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  if (!pos || !norm || !uv) return;

  const inv = 1 / Math.max(0.5, scale * 0.65);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const nz = Math.abs(norm.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    if (ny >= nx && ny >= nz) {
      uv.setXY(i, x * inv + 0.5, z * inv + 0.5);
    } else if (nx >= ny && nx >= nz) {
      uv.setXY(i, z * inv + 0.5, y * inv + 0.5);
    } else {
      uv.setXY(i, x * inv + 0.5, y * inv + 0.5);
    }
  }
  uv.needsUpdate = true;
}
