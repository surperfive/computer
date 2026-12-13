import {
  Camera,
  Image as ImageIcon,
  Layers,
  Power,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  PatinaPreset,
  ShadingMode,
  StudioLightingMode,
  TextureSourceMode,
  ViewportLayoutMode,
} from '../model/dimensions';

export interface ControlDockProps {
  cameraPreset: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  shadingMode: ShadingMode;
  onChangeShading: (mode: ShadingMode) => void;
  lightingMode: StudioLightingMode;
  onChangeLighting: (mode: StudioLightingMode) => void;
  textureSource: TextureSourceMode;
  onChangeTextureSource: (source: TextureSourceMode) => void;
  patina: PatinaPreset;
  onChangePatina: (patina: PatinaPreset) => void;
  explodeAmount: number;
  onChangeExplode: (value: number) => void;
  crtPower: boolean;
  onToggleCrtPower: () => void;
  showBlueprint: boolean;
  onToggleBlueprint: () => void;
  onCapturePng: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onHeightChange?: (height: number) => void;
  layoutMode?: ViewportLayoutMode;
}

type DockTab = 'camera' | 'material' | 'assembly';

const CAMERA_ORDER: CameraPresetId[] = ['hero', 'front', 'side', 'back', 'rearIO', 'crt', 'diskBox'];

