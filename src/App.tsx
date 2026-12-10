import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  HardDrive,
  Maximize2,
  Monitor,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BlenderPipelineModal } from './components/BlenderPipelineModal';
import { BlueprintModal } from './components/BlueprintModal';
import { ControlDock } from './components/ControlDock';
import { CrtWorkSelectorOverlay } from './components/CrtWorkSelectorOverlay';
import { PortfolioDrawer } from './components/PortfolioDrawer';
import {
  HeroMenuOptionId,
  PortfolioDrawerTab,
  PortfolioHeroOverlay,
} from './components/PortfolioHeroOverlay';
import { WorkLightboxModal } from './components/WorkLightboxModal';
import { ViewportHandle, WorkstationViewport } from './components/WorkstationViewport';
import {
  CameraPresetId,
  DISK_CARTRIDGES,
  PatinaPreset,
  ShadingMode,
  StudioLightingMode,
  TextureSourceMode,
} from './model/dimensions';

export default function App() {
  const viewportRef = useRef<ViewportHandle | null>(null);
  const mountCameraTimerRef = useRef<number | null>(null);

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
  const [showBlenderModal, setShowBlenderModal] = useState(false);
  const [activeDiskIndex, setActiveDiskIndex] = useState<number | null>(null);
  const [activeDiskPageIndex, setActiveDiskPageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeDrawer, setActiveDrawer] = useState<PortfolioDrawerTab | null>(null);

  const isDark = lightingMode !== 'blueprint';
  const showHeroOverlay =
    activeDrawer === null && (cameraPreset === 'hero' || cameraPreset === 'diskBox');
  const activeHeroOption: HeroMenuOptionId | null =
    activeDrawer === 'contact'
      ? 'contact'
      : cameraPreset === 'crt'
        ? 'works'
        : cameraPreset === 'diskBox'
          ? 'select'
          : null;
  const activeCartridge =
    activeDiskIndex !== null ? DISK_CARTRIDGES[activeDiskIndex] ?? null : null;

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
    handleSelectCamera('hero');
  }, [handleSelectCamera]);

  const handleFocusScreen = useCallback(() => {
    setActiveDrawer(null);
    handleSelectCamera('crt');
  }, [handleSelectCamera]);

  const handleFocusDiskBox = useCallback(() => {
    setActiveDrawer(null);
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

  const handleActiveDiskChange = useCallback(
    (nextDiskIndex: number | null) => {
      setActiveDiskIndex(nextDiskIndex);
      if (nextDiskIndex !== null) {
        const spec = DISK_CARTRIDGES[nextDiskIndex];
        const defaultIdx = spec ? Math.max(0, spec.previewPages.indexOf(spec.previewImage)) : 0;
        setActiveDiskPageIndex(defaultIdx);
      } else {
        setActiveDiskPageIndex(0);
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

  const handleChangeDiskPage = useCallback((nextPageIdx: number) => {
    setActiveDiskPageIndex(nextPageIdx);
    viewportRef.current?.setDiskPageIndex(nextPageIdx);
  }, []);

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
    if (cameraPreset === 'crt' || activeDiskIndex !== null) {
      setLightboxOpen(true);
    } else {
      handleFocusScreen();
    }
  }, [cameraPreset, activeDiskIndex, handleFocusScreen]);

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
        setDockCollapsed(true);
        setShowBlenderModal(false);
        setShowBlueprint(false);
        viewportRef.current?.triggerPhysicalKey('Escape');
      } else if (
        !lightboxOpen &&
        !activeDrawer &&
        !showBlueprint &&
        !showBlenderModal &&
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
  }, [handleSelectCamera, lightboxOpen, activeDrawer, showBlueprint, showBlenderModal]);

  const topBarInk = isDark ? 'text-[#E9ECF2]' : 'text-[#15181D]';
  const navBtnIdle = isDark
    ? 'text-[#B5BDCB] hover:text-[#FBBF24]'
    : 'text-[#3C434F] hover:text-[#D97706]';
  const navBtnActive = isDark
    ? 'text-[#FBBF24] font-semibold'
    : 'text-[#D97706] font-semibold';
  const floatingBtnCls = isDark
    ? 'border-[#333B4A] bg-[#181B20] text-[#E5E7EB] hover:bg-[#242932]'
    : 'border-[#CFD5DD] bg-white text-[#181B20] hover:bg-[#F3F5F7]';

  return (
    <main
      data-camera={cameraPreset}
      data-shading={shadingMode}
      data-lighting={lightingMode}
      data-texture-source={textureSource}
      data-explode={Math.round(explodeAmount * 100)}
      data-active-disk={activeDiskIndex === null ? 'none' : String(activeDiskIndex)}
      data-drawer={activeDrawer ?? 'none'}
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
      />

      {/* Frameless Minimalist Architectural Top Bar */}
      <header
        className={`pointer-events-none fixed top-0 right-0 left-0 z-30 flex h-13 items-center justify-between gap-4 px-5 lg:px-8 ${topBarInk}`}
      >
        <button
          type="button"
          onClick={handleReturnHome}
          className="pointer-events-auto font-mono text-[11px] font-medium tracking-[0.09em] uppercase transition-opacity hover:opacity-75 whitespace-nowrap shrink-0 sm:text-xs"
        >
          ZRH // VISUAL DESIGN PORTFOLIO 2026 · 作品集
        </button>

        <nav
          aria-label="顶部快捷导航"
          className="pointer-events-auto flex items-center gap-3 overflow-x-auto sm:gap-4"
        >
          <button
            type="button"
            onClick={handleToggleFocusScreen}
            aria-pressed={cameraPreset === 'crt' && activeDrawer === null}
            className={`inline-flex items-center gap-1.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              cameraPreset === 'crt' && activeDrawer === null ? navBtnActive : navBtnIdle
            }`}
          >
            <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
            <span>对准屏幕</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFocusDiskBox}
            aria-pressed={cameraPreset === 'diskBox' && activeDrawer === null}
            className={`inline-flex items-center gap-1.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              cameraPreset === 'diskBox' && activeDrawer === null ? navBtnActive : navBtnIdle
            }`}
          >
            <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
            <span>对准磁盘箱</span>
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
            className={`inline-flex items-center gap-1.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              !dockCollapsed ? navBtnActive : navBtnIdle
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3D 视图工具</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBlenderModal(true)}
            className={`hidden items-center gap-1.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 md:inline-flex ${navBtnIdle}`}
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Blender 导出</span>
          </button>
        </nav>
      </header>

      {/* Discreet Navigation Strip when focused on CRT Screen / Disk Box / 3-Views */}
      {cameraPreset !== 'hero' && activeDrawer === null && (
        <div
          className={`fixed z-20 flex flex-wrap items-center gap-2 ${
            cameraPreset === 'crt'
              ? 'top-13 left-5 max-w-[68vw] lg:left-8'
              : 'top-17 left-5 lg:left-8'
          }`}
        >
          <button
            type="button"
            onClick={handleReturnHome}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors whitespace-nowrap shrink-0 ${floatingBtnCls}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>返回作品集首页</span>
          </button>

          {cameraPreset === 'crt' && (
            <>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                data-testid="open-hd-lightbox"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D97706] bg-[#D97706] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#B45309] whitespace-nowrap shrink-0"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>高清放大查看</span>
              </button>

              {activeCartridge && activeCartridge.previewPages.length > 1 && (
                <div
                  className={`inline-flex items-center rounded-lg border shadow-sm ${floatingBtnCls}`}
                >
                  <button
                    type="button"
                    disabled={activeDiskPageIndex <= 0}
                    onClick={() => handleChangeDiskPage(activeDiskPageIndex - 1)}
                    aria-label="屏幕上一页"
                    className="px-2 py-1.5 transition-opacity hover:opacity-75 disabled:opacity-30"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-1 font-mono text-[11px] tabular-nums">
                    {activeDiskPageIndex + 1}/{activeCartridge.previewPages.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeDiskPageIndex >= activeCartridge.previewPages.length - 1}
                    onClick={() => handleChangeDiskPage(activeDiskPageIndex + 1)}
                    aria-label="屏幕下一页"
                    className="px-2 py-1.5 transition-opacity hover:opacity-75 disabled:opacity-30"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleFocusDiskBox}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors whitespace-nowrap shrink-0 ${floatingBtnCls}`}
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>前往磁盘箱选择作品</span>
              </button>
            </>
          )}

          {cameraPreset === 'diskBox' && (
            <button
              type="button"
              onClick={handleFocusScreen}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors whitespace-nowrap shrink-0 ${floatingBtnCls}`}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              <span>返回电脑屏幕查看</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveDrawer('works')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors whitespace-nowrap shrink-0 ${floatingBtnCls}`}
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>作品文字档案</span>
          </button>

          {activeCartridge && (
            <span
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs shadow-sm ${
                isDark
                  ? 'border-[#333B4A] bg-[#181B20]/92 text-[#FBBF24]'
                  : 'border-[#CFD5DD] bg-white/92 text-[#B45309]'
              }`}
            >
              已装载 {activeCartridge.slotCode} · {activeCartridge.title}
            </span>
          )}
        </div>
      )}

      {/* Right-Side Editorial Hero Overlay (Split with Left 3D Workstation) */}
      <PortfolioHeroOverlay
        visible={showHeroOverlay}
        isDark={isDark}
        activeOption={activeHeroOption}
        activeDiskIndex={activeDiskIndex}
        topOffsetPx={!dockCollapsed ? toolsPanelHeight : 0}
        onFocusScreen={handleToggleFocusScreen}
        onFocusDiskBox={handleToggleFocusDiskBox}
        onSelectWorkDisk={(idx) => handleMountWorkDisk(idx, false)}
        onOpenContact={() => {
          setDockCollapsed(true);
          setActiveDrawer((prev) => (prev === 'contact' ? null : 'contact'));
        }}
      />

      {/* Upper-Right Quick Work Selector in CRT Close-Up Mode (fills blank space above disk box) */}
      <CrtWorkSelectorOverlay
        visible={cameraPreset === 'crt' && activeDrawer === null}
        isDark={isDark}
        activeDiskIndex={activeDiskIndex}
        topOffsetPx={!dockCollapsed ? toolsPanelHeight : 0}
        onSelectWorkDisk={(idx) => handleMountWorkDisk(idx, false)}
        onReturnHome={handleReturnHome}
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
      />

      {/* Full-Screen 240 DPI High-Res Portfolio Lightbox Viewer */}
      <WorkLightboxModal
        open={lightboxOpen}
        activeDiskIndex={activeDiskIndex}
        activePageIndex={activeDiskPageIndex}
        onChangePageIndex={handleChangeDiskPage}
        onSelectDisk={(diskIdx) => {
          if (diskIdx !== activeDiskIndex) {
            viewportRef.current?.selectDisk(diskIdx);
          }
        }}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Blender 4.x Cycles PBR & Hard-Surface Pipeline Modal */}
      <BlenderPipelineModal
        open={showBlenderModal}
        onClose={() => setShowBlenderModal(false)}
        patina={patina}
        lightingMode={lightingMode}
        crtPower={crtPower}
        onExportGlb={async () => {
          await viewportRef.current?.exportGlb();
        }}
      />
    </main>
  );
}
