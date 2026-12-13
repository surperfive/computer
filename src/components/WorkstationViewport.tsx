import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  HardwareControlId,
  MAX_ORBIT_POLAR_ANGLE,
  PatinaPreset,
  ShadingMode,
  StudioLightingMode,
  TextureSourceMode,
  WORKSTATION_DIMS,
  computeExplodedOffsets,
  computeResponsiveCameraFraming,
} from '../model/dimensions';
import {
  playDiskLaunch,
  playFloppyLatch,
  playHeavySwitch,
  playKeyClick,
  playKnobTick,
} from '../audio/retroSfx';
import { createStudioLightboxScene } from '../scene/studioEnvironment';
import { createProceduralTexturePack, loadImageAsset } from '../scene/textures';
import { WorkstationHandle, buildRetroWorkstation } from '../scene/buildWorkstation';

export interface CrtScreenProjection {
  visible: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportProps {
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  shadingMode: ShadingMode;
  lightingMode: StudioLightingMode;
  textureSource: TextureSourceMode;
  patina: PatinaPreset;
  explodeAmount: number;
  crtPower: boolean;
  onToggleCrtPower?: () => void;
  onActiveDiskChange?: (diskIndex: number | null) => void;
  onClickCrtScreen?: () => void;
  onStepCrtPage?: (delta: -1 | 1) => void;
  onCrtProjectionChange?: (projection: CrtScreenProjection) => void;
  onReady?: (info: { triangles: number; isSoftwareGl: boolean }) => void;
}

export interface ViewportHandle {
  exportGlb: () => Promise<void>;
  capturePng: () => void;
  triggerPhysicalKey: (key: string) => void;
  selectDisk: (diskIndex: number) => void;
  setDiskPageIndex: (pageIndex: number) => void;
  setCrtPageNumber: (pageNumber: number | null) => void;
}

// Reusable scratch vectors & raycaster allocated once outside render loop (zero GC)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _panUp = new THREE.Vector3();
const _panOffset = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _crtCorner = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointerNdc = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface LightingRigRefs {
  scene: THREE.Scene;
  renderer: THREE.WebGLRenderer;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  floorMat: THREE.MeshStandardMaterial;
  gridMat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
}

function applyStudioLighting(rig: LightingRigRefs, mode: StudioLightingMode) {
  if (mode === 'studioDark') {
    const bg = new THREE.Color(0x111419);
    rig.scene.background = bg;
    rig.scene.fog = new THREE.FogExp2(0x111419, 0.022);
    rig.scene.environmentIntensity = 0.98;
    rig.keyLight.color.setHex(0xfff1dc);
    rig.keyLight.intensity = 2.85;
    rig.fillLight.color.setHex(0xa8c2e8);
    rig.fillLight.intensity = 0.56;
    rig.hemiLight.color.setHex(0x88a8d4);
    rig.hemiLight.groundColor.setHex(0x221d18);
    rig.hemiLight.intensity = 0.45;
    rig.rimLight.color.setHex(0xcce0ff);
    rig.rimLight.intensity = 1.72;
    rig.floorMat.color.setHex(0x161a20);
    rig.floorMat.roughness = 0.72;
    rig.gridMat.opacity = 0.24;
    rig.shadowMat.opacity = 0.66;
    rig.renderer.toneMappingExposure = 1.08;
  } else if (mode === 'warmDesk') {
    const bg = new THREE.Color(0x231e19);
    rig.scene.background = bg;
    rig.scene.fog = new THREE.FogExp2(0x231e19, 0.02);
    rig.scene.environmentIntensity = 0.88;
    rig.keyLight.color.setHex(0xffdfad);
    rig.keyLight.intensity = 2.95;
    rig.fillLight.color.setHex(0xb8c8de);
    rig.fillLight.intensity = 0.50;
    rig.hemiLight.color.setHex(0xd4be9c);
    rig.hemiLight.groundColor.setHex(0x32261b);
    rig.hemiLight.intensity = 0.52;
    rig.rimLight.color.setHex(0xa8c4eb);
    rig.rimLight.intensity = 1.42;
    rig.floorMat.color.setHex(0x2d251d);
    rig.floorMat.roughness = 0.68;
    rig.gridMat.opacity = 0.12;
    rig.shadowMat.opacity = 0.62;
    rig.renderer.toneMappingExposure = 1.06;
  } else {
    // Blueprint Drafting Studio — sculpted product photography contrast
    const bg = new THREE.Color(0xeaecef);
    rig.scene.background = bg;
    rig.scene.fog = new THREE.FogExp2(0xeaecef, 0.015);
    rig.scene.environmentIntensity = 0.76;
    rig.keyLight.color.setHex(0xfff3df);
    rig.keyLight.intensity = 2.42;
    rig.fillLight.color.setHex(0xd0dff5);
    rig.fillLight.intensity = 0.48;
    rig.hemiLight.color.setHex(0xd0dff0);
    rig.hemiLight.groundColor.setHex(0x7c7060);
    rig.hemiLight.intensity = 0.42;
    rig.rimLight.color.setHex(0xe4efff);
    rig.rimLight.intensity = 1.32;
    rig.floorMat.color.setHex(0xe5e8ec);
    rig.floorMat.roughness = 0.86;
    rig.gridMat.opacity = 0.52;
    rig.shadowMat.opacity = 0.58;
    rig.renderer.toneMappingExposure = 1.02;
  }
}

export const WorkstationViewport = forwardRef<ViewportHandle, ViewportProps>(
  function WorkstationViewport(
    {
      cameraPreset,
      cameraTrigger,
      shadingMode,
      lightingMode,
      textureSource,
      patina,
      explodeAmount,
      crtPower,
      onToggleCrtPower,
      onActiveDiskChange,
      onClickCrtScreen,
      onStepCrtPage,
      onCrtProjectionChange,
      onReady,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const atlasImageRef = useRef<HTMLImageElement | null>(null);
    const [contextError, setContextError] = useState<string | null>(null);

    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    const onToggleCrtPowerRef = useRef(onToggleCrtPower);
    onToggleCrtPowerRef.current = onToggleCrtPower;
    const onActiveDiskChangeRef = useRef(onActiveDiskChange);
    onActiveDiskChangeRef.current = onActiveDiskChange;
    const onClickCrtScreenRef = useRef(onClickCrtScreen);
    onClickCrtScreenRef.current = onClickCrtScreen;
    const onStepCrtPageRef = useRef(onStepCrtPage);
    onStepCrtPageRef.current = onStepCrtPage;
    const onCrtProjectionChangeRef = useRef(onCrtProjectionChange);
    onCrtProjectionChangeRef.current = onCrtProjectionChange;

    // Mutable runtime bridge so prop updates never remount the WebGL context
    const runtimeRef = useRef<{
      workstation: WorkstationHandle | null;
      rig: LightingRigRefs | null;
      camera: THREE.PerspectiveCamera | null;
      controls: OrbitControls | null;
      renderer: THREE.WebGLRenderer | null;
      composer: EffectComposer | null;
      scene: THREE.Scene | null;
      maxAnisotropy: number;
      isSoftwareGl: boolean;
      cameraPreset: CameraPresetId;
      shadingMode: ShadingMode;
      textureSource: TextureSourceMode;
      patina: PatinaPreset;
      targetExplode: number;
      currentExplode: number;
      crtPower: boolean;
      animatingCamera: boolean;
      userOrbited: boolean;
      targetFov: number;
      requestRender: () => void;
    }>({
      workstation: null,
      rig: null,
      camera: null,
      controls: null,
      renderer: null,
      composer: null,
      scene: null,
      maxAnisotropy: 1,
      isSoftwareGl: false,
      cameraPreset,
      shadingMode,
      textureSource,
      patina,
      targetExplode: explodeAmount,
      currentExplode: explodeAmount,
      crtPower,
      animatingCamera: false,
      userOrbited: false,
      targetFov: CAMERA_PRESETS[cameraPreset].fov,
      requestRender: () => {},
    });

    useImperativeHandle(ref, () => ({
      exportGlb: async () => {
        const ws = runtimeRef.current.workstation;
        if (!ws) return;
        const exporter = new GLTFExporter();
        const buffer = await exporter.parseAsync(ws.root, { binary: true });
        if (buffer instanceof ArrayBuffer) {
          const blob = new Blob([buffer], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'aigc_workstation_1985.glb';
          a.click();
          URL.revokeObjectURL(url);
        }
      },
      capturePng: () => {
        const { renderer, composer, scene, camera } = runtimeRef.current;
        if (!renderer || !scene || !camera) return;
        if (composer) composer.render();
        else renderer.render(scene, camera);
        const dataUrl = renderer.domElement.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'aigc_workstation_1985_render.png';
        a.click();
      },
      triggerPhysicalKey: (key: string) => {
        const ws = runtimeRef.current.workstation;
        if (!ws) return;
        const label = ws.triggerKeyByPhysicalKey(key);
        if (label !== null) {
          playKeyClick(label === 'Space' || label === 'Enter' || label === 'Shift');
          runtimeRef.current.requestRender();
        }
      },
      selectDisk: (diskIndex: number) => {
        const ws = runtimeRef.current.workstation;
        if (!ws) return;
        const outcome = ws.triggerDiskByIndex(diskIndex);
        playDiskLaunch(outcome.mounted);
        onActiveDiskChangeRef.current?.(outcome.mounted ? outcome.diskIndex : null);
        runtimeRef.current.requestRender();
      },
      setDiskPageIndex: (pageIndex: number) => {
        const ws = runtimeRef.current.workstation;
        if (!ws) return;
        ws.setActiveDiskPageIndex(pageIndex);
        runtimeRef.current.requestRender();
      },
      setCrtPageNumber: (pageNumber: number | null) => {
        const ws = runtimeRef.current.workstation;
        if (!ws) return;
        ws.setCrtPageNumber(pageNumber);
        runtimeRef.current.requestRender();
      },
    }));

    // Mount WebGLRenderer & Three.js Scene exactly ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        setContextError('当前浏览器环境未启用 WebGL，无法渲染实时 3D 视图。');
        return;
      }

      const width = Math.max(1, container.clientWidth || window.innerWidth);
      const height = Math.max(1, container.clientHeight || window.innerHeight);

      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextError('WebGL 上下文已暂停，正在等待恢复。');
      };
      const handleContextRestored = () => {
        setContextError(null);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Scene & High-Contrast Studio Lightbox Environment Map
      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const lightboxScene = createStudioLightboxScene();
      const envRT = pmrem.fromScene(lightboxScene, 0.035);
      scene.environment = envRT.texture;
      lightboxScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      pmrem.dispose();

      // Camera & OrbitControls (aspect-aware initial framing so 3D hardware stays clear of overlays)
      const initialFraming = computeResponsiveCameraFraming(
        runtimeRef.current.cameraPreset,
        width,
        height,
      );
      const camera = new THREE.PerspectiveCamera(initialFraming.fov, width / height, 0.1, 140);
      camera.position.set(
        initialFraming.position.x,
        initialFraming.position.y,
        initialFraming.position.z,
      );

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(
        initialFraming.target.x,
        initialFraming.target.y,
        initialFraming.target.z,
      );
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.enablePan = true;
      controls.screenSpacePanning = true;
      controls.panSpeed = 1.0;
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: null, // Handled by dedicated Blender-style middle-mouse screen-space pan listener
        RIGHT: THREE.MOUSE.PAN,
      };
      controls.minDistance = 3.2;
      controls.maxDistance = 56;
      controls.maxPolarAngle = MAX_ORBIT_POLAR_ANGLE;
      controls.update();

      // Sculpted Four-Light Commercial Studio Rig
      const keyLight = new THREE.DirectionalLight(0xfff4e2, 2.38);
      keyLight.position.set(7.8, 11.8, 9.2);
      keyLight.target.position.set(1.8, 1.8, 0.8);
      scene.add(keyLight.target);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
      keyLight.shadow.radius = 2.6;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 32;
      const d = 8.4;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.018;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xd0dff5, 0.44);
      fillLight.position.set(-7.5, 4.2, 6.8);
      scene.add(fillLight);

      const hemiLight = new THREE.HemisphereLight(0xd0dff0, 0x7c7060, 0.42);
      hemiLight.position.set(0, 16, 0);
      scene.add(hemiLight);

      const rimLight = new THREE.DirectionalLight(0xe4efff, 1.22);
      rimLight.position.set(-7.5, 7.0, -8.2);
      scene.add(rimLight);

      // Studio Softbox RectAreaLights on hardware GPU (skipped on software WebGL)
      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const softboxTop = new THREE.RectAreaLight(0xfff7eb, 2.1, 7.5, 5.0);
        softboxTop.position.set(3.0, 9.4, 4.5);
        softboxTop.lookAt(0, 2.8, 0.2);
        scene.add(softboxTop);

        const softboxSide = new THREE.RectAreaLight(0xd6e6ff, 1.35, 3.2, 7.0);
        softboxSide.position.set(-8.5, 4.5, 5.2);
        softboxSide.lookAt(0, 2.8, 0.4);
        scene.add(softboxSide);
      }

