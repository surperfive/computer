import * as THREE from 'three';

/**
 * Builds a high-contrast photographic studio lightbox scene for PMREM environment reflections.
 * Unlike a uniform gray room, asymmetric overhead softboxes, cool side bounce strips,
 * and dark negative-fill walls produce crisp specular catchlights along hard-surface bevels,
 * brushed galvanized steel, chrome fasteners, and curved CRT glass.
 */
export function createStudioLightboxScene(): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x14171c);

  // Matte charcoal-slate studio enclosure (negative fill preserves bevel contrast without dead-black metals)
  const roomGeo = new THREE.BoxGeometry(28, 18, 28);
  const roomMat = new THREE.MeshBasicMaterial({
    color: 0x262c36,
    side: THREE.BackSide,
  });
  const room = new THREE.Mesh(roomGeo, roomMat);
  room.position.set(0, 6, 0);
  envScene.add(room);

  // Studio floor bounce card (warm neutral sweep under chassis, keyboard & rear steel plate)
  const floorGeo = new THREE.PlaneGeometry(26, 26);
  const floorMat = new THREE.MeshBasicMaterial({ color: 0x6c665d });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.2;
  envScene.add(floor);

  const addPanel = (
    w: number,
    h: number,
    colorHex: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Primary overhead warm-white softbox (creates broad highlight across monitor crown & keycaps)
  addPanel(11, 7, 0xfff5e4, [3.5, 11.5, 5.5], [0, 2, 0]);

  // Secondary top-rear cool kicker strip (catches upper rear shell & cooling vent chamfers)
  addPanel(10, 3.6, 0xd8e8ff, [-4.5, 10.0, -7.5], [0, 2.5, 0]);

  // Right vertical key diffuser strip (produces crisp curved reflection band on CRT glass & side ribs)
  addPanel(3.4, 9.5, 0xfff0d8, [10.5, 4.5, 6.5], [0, 2.8, 0.5]);

  // Left cool fill strip (separates shadow side from backdrop)
  addPanel(3.8, 8.5, 0xbcd4f5, [-10.5, 4.2, 4.5], [0, 2.5, 0.2]);

  // Upper-left studio window catchlight for curved CRT smoked glass cover (subtle grazing reflection)
  addPanel(3.2, 4.6, 0xc2d3ea, [-4.4, 5.8, 10.6], [0, 3.1, 1.0]);

  // Rear cyclorama bounce wall spanning below & across horizon (illuminates galvanized PSU steel in Back View)
  addPanel(14.0, 8.5, 0xdbe3ee, [0, 0.8, -12.0], [0, 1.2, -1.8]);

  return envScene;
}
