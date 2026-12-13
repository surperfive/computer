import {
  HardDrive,
  Monitor,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlueprintModal } from './components/BlueprintModal';
import { ControlDock } from './components/ControlDock';
import { PortfolioDrawer } from './components/PortfolioDrawer';
import {
  HeroMenuOptionId,
  PortfolioDrawerTab,
  PortfolioHeroOverlay,
} from './components/PortfolioHeroOverlay';
import {
  ComputerScreenMode,
  ComputerScreenOverlay,
} from './components/ComputerScreenOverlay';
import {
  CrtScreenProjection,
  ViewportHandle,
  WorkstationViewport,
} from './components/WorkstationViewport';
import {
  CameraPresetId,
  DISK_CARTRIDGES,
  PatinaPreset,
  ShadingMode,
  StudioLightingMode,
  TextureSourceMode,
  ViewportLayoutMode,
  getViewportLayoutMode,
} from './model/dimensions';

export default function App() {
  const viewportRef = useRef<ViewportHandle | null>(null);
  const mountCameraTimerRef = useRef<number | null>(null);
  const currentCrtPageRef = useRef<number>(1);

  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [shadingMode, setShadingMode] = useState<ShadingMode>('pbr');
  const [lightingMode, setLightingMode] = useState<StudioLightingMode>('blueprint');
  const [textureSource, setTextureSource] = useState<TextureSourceMode>('atlas');
  const [patina, setPatina] = useState<PatinaPreset>('aged1985');
  const [explodeAmount, setExplodeAmount] = useState(0);
  const [crtPower, setCrtPower] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(true);
  const [toolsPanelHeight, setToolsPanelHeight] = useState(0);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [activeDiskIndex, setActiveDiskIndex] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<PortfolioDrawerTab | null>(null);
  const [contactExpanded, setContactExpanded] = useState(false);
  const [viewportReady, setViewportReady] = useState(false);
  const [crtProjection, setCrtProjection] = useState<CrtScreenProjection | null>(null);
  const [htmlTargetPage, setHtmlTargetPage] = useState<number | null>(null);
  const [htmlPageTrigger, setHtmlPageTrigger] = useState(0);
  const [viewportMetrics, setViewportMetrics] = useState<{
    layoutMode: ViewportLayoutMode;
    isCompactHeight: boolean;
  }>(() => {
    if (typeof window === 'undefined') {
      return { layoutMode: 'split', isCompactHeight: false };
    }
    return {
      layoutMode: getViewportLayoutMode(window.innerWidth, window.innerHeight),
      isCompactHeight: window.innerHeight < 740,
    };
  });

  useEffect(() => {
    const syncViewport = () => {
      const nextMode = getViewportLayoutMode(window.innerWidth, window.innerHeight);
      const nextCompact = window.innerHeight < 740;
      setViewportMetrics((prev) =>
        prev.layoutMode === nextMode && prev.isCompactHeight === nextCompact
          ? prev
          : { layoutMode: nextMode, isCompactHeight: nextCompact },
      );
    };
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  const { layoutMode, isCompactHeight } = viewportMetrics;
  const isDark = lightingMode !== 'blueprint';
  const showHeroOverlay =
    activeDrawer === null &&
    (cameraPreset === 'hero' || cameraPreset === 'diskBox' || cameraPreset === 'crt');
  const activeHeroOption: HeroMenuOptionId | null =
    contactExpanded
      ? 'contact'
      : activeDrawer === 'contact'
        ? 'contact'
        : cameraPreset === 'crt'
          ? 'works'
          : cameraPreset === 'diskBox'
            ? 'select'
            : null;

  const clearMountCameraTimer = useCallback(() => {
    if (mountCameraTimerRef.current !== null) {
      window.clearTimeout(mountCameraTimerRef.current);
      mountCameraTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearMountCameraTimer, [clearMountCameraTimer]);

  const handleSelectCamera = useCallback(
    (preset: CameraPresetId) => {
      clearMountCameraTimer();
      setCameraPreset(preset);
      setCameraTrigger((n) => n + 1);
    },
    [clearMountCameraTimer],
  );

  const handleReturnHome = useCallback(() => {
    setActiveDrawer(null);
    setContactExpanded(false);
    handleSelectCamera('hero');
  }, [handleSelectCamera]);

  const handleFocusScreen = useCallback(() => {
    setActiveDrawer(null);
    setContactExpanded(false);
    handleSelectCamera('crt');
  }, [handleSelectCamera]);

  const handleFocusDiskBox = useCallback(() => {
    setActiveDrawer(null);
    setContactExpanded(false);
    handleSelectCamera('diskBox');
  }, [handleSelectCamera]);

  const handleToggleFocusScreen = useCallback(() => {
    if (cameraPreset === 'crt' && activeDrawer === null) {
      handleReturnHome();
    } else {
      handleFocusScreen();
    }
  }, [cameraPreset, activeDrawer, handleReturnHome, handleFocusScreen]);

  const handleToggleFocusDiskBox = useCallback(() => {
    if (cameraPreset === 'diskBox' && activeDrawer === null) {
      handleReturnHome();
    } else {
      handleFocusDiskBox();
    }
  }, [cameraPreset, activeDrawer, handleReturnHome, handleFocusDiskBox]);

  const extractPageNumber = (url: string | undefined): number | null => {
    if (!url) return null;
    const match = url.match(/page-(\d+)\.jpg$/);
    if (!match) return null;
    const num = parseInt(match[1], 10);
    return Number.isFinite(num) && num >= 1 && num <= 42 ? num : null;
  };

  const handleActiveDiskChange = useCallback(
    (nextDiskIndex: number | null) => {
      setActiveDiskIndex(nextDiskIndex);
      if (nextDiskIndex !== null) {
        const spec = DISK_CARTRIDGES[nextDiskIndex];
        const pageNum = extractPageNumber(spec?.previewImage);
        if (pageNum !== null) {
          currentCrtPageRef.current = pageNum;
          setHtmlTargetPage(pageNum);
          setHtmlPageTrigger((n) => n + 1);
        }
      } else {
        currentCrtPageRef.current = 1;
        setHtmlTargetPage(1);
        setHtmlPageTrigger((n) => n + 1);
      }
      clearMountCameraTimer();
      if (nextDiskIndex !== null && cameraPreset !== 'crt') {
        // Brief beat so the user sees the cartridge lock in & green LED light up before gliding to the CRT screen
        mountCameraTimerRef.current = window.setTimeout(() => {
          mountCameraTimerRef.current = null;
          setActiveDrawer(null);
          setCameraPreset('crt');
          setCameraTrigger((n) => n + 1);
        }, 420);
      }
    },
    [cameraPreset, clearMountCameraTimer],
  );

  const handleMountWorkDisk = useCallback(
    (diskIndex: number, focusDiskBox = false) => {
      if (focusDiskBox) {
        setActiveDrawer(null);
        handleSelectCamera('diskBox');
      }
      viewportRef.current?.selectDisk(diskIndex);
    },
    [handleSelectCamera],
  );

  const handleClickCrtScreen = useCallback(() => {
    if (cameraPreset === 'crt') {
      setLightboxOpen(true);
    } else {
      handleFocusScreen();
    }
  }, [cameraPreset, handleFocusScreen]);

  const handleHtmlPageChange = useCallback((pageNum: number) => {
    currentCrtPageRef.current = pageNum;
    viewportRef.current?.setCrtPageNumber(pageNum);
  }, []);

  const handleStepCrtPage = useCallback((delta: -1 | 1) => {
    const cur = currentCrtPageRef.current;
    const nextPage = delta > 0 ? (cur >= 42 ? 1 : cur + 1) : cur <= 1 ? 42 : cur - 1;
    currentCrtPageRef.current = nextPage;
    setHtmlTargetPage(nextPage);
    setHtmlPageTrigger((n) => n + 1);
    viewportRef.current?.setCrtPageNumber(nextPage);
  }, []);

  const screenMode: ComputerScreenMode = lightboxOpen
    ? 'fullscreen'
    : cameraPreset === 'crt' &&
        activeDrawer === null &&
        !showBlueprint &&
        crtProjection?.visible
      ? 'crt'
      : 'hidden';

  // Keyboard shortcuts: H to toggle 3D tool dock, 1-5 for camera presets, Escape to close drawers/modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === '1') {
        handleSelectCamera('hero');
      } else if (e.key === '2') {
        handleSelectCamera('front');
      } else if (e.key === '3') {
        handleSelectCamera('side');
      } else if (e.key === '4') {
        handleSelectCamera('back');
      } else if (e.key === '5') {
        handleSelectCamera('diskBox');
      } else if (e.key === 'Escape') {
        if (lightboxOpen) {
          setLightboxOpen(false);
          return;
        }
        setActiveDrawer(null);
        setContactExpanded(false);
        setDockCollapsed(true);
        setShowBlueprint(false);
        viewportRef.current?.triggerPhysicalKey('Escape');
      } else if (
        !lightboxOpen &&
        !activeDrawer &&
        !showBlueprint &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        if (e.key === ' ' || e.key === 'Tab' || e.key.startsWith('Arrow')) {
          e.preventDefault();
        }
        viewportRef.current?.triggerPhysicalKey(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectCamera, lightboxOpen, activeDrawer, showBlueprint]);

  const topBarInk = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const navBtnIdle = isDark
    ? 'text-[#A2AAB8] hover:text-[#FBBF24]'
    : 'text-[#4E5562] hover:text-[#D97706]';
  const navBtnActive = isDark
    ? 'text-[#FBBF24] font-semibold'
    : 'text-[#D97706] font-semibold';

  return (
    <main
      data-camera={cameraPreset}
      data-shading={shadingMode}
      data-lighting={lightingMode}
      data-texture-source={textureSource}
      data-explode={Math.round(explodeAmount * 100)}
      data-active-disk={activeDiskIndex === null ? 'none' : String(activeDiskIndex)}
      data-drawer={activeDrawer ?? 'none'}
      data-layout={layoutMode}
      className="relative h-screen w-screen overflow-hidden select-none"
    >
      {/* Full-Viewport Interactive Three.js 3D Stage */}
      <WorkstationViewport
        ref={viewportRef}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        shadingMode={shadingMode}
        lightingMode={lightingMode}
        textureSource={textureSource}
        patina={patina}
        explodeAmount={explodeAmount}
        crtPower={crtPower}
        onToggleCrtPower={() => setCrtPower((p) => !p)}
        onActiveDiskChange={handleActiveDiskChange}
        onClickCrtScreen={handleClickCrtScreen}
        onStepCrtPage={handleStepCrtPage}
        onCrtProjectionChange={setCrtProjection}
        onReady={() => setViewportReady(true)}
      />

      {/* Frameless Minimalist Architectural Top Bar */}
      <header
        className={`pointer-events-none fixed top-0 right-0 left-0 z-30 flex h-11 items-center justify-between gap-3 px-3.5 sm:h-12 sm:px-5 lg:h-13 lg:px-8 ${topBarInk}`}
      >
        <button
          type="button"
          onClick={handleReturnHome}
          className="pointer-events-auto font-mono text-[10px] font-medium tracking-[0.08em] uppercase transition-opacity hover:opacity-75 whitespace-nowrap shrink-0 sm:text-[11px] lg:text-xs"
        >
          <span className="hidden md:inline">ZRH // VISUAL DESIGN PORTFOLIO 2026 · 作品集</span>
          <span className="md:hidden">ZRH // PORTFOLIO 2026</span>
        </button>

        <nav
          aria-label="顶部快捷导航"
          className="pointer-events-auto flex items-center gap-2.5 overflow-x-auto sm:gap-3.5 lg:gap-4"
        >
          <button
            type="button"
            onClick={handleToggleFocusScreen}
            aria-pressed={cameraPreset === 'crt' && activeDrawer === null}
            className={`inline-flex items-center gap-1 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:gap-1.5 sm:text-xs ${
              cameraPreset === 'crt' && activeDrawer === null ? navBtnActive : navBtnIdle
            }`}
          >
            <Monitor className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">对准屏幕</span>
            <span className="sm:hidden">屏幕</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFocusDiskBox}
            aria-pressed={cameraPreset === 'diskBox' && activeDrawer === null}
            className={`inline-flex items-center gap-1 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:gap-1.5 sm:text-xs ${
              cameraPreset === 'diskBox' && activeDrawer === null ? navBtnActive : navBtnIdle
            }`}
          >
            <HardDrive className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">对准磁盘箱</span>
            <span className="sm:hidden">磁盘箱</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveDrawer(null);
              setDockCollapsed((c) => !c);
            }}
            aria-expanded={!dockCollapsed}
            aria-pressed={!dockCollapsed}
            data-testid="toggle-3d-tools"
            className={`inline-flex items-center gap-1 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:gap-1.5 sm:text-xs ${
              !dockCollapsed ? navBtnActive : navBtnIdle
            }`}
          >
            <SlidersHorizontal className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">3D 视图工具</span>
            <span className="sm:hidden">3D 工具</span>
          </button>
        </nav>
      </header>

      {/* Responsive Editorial Hero Overlay (Split with Left 3D Workstation on Desktop, Bottom Sheet on Compact Screens) */}
      <PortfolioHeroOverlay
        visible={showHeroOverlay}
        isDark={isDark}
        layoutMode={layoutMode}
        isCompactHeight={isCompactHeight}
        activeOption={activeHeroOption}
        activeDiskIndex={activeDiskIndex}
        topOffsetPx={!dockCollapsed && layoutMode === 'split' ? toolsPanelHeight : 0}
        onFocusScreen={handleToggleFocusScreen}
        onFocusDiskBox={handleToggleFocusDiskBox}
        onSelectWorkDisk={(idx) => handleMountWorkDisk(idx, false)}
        onOpenContact={() => {
          setActiveDrawer(null);
          setDockCollapsed(true);
          if (cameraPreset === 'diskBox' || cameraPreset === 'crt') {
            handleSelectCamera('hero');
            setContactExpanded(true);
          } else {
            setContactExpanded((prev) => !prev);
          }
        }}
      />

      {/* Interactive Portfolio Archive / Curated Works / Contact Drawer */}
      <PortfolioDrawer
        activeTab={activeDrawer}
        onChangeTab={(tab) => setActiveDrawer(tab)}
        onClose={() => setActiveDrawer(null)}
        isDark={isDark}
        activeDiskIndex={activeDiskIndex}
        onMountWorkDisk={handleMountWorkDisk}
        onFocusScreen={handleFocusScreen}
      />

      {/* Non-Blocking Three-View Reference Comparison Drawer */}
      <BlueprintModal
        open={showBlueprint}
        onClose={() => setShowBlueprint(false)}
        onAlignCamera={(preset) => handleSelectCamera(preset)}
        isDark={isDark}
      />

      {/* Collapsible 3D Studio Control Dock (collapsed by default for clean portfolio landing) */}
      <ControlDock
        cameraPreset={cameraPreset}
        onSelectCamera={(preset) => {
          setActiveDrawer(null);
          handleSelectCamera(preset);
        }}
        shadingMode={shadingMode}
        onChangeShading={setShadingMode}
        lightingMode={lightingMode}
        onChangeLighting={setLightingMode}
        textureSource={textureSource}
        onChangeTextureSource={setTextureSource}
        patina={patina}
        onChangePatina={setPatina}
        explodeAmount={explodeAmount}
        onChangeExplode={setExplodeAmount}
        crtPower={crtPower}
        onToggleCrtPower={() => setCrtPower((p) => !p)}
        showBlueprint={showBlueprint}
        onToggleBlueprint={() => setShowBlueprint((s) => !s)}
        onCapturePng={() => viewportRef.current?.capturePng()}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onHeightChange={setToolsPanelHeight}
        layoutMode={layoutMode}
      />

      {/* Live Embedded Interactive HTML Portfolio Inside 3D CRT Monitor & Fullscreen Modal */}
      <ComputerScreenOverlay
        mode={screenMode}
        crtRect={crtProjection}
        preloadReady={viewportReady}
        isDark={isDark}
        layoutMode={layoutMode}
        activeDiskIndex={activeDiskIndex}
        targetPageNumber={htmlTargetPage}
        pageTrigger={htmlPageTrigger}
        onCurrentPageChange={handleHtmlPageChange}
        onRequestFullscreen={() => setLightboxOpen(true)}
        onCloseFullscreen={() => setLightboxOpen(false)}
      />
    </main>
  );
}