export function ControlDock({
  cameraPreset,
  onSelectCamera,
  shadingMode,
  onChangeShading,
  lightingMode,
  onChangeLighting,
  textureSource,
  onChangeTextureSource,
  patina,
  onChangePatina,
  explodeAmount,
  onChangeExplode,
  crtPower,
  onToggleCrtPower,
  showBlueprint,
  onToggleBlueprint,
  onCapturePng,
  collapsed,
  onHeightChange,
  layoutMode = 'split',
}: ControlDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('camera');
  const contentRef = useRef<HTMLDivElement | null>(null);
  const isDark = lightingMode !== 'blueprint';
  const isOpen = !collapsed;
  const isStacked = layoutMode === 'stacked';

  // Report live inner panel height so the hero title smoothly glides below instead of being covered
  useEffect(() => {
    if (!onHeightChange) return;
    if (!isOpen) {
      onHeightChange(0);
      return;
    }
    const el = contentRef.current;
    if (!el) return;

    const update = () => {
      onHeightChange(Math.ceil(el.getBoundingClientRect().height));
    };
    update();

    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpen, activeTab, onHeightChange]);

  // Frameless transparent editorial style matching the top-right header & hero hairlines
  const borderCls = isDark ? 'border-[#2C3340]' : 'border-[#C8CDD5]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const textPrimary = isDark ? 'text-[#E9ECF2]' : 'text-[#15181D]';
  const labelMuted = isDark ? 'text-[#848E9E]' : 'text-[#666E7C]';
  const itemIdle = isDark
    ? 'text-[#B5BDCB] hover:text-[#FBBF24]'
    : 'text-[#3C434F] hover:text-[#D97706]';
  const itemActive = isDark
    ? 'text-[#FBBF24] font-semibold'
    : 'text-[#D97706] font-semibold';

  return (
    <div
      role="region"
      aria-label="3D 视图工具面板"
      aria-hidden={!isOpen}
      data-testid="top-right-3d-tools"
      data-expanded={isOpen ? 'true' : 'false'}
      className={`fixed z-30 grid transition-[grid-template-rows,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isStacked
          ? 'top-11 inset-x-3.5 sm:top-12 sm:inset-x-5'
          : 'top-12 right-4 w-[min(490px,37vw)] lg:top-13 lg:right-8 xl:right-12 xl:w-[39vw] xl:max-w-[560px] 2xl:right-16 2xl:w-[40vw] 2xl:max-w-[600px]'
      } ${
        isOpen
          ? 'pointer-events-auto grid-rows-[1fr] opacity-100'
          : 'pointer-events-none grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="overflow-hidden">
        <div
          ref={contentRef}
          className={`border-t border-b py-2.5 transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${borderCls} ${textPrimary} ${
            isStacked
              ? isDark
                ? 'bg-[#111419]/96 px-3.5 backdrop-blur-md'
                : 'bg-[#EAECEF]/96 px-3.5 backdrop-blur-md'
              : ''
          } ${isOpen ? 'translate-y-0' : '-translate-y-2'}`}
        >
          {/* Top Row: Frameless Editorial Tabs + Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <div role="tablist" aria-label="3D 视图工具分类" className="flex items-center gap-3.5">
              {(
                [
                  { id: 'camera', label: '三视图视角', Icon: Camera },
                  { id: 'material', label: '材质与打光', Icon: Sparkles },
                  { id: 'assembly', label: '结构拆解', Icon: Layers },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    tabIndex={isOpen ? 0 : -1}
                    aria-selected={active}
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex items-center gap-1.5 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                      active ? itemActive : itemIdle
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Actions in matching frameless style */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onToggleBlueprint}
                aria-pressed={showBlueprint}
                className={`inline-flex items-center gap-1 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  showBlueprint ? itemActive : itemIdle
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>三视图对照</span>
              </button>

              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onToggleCrtPower}
                aria-pressed={crtPower}
                aria-label={crtPower ? '关闭 CRT 屏幕显示' : '开启 CRT 屏幕显示'}
                className={`inline-flex items-center gap-1 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                  crtPower ? itemActive : itemIdle
                }`}
              >
                <Power className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{crtPower ? 'CRT 开' : 'CRT 关'}</span>
              </button>

              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={onCapturePng}
                aria-label="保存当前渲染视图截图"
                className={`inline-flex items-center gap-1 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${itemIdle}`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>保存渲染图</span>
              </button>
            </div>
          </div>

          <div className={`my-2.5 h-px w-full ${hairline}`} />

          {/* Tab 1: Camera Presets */}
          {activeTab === 'camera' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {CAMERA_ORDER.map((id) => {
                  const preset = CAMERA_PRESETS[id];
                  const active = cameraPreset === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => onSelectCamera(id)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 py-0.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                        active ? itemActive : itemIdle
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-colors ${
                          active
                            ? 'bg-[#F59E0B]'
                            : isDark
                              ? 'bg-[#4B5565]'
                              : 'bg-[#AEB6C2]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{preset.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
              <p className={`font-mono text-[10.5px] tracking-[0.03em] ${labelMuted}`}>
                左键旋转 · 中键/右键拖动画面 · 滚轮缩放 · 点击按键互动
              </p>
            </div>
          )}

          {/* Tab 2: Materials & Lighting */}
          {activeTab === 'material' && (
            <div className="space-y-2 text-xs">
              {/* Texture Source */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                <span className={`w-14 shrink-0 font-mono text-[10.5px] uppercase ${labelMuted}`}>
                  贴图源
                </span>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                  {(
                    [
                      ['atlas', '实拍图集融合'],
                      ['procedural', '纯程序化 PBR'],
                    ] as [TextureSourceMode, string][]
                  ).map(([source, label]) => {
                    const active = textureSource === source;
                    return (
                      <button
                        key={source}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onChangeTextureSource(source)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          active ? itemActive : itemIdle
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shading Mode */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                <span className={`w-14 shrink-0 font-mono text-[10.5px] uppercase ${labelMuted}`}>
                  着色
                </span>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                  {(
                    [
                      ['pbr', '写实 PBR'],
                      ['clay', '素模 Clay'],
                      ['wireframe', '拓扑线框'],
                    ] as [ShadingMode, string][]
                  ).map(([mode, label]) => {
                    const active = shadingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onChangeShading(mode)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          active ? itemActive : itemIdle
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ABS Aging Patina */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                <span className={`w-14 shrink-0 font-mono text-[10.5px] uppercase ${labelMuted}`}>
                  外壳做旧
                </span>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                  {(
                    [
                      ['mint1985', '出厂新机'],
                      ['aged1985', '1985 泛黄'],
                      ['heavyWear', '重度包浆'],
                    ] as [PatinaPreset, string][]
                  ).map(([preset, label]) => {
                    const active = patina === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onChangePatina(preset)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          active ? itemActive : itemIdle
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Lighting Rig */}
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                <span className={`w-14 shrink-0 font-mono text-[10.5px] uppercase ${labelMuted}`}>
                  棚拍环境
                </span>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-0.5">
                  {(
                    [
                      ['blueprint', '蓝图白棚'],
                      ['studioDark', '暗室展厅'],
                      ['warmDesk', '暖光桌面'],
                    ] as [StudioLightingMode, string][]
                  ).map(([mode, label]) => {
                    const active = lightingMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => onChangeLighting(mode)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                          active ? itemActive : itemIdle
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Assembly / Exploded View */}
          {activeTab === 'assembly' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-1 items-center gap-3 min-w-[240px]">
                <label
                  htmlFor="explode-slider"
                  className={`font-mono text-[11px] whitespace-nowrap ${labelMuted}`}
                >
                  硬表面爆炸视图
                </label>
                <input
                  id="explode-slider"
                  type="range"
                  tabIndex={isOpen ? 0 : -1}
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(explodeAmount * 100)}
                  onChange={(e) => onChangeExplode(Number(e.target.value) / 100)}
                  className={`studio-slider flex-1 ${isDark ? 'dark-slider' : ''}`}
                />
                <span className="w-9 text-right font-mono text-xs font-semibold tabular-nums">
                  {Math.round(explodeAmount * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-3.5 text-xs">
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => onChangeExplode(0)}
                  className={`py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                    explodeAmount === 0 ? itemActive : itemIdle
                  }`}
                >
                  复位组装
                </button>
                <button
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  onClick={() => onChangeExplode(0.85)}
                  className={`py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                    explodeAmount >= 0.8 ? itemActive : itemIdle
                  }`}
                >
                  展开检视
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