      // Procedural Textures & Composite Hard-Surface Retro Workstation
      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const texturePack = createProceduralTexturePack('aged1985', maxAnisotropy, () => {
        runtimeRef.current.requestRender();
      });
      const workstation = buildRetroWorkstation(texturePack, isSoftwareGl);
      scene.add(workstation.root);

      // Grounding Studio Floor + Cast Shadow Catcher + Blueprint Grid + Soft Contact Shadows
      const floorGeo = new THREE.PlaneGeometry(70, 70);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0xe5e8ec,
        roughness: 0.86,
        metalness: 0.02,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.02;
      floor.receiveShadow = true;
      scene.add(floor);

      const floorShadowMat = new THREE.ShadowMaterial({ opacity: 0.22 });
      const floorShadowCatcher = new THREE.Mesh(floorGeo, floorShadowMat);
      floorShadowCatcher.rotation.x = -Math.PI / 2;
      floorShadowCatcher.position.y = -0.014;
      floorShadowCatcher.receiveShadow = true;
      scene.add(floorShadowCatcher);

      const gridGeo = new THREE.PlaneGeometry(42, 42);
      const gridMat = new THREE.MeshBasicMaterial({
        map: texturePack.blueprintFloorGrid,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const gridFloor = new THREE.Mesh(gridGeo, gridMat);
      gridFloor.rotation.x = -Math.PI / 2;
      gridFloor.position.y = 0.0;
      scene.add(gridFloor);

      // Soft contact shadow discs under desktop & keyboard (y = 0.004, depthWrite: false)
      const shadowGeo = new THREE.PlaneGeometry(7.2, 5.6);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: texturePack.contactShadow,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const deskShadow = new THREE.Mesh(shadowGeo, shadowMat);
      deskShadow.rotation.x = -Math.PI / 2;
      deskShadow.position.set(0, 0.004, -0.2);
      scene.add(deskShadow);

      const kbShadowGeo = new THREE.PlaneGeometry(6.4, 2.9);
      const kbShadow = new THREE.Mesh(kbShadowGeo, shadowMat);
      kbShadow.rotation.x = -Math.PI / 2;
      kbShadow.position.set(0, 0.004, WORKSTATION_DIMS.keyboard.centerZ);
      scene.add(kbShadow);

      const diskShadowGeo = new THREE.PlaneGeometry(4.9, 3.2);
      const diskShadow = new THREE.Mesh(diskShadowGeo, shadowMat);
      diskShadow.rotation.x = -Math.PI / 2;
      diskShadow.position.set(
        WORKSTATION_DIMS.diskStorage.centerX,
        0.004,
        WORKSTATION_DIMS.diskStorage.centerZ,
      );
      scene.add(diskShadow);

      const rig: LightingRigRefs = {
        scene,
        renderer,
        keyLight,
        fillLight,
        hemiLight,
        rimLight,
        floorMat,
        gridMat,
        shadowMat,
      };
      applyStudioLighting(rig, 'blueprint');

      // Hardware-GPU Post-Processing (Subtle Phosphor/Specular Bloom + ACES OutputPass)
      let composer: EffectComposer | null = null;
      let composerTarget: THREE.WebGLRenderTarget | null = null;
      let bloomPass: UnrealBloomPass | null = null;
      let outputPass: OutputPass | null = null;

      if (!isSoftwareGl && renderer.capabilities.isWebGL2) {
        try {
          const pixelRatio = renderer.getPixelRatio();
          composerTarget = new THREE.WebGLRenderTarget(
            Math.max(1, Math.floor(width * pixelRatio)),
            Math.max(1, Math.floor(height * pixelRatio)),
            {
              type: THREE.HalfFloatType,
              samples: 4,
            },
          );
          composer = new EffectComposer(renderer, composerTarget);
          composer.setPixelRatio(pixelRatio);
          composer.setSize(width, height);
          composer.addPass(new RenderPass(scene, camera));

          bloomPass = new UnrealBloomPass(
            new THREE.Vector2(width, height),
            0.11, // crisp hardware LED glow only; keeps CRT screen typography 100% razor-sharp
            0.3,
            1.12,
          );
          composer.addPass(bloomPass);
          outputPass = new OutputPass();
          composer.addPass(outputPass);
        } catch {
          composer?.dispose();
          composerTarget?.dispose();
          bloomPass?.dispose();
          outputPass?.dispose();
          composer = null;
          composerTarget = null;
          bloomPass = null;
          outputPass = null;
        }
      }

      // Coalesced on-demand renderer with fenceSync pacing on Software WebGL
      let frameId = 0;
      let ledTimerId = 0;
      let atlasTimerId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const pollStart = performance.now();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const timedOut = performance.now() - pollStart > 1500;
          const state = sync && !timedOut ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 8);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 8);
      }

      function stepTransitions(dt: number): boolean {
        const rt = runtimeRef.current;
        let stillMoving = false;

        // Smooth camera preset damping
        if (rt.animatingCamera) {
          if (isSoftwareGl) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            camera.fov = rt.targetFov;
            camera.updateProjectionMatrix();
            rt.animatingCamera = false;
          } else {
            const lambda = 7.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, lambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, lambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, lambda, dt);

            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLookAt.x, lambda, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLookAt.y, lambda, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLookAt.z, lambda, dt);

            camera.fov = THREE.MathUtils.damp(camera.fov, rt.targetFov, lambda, dt);
            camera.updateProjectionMatrix();

            const posDist = camera.position.distanceTo(_targetCamPos);
            const tgtDist = controls.target.distanceTo(_targetLookAt);
            if (posDist < 0.025 && tgtDist < 0.025 && Math.abs(camera.fov - rt.targetFov) < 0.08) {
              camera.position.copy(_targetCamPos);
              controls.target.copy(_targetLookAt);
              camera.fov = rt.targetFov;
              camera.updateProjectionMatrix();
              rt.animatingCamera = false;
            } else {
              stillMoving = true;
            }
          }
        }

        // Smooth exploded assembly damping
        if (Math.abs(rt.currentExplode - rt.targetExplode) > 0.001) {
          if (isSoftwareGl) {
            rt.currentExplode = rt.targetExplode;
          } else {
            rt.currentExplode = THREE.MathUtils.damp(rt.currentExplode, rt.targetExplode, 9.0, dt);
            if (Math.abs(rt.currentExplode - rt.targetExplode) < 0.002) {
              rt.currentExplode = rt.targetExplode;
            } else {
              stillMoving = true;
            }
          }
          workstation.applyExplodedOffsets(computeExplodedOffsets(rt.currentExplode));
        }

        // Advance tactile keycap spring returns, rotating floppy latch, dials & switches
        if (workstation.stepInteractions(dt)) {
          stillMoving = true;
        }

        return stillMoving;
      }

      const crtScreenY =
        WORKSTATION_DIMS.monitor.baseY +
        WORKSTATION_DIMS.monitor.height / 2 +
        WORKSTATION_DIMS.monitor.screenOffsetY;
      const crtScreenZ = WORKSTATION_DIMS.monitor.frontFaceZ - 0.24;
      const crtHalfW = WORKSTATION_DIMS.monitor.screenWidth / 2 - 0.005;
      const crtHalfH = WORKSTATION_DIMS.monitor.screenHeight / 2 - 0.005;
      let lastProj: CrtScreenProjection = { visible: false, left: 0, top: 0, width: 0, height: 0 };

      function syncCrtProjection() {
        const rt = runtimeRef.current;
        const cb = onCrtProjectionChangeRef.current;
        if (!cb) return;

        let next: CrtScreenProjection = { visible: false, left: 0, top: 0, width: 0, height: 0 };
        _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion);

        const canShow =
          rt.cameraPreset === 'crt' &&
          rt.shadingMode === 'pbr' &&
          rt.crtPower &&
          rt.currentExplode < 0.02 &&
          !rt.animatingCamera &&
          _camForward.z < -0.94;

        if (canShow) {
          camera.updateMatrixWorld();
          const rect = renderer.domElement.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            const projectPt = (wx: number, wy: number, wz: number) => {
              _crtCorner.set(wx, wy, wz).project(camera);
              return {
                x: rect.left + (_crtCorner.x * 0.5 + 0.5) * rect.width,
                y: rect.top + (-_crtCorner.y * 0.5 + 0.5) * rect.height,
                z: _crtCorner.z,
              };
            };
            const tl = projectPt(-crtHalfW, crtScreenY + crtHalfH, crtScreenZ);
            const tr = projectPt(crtHalfW, crtScreenY + crtHalfH, crtScreenZ);
            const bl = projectPt(-crtHalfW, crtScreenY - crtHalfH, crtScreenZ);
            const br = projectPt(crtHalfW, crtScreenY - crtHalfH, crtScreenZ);

            if (tl.z < 1 && tr.z < 1 && bl.z < 1 && br.z < 1) {
              const left = Math.max(tl.x, bl.x);
              const right = Math.min(tr.x, br.x);
              const top = Math.max(tl.y, tr.y);
              const bottom = Math.min(bl.y, br.y);
              const width = right - left;
              const height = bottom - top;
              if (width >= 140 && height >= 100) {
                next = { visible: true, left, top, width, height };
              }
            }
          }
        }

        const changed =
          next.visible !== lastProj.visible ||
          (next.visible &&
            (Math.abs(next.left - lastProj.left) > 0.6 ||
              Math.abs(next.top - lastProj.top) > 0.6 ||
              Math.abs(next.width - lastProj.width) > 0.6 ||
              Math.abs(next.height - lastProj.height) > 0.6));

        if (changed) {
          lastProj = next;
          cb(next);
        }
      }

      function requestRender() {
        if (disposed || document.hidden) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed || document.hidden) {
            renderBusy = false;
            return;
          }
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.1, (now - lastTime) / 1000);
          lastTime = now;

          let activeMotion = false;
          let dampingActive = false;
          try {
            activeMotion = stepTransitions(dt);
            dampingActive = controls.update();
            syncCrtProjection();
            workstation.updateLedAnimation(now / 1000, runtimeRef.current.crtPower);
            if (composer) composer.render();
            else renderer.render(scene, camera);
          } catch {
            if (composer) {
              composer.dispose();
              composerTarget?.dispose();
              bloomPass?.dispose();
              outputPass?.dispose();
              composer = null;
              composerTarget = null;
              bloomPass = null;
              outputPass = null;
              runtimeRef.current.composer = null;
              try {
                renderer.render(scene, camera);
              } catch {
                // Handled by webglcontextlost if context dropped
              }
            }
          }

          const done = () => {
            if (disposed) return;
            renderBusy = false;
            clearTimeout(ledTimerId);
            if (document.hidden) return;
            if (renderDirty || activeMotion || (!isSoftwareGl && dampingActive)) {
              requestRender();
            } else if (runtimeRef.current.crtPower) {
              // Cooperative idle LED pulse update (~8fps on GPU, ~2.6fps on SwiftShader) so main thread & GPU stay responsive
              ledTimerId = window.setTimeout(
                () => requestRender(),
                isSoftwareGl ? 380 : 125,
              );
            }
          };

          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      // Cancel scripted camera transition when user grabs OrbitControls
      const onControlsStart = () => {
        runtimeRef.current.animatingCamera = false;
        runtimeRef.current.userOrbited = true;
      };
      const onControlsChange = () => {
        requestRender();
      };
      controls.addEventListener('start', onControlsStart);
      controls.addEventListener('change', onControlsChange);

      // Raycast hover & click interaction for all 89 keys and 12 hardware controls
      let downX = 0;
      let downY = 0;
      let downButton = -1;
      renderer.domElement.style.cursor = 'grab';

      const updatePointerNdc = (e: PointerEvent): boolean => {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        return true;
      };

      const dispatchControlSound = (
        controlId: HardwareControlId,
        outcome: { togglePower?: boolean; mounted?: boolean },
      ) => {
        if (outcome.togglePower) {
          playHeavySwitch(!runtimeRef.current.crtPower);
        } else if (controlId === 'floppy525Latch' || controlId === 'floppy35Eject') {
          playFloppyLatch(outcome.mounted ?? true);
        } else if (
          controlId === 'monPagePrev' ||
          controlId === 'monPageNext' ||
          controlId === 'monSideRocker'
        ) {
          playKnobTick();
        } else {
          playHeavySwitch(true);
        }
      };

      // Dedicated Blender-style middle-mouse screen-space panning (immune to browser autoscroll quirks)
      let isMiddlePanning = false;
      let panLastX = 0;
      let panLastY = 0;

      const applyScreenSpacePan = (dx: number, dy: number) => {
        const viewportH = Math.max(1, renderer.domElement.clientHeight);
        const targetDist = camera.position.distanceTo(controls.target);
        const frustumH = 2 * targetDist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const unitsPerPx = frustumH / viewportH;

        camera.updateMatrix();
        _panRight.setFromMatrixColumn(camera.matrix, 0);
        _panUp.setFromMatrixColumn(camera.matrix, 1);

        _panOffset
          .set(0, 0, 0)
          .addScaledVector(_panRight, -dx * unitsPerPx)
          .addScaledVector(_panUp, dy * unitsPerPx);

        camera.position.add(_panOffset);
        controls.target.add(_panOffset);
        controls.update();
        requestRender();
      };

      const stopMiddlePan = () => {
        if (!isMiddlePanning) return;
        isMiddlePanning = false;
        renderer.domElement.style.cursor = 'grab';
        window.removeEventListener('pointermove', onWindowPointerMoveMiddlePan);
        window.removeEventListener('pointerup', onWindowPointerUpMiddlePan);
        window.removeEventListener('pointercancel', stopMiddlePan);
        window.removeEventListener('blur', stopMiddlePan);
      };

      const onWindowPointerMoveMiddlePan = (e: PointerEvent) => {
        if (!isMiddlePanning) return;
        const dx = e.clientX - panLastX;
        const dy = e.clientY - panLastY;
        panLastX = e.clientX;
        panLastY = e.clientY;
        if (dx !== 0 || dy !== 0) {
          applyScreenSpacePan(dx, dy);
        }
      };

      const onWindowPointerUpMiddlePan = (e: PointerEvent) => {
        if (e.button === 1 || !isMiddlePanning) {
          stopMiddlePan();
        }
      };

      // Suppress browser native middle-click autoscroll so middle-mouse panning works cleanly like Blender
      const onMouseDownPreventAutoscroll = (e: MouseEvent) => {
        if (e.button === 1) {
          e.preventDefault();
        }
      };
      const onAuxClick = (e: MouseEvent) => {
        if (e.button === 1) {
          e.preventDefault();
        }
      };

      let lastHoverCheck = 0;
      const onPointerMove = (e: PointerEvent) => {
        if (isMiddlePanning || (e.buttons & 4) !== 0 || (e.buttons & 2) !== 0) {
          renderer.domElement.style.cursor = 'move';
          return;
        }
        if ((e.buttons & 1) !== 0) {
          renderer.domElement.style.cursor = 'grabbing';
          return;
        }
        const now = performance.now();
        if (now - lastHoverCheck < 32) return;
        lastHoverCheck = now;
        if (!updatePointerNdc(e)) return;
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(workstation.interactiveTargets, false);
        const resolvedHover = hits.length > 0 ? workstation.resolveHit(hits[0]) : null;
        renderer.domElement.style.cursor =
          resolvedHover?.kind === 'crtScreen'
            ? 'zoom-in'
            : resolvedHover !== null
              ? 'pointer'
              : 'grab';
      };

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
        downButton = e.button;
        if (e.button === 1) {
          e.preventDefault();
          runtimeRef.current.animatingCamera = false;
          runtimeRef.current.userOrbited = true;
          isMiddlePanning = true;
          panLastX = e.clientX;
          panLastY = e.clientY;
          renderer.domElement.style.cursor = 'move';
          window.addEventListener('pointermove', onWindowPointerMoveMiddlePan);
          window.addEventListener('pointerup', onWindowPointerUpMiddlePan);
          window.addEventListener('pointercancel', stopMiddlePan);
          window.addEventListener('blur', stopMiddlePan);
          return;
        }
        if (e.button === 2) {
          e.preventDefault();
          renderer.domElement.style.cursor = 'move';
          return;
        }
        if (e.button === 0 && updatePointerNdc(e)) {
          _raycaster.setFromCamera(_pointerNdc, camera);
          const hits = _raycaster.intersectObjects(workstation.interactiveTargets, false);
          if (hits.length === 0 || workstation.resolveHit(hits[0]) === null) {
            renderer.domElement.style.cursor = 'grabbing';
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (downButton === 1 || downButton === 2) {
          downButton = -1;
          renderer.domElement.style.cursor = 'grab';
          return;
        }
        if (downButton !== 0) return;
        downButton = -1;
        const dragDist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dragDist > 5) {
          renderer.domElement.style.cursor = 'grab';
          return;
        }
        if (!updatePointerNdc(e)) return;
        _raycaster.setFromCamera(_pointerNdc, camera);
        const hits = _raycaster.intersectObjects(workstation.interactiveTargets, false);
        if (hits.length === 0) return;
        const resolved = workstation.resolveHit(hits[0]);
        if (!resolved) return;

        if (resolved.kind === 'key') {
          workstation.triggerKeyByIndex(resolved.globalIdx);
          playKeyClick(
            resolved.label === 'Space' || resolved.label === 'Enter' || resolved.label === 'Shift',
          );
          requestRender();
        } else if (resolved.kind === 'disk') {
          const outcome = workstation.triggerDiskByIndex(resolved.diskIndex);
          playDiskLaunch(outcome.mounted);
          onActiveDiskChangeRef.current?.(outcome.mounted ? outcome.diskIndex : null);
          requestRender();
        } else if (resolved.kind === 'crtScreen') {
          onClickCrtScreenRef.current?.();
        } else {
          const outcome = workstation.triggerControl(resolved.controlId);
          dispatchControlSound(resolved.controlId, outcome);
          if (outcome.togglePower) {
            onToggleCrtPowerRef.current?.();
          }
          if (outcome.pageDelta) {
            onStepCrtPageRef.current?.(outcome.pageDelta);
          }
          requestRender();
        }
      };

      renderer.domElement.addEventListener('mousedown', onMouseDownPreventAutoscroll);
      renderer.domElement.addEventListener('auxclick', onAuxClick);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      // Responsive ResizeObserver — reframes active camera preset cleanly to prevent text/model overlap
      const onResize = () => {
        if (!container || disposed) return;
        const w = Math.max(1, container.clientWidth || window.innerWidth);
        const h = Math.max(1, container.clientHeight || window.innerHeight);
        camera.aspect = w / h;

        const rt = runtimeRef.current;
        if (!rt.userOrbited) {
          const framing = computeResponsiveCameraFraming(rt.cameraPreset, w, h);
          _targetCamPos.set(framing.position.x, framing.position.y, framing.position.z);
          _targetLookAt.set(framing.target.x, framing.target.y, framing.target.z);
          rt.targetFov = framing.fov;
          if (!rt.animatingCamera) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLookAt);
            camera.fov = framing.fov;
            controls.update();
          }
        }

        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) {
          composer.setSize(w, h);
        }
        requestRender();
      };
      const resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container);

      const onVisibilityChange = () => {
        if (disposed) return;
        if (document.hidden) {
          cancelAnimationFrame(frameId);
          clearTimeout(ledTimerId);
          renderBusy = false;
        } else {
          lastTime = performance.now();
          requestRender();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      // Save runtime bridge
      runtimeRef.current = {
        workstation,
        rig,
        camera,
        controls,
        renderer,
        composer,
        scene,
        maxAnisotropy,
        isSoftwareGl,
        cameraPreset: runtimeRef.current.cameraPreset,
        shadingMode: runtimeRef.current.shadingMode,
        textureSource: runtimeRef.current.textureSource,
        patina: runtimeRef.current.patina,
        targetExplode: runtimeRef.current.targetExplode,
        currentExplode: 0,
        crtPower: runtimeRef.current.crtPower,
        animatingCamera: false,
        userOrbited: false,
        targetFov: initialFraming.fov,
        requestRender,
      };

      onReadyRef.current?.({
        triangles: workstation.getTriangleCount(),
        isSoftwareGl,
      });

      // Trigger first paint
      requestRender();

      // Load user's 3-view weathered texture atlas asynchronously and apply on next idle tick
      loadImageAsset('/assets/aistudio/image_51dec137.png')
        .then((img) => {
          if (disposed) return;
          atlasImageRef.current = img;
          atlasTimerId = window.setTimeout(() => {
            if (disposed) return;
            const rt = runtimeRef.current;
            workstation.setAppearance(rt.textureSource, rt.patina, maxAnisotropy, img);
            requestRender();
          }, 24);
        })
        .catch(() => {
          // Graceful fallback to procedural PBR if atlas asset is unavailable
        });

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        clearTimeout(ledTimerId);
        clearTimeout(atlasTimerId);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlsStart);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        window.removeEventListener('pointermove', onWindowPointerMoveMiddlePan);
        window.removeEventListener('pointerup', onWindowPointerUpMiddlePan);
        window.removeEventListener('pointercancel', stopMiddlePan);
        window.removeEventListener('blur', stopMiddlePan);
        renderer.domElement.removeEventListener('mousedown', onMouseDownPreventAutoscroll);
        renderer.domElement.removeEventListener('auxclick', onAuxClick);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

        workstation.dispose();
        texturePack.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        floorShadowMat.dispose();
        gridGeo.dispose();
        gridMat.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        kbShadowGeo.dispose();
        diskShadowGeo.dispose();
        composer?.dispose();
        composerTarget?.dispose();
        bloomPass?.dispose();
        outputPass?.dispose();
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Sync camera preset changes with responsive framing
    useEffect(() => {
      const rt = runtimeRef.current;
      rt.cameraPreset = cameraPreset;
      rt.userOrbited = false;
      if (!rt.camera || !rt.controls) return;
      const container = mountRef.current;
      const w = Math.max(1, container?.clientWidth || window.innerWidth);
      const h = Math.max(1, container?.clientHeight || window.innerHeight);
      const framing = computeResponsiveCameraFraming(cameraPreset, w, h);
      _targetCamPos.set(framing.position.x, framing.position.y, framing.position.z);
      _targetLookAt.set(framing.target.x, framing.target.y, framing.target.z);
      rt.targetFov = framing.fov;
      rt.animatingCamera = true;
      rt.requestRender();
    }, [cameraPreset, cameraTrigger]);

    // Sync shading mode
    useEffect(() => {
      const rt = runtimeRef.current;
      rt.shadingMode = shadingMode;
      if (!rt.workstation) return;
      rt.workstation.setShadingMode(shadingMode);
      rt.requestRender();
    }, [shadingMode]);

    // Sync lighting mode
    useEffect(() => {
      const rt = runtimeRef.current;
      if (!rt.rig) return;
      applyStudioLighting(rt.rig, lightingMode);
      rt.requestRender();
    }, [lightingMode]);

    // Sync texture source & patina wear preset
    useEffect(() => {
      const rt = runtimeRef.current;
      rt.textureSource = textureSource;
      rt.patina = patina;
      if (!rt.workstation) return;
      rt.workstation.setAppearance(
        textureSource,
        patina,
        rt.maxAnisotropy,
        atlasImageRef.current,
      );
      rt.requestRender();
    }, [textureSource, patina]);

    // Sync exploded assembly slider
    useEffect(() => {
      const rt = runtimeRef.current;
      rt.targetExplode = explodeAmount;
      rt.requestRender();
    }, [explodeAmount]);

    // Sync CRT power state
    useEffect(() => {
      const rt = runtimeRef.current;
      rt.crtPower = crtPower;
      if (!rt.workstation) return;
      rt.workstation.setCrtPower(crtPower);
      rt.requestRender();
    }, [crtPower]);

    return (
      <div className="relative w-full h-full">
        <div
          ref={mountRef}
          data-testid="threejs-viewport"
          aria-label="AIGC Workstation 1985 3D 交互式模型视图"
          className="w-full h-full"
        />
        {contextError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#EAECEF] p-6">
            <div className="max-w-md border border-[#C8CDD5] bg-[#EAECEF] p-6 text-left text-[#111317]">
              <p className="font-mono text-[10.5px] tracking-[0.09em] uppercase text-[#666E7C]">
                WEBGL // CONTEXT UNAVAILABLE
              </p>
              <p className="mt-1 text-base font-bold tracking-tight text-[#111317]">{contextError}</p>
              <div className="my-3 h-px w-full bg-[#C8CDD5]" />
              <p className="text-xs leading-relaxed text-[#4E5562]">
                您仍可通过顶部导航栏切换视图或浏览三视图参考对比。
              </p>
            </div>
          </div>
        )}
      </div>
    );
  },
);
