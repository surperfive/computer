import { Check, Code2, Copy, Download, FileBox, Layers, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  generateBlenderPythonScript,
  getBlenderMaterialSpecs,
} from '../blender/generateBlenderScript';
import { PatinaPreset, StudioLightingMode } from '../model/dimensions';

interface BlenderPipelineModalProps {
  open: boolean;
  onClose: () => void;
  patina: PatinaPreset;
  lightingMode: StudioLightingMode;
  crtPower: boolean;
  isDark?: boolean;
  onExportGlb: () => Promise<void>;
}

export function BlenderPipelineModal({
  open,
  onClose,
  patina,
  lightingMode,
  crtPower,
  isDark = false,
  onExportGlb,
}: BlenderPipelineModalProps) {
  const [tab, setTab] = useState<'specs' | 'script'>('specs');
  const [bevelSegments, setBevelSegments] = useState(3);
  const [cyclesSamples, setCyclesSamples] = useState(128);
  const [copied, setCopied] = useState(false);
  const [exportingGlb, setExportingGlb] = useState(false);

  const specs = useMemo(() => getBlenderMaterialSpecs(patina), [patina]);
  const script = useMemo(
    () =>
      generateBlenderPythonScript({
        patina,
        lighting: lightingMode,
        crtGlowStrength: crtPower ? 1.65 : 0.05,
        bevelSegments,
        cyclesSamples,
      }),
    [patina, lightingMode, crtPower, bevelSegments, cyclesSamples],
  );

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback textarea copy
      const ta = document.createElement('textarea');
      ta.value = script;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDownloadPy = () => {
    const blob = new Blob([script], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aigc_workstation_1985_blender.py';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGlbClick = async () => {
    setExportingGlb(true);
    try {
      await onExportGlb();
    } finally {
      setExportingGlb(false);
    }
  };

  const surfaceCls = isDark
    ? 'border-[#2C3340] bg-[#111419] text-[#F3F5F8]'
    : 'border-[#C8CDD5] bg-[#EAECEF] text-[#111317]';
  const blockCls = isDark
    ? 'border-[#2C3340] bg-[#161A21]'
    : 'border-[#C8CDD5] bg-[#F4F5F7]';
  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const inkSecondary = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const borderCls = isDark ? 'border-[#2C3340]' : 'border-[#C8CDD5]';
  const accentInk = isDark ? 'text-[#FBBF24]' : 'text-[#D97706]';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="blender-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <div className={`flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden border ${surfaceCls}`}>
        {/* Header */}
        <div className={`flex items-start justify-between gap-4 border-b px-6 py-5 ${borderCls}`}>
          <div>
            <p className={`font-mono text-[11px] tracking-[0.09em] uppercase ${inkMuted}`}>
              BLENDER 4.X // CYCLES PBR HARD-SURFACE PIPELINE
            </p>
            <h2
              id="blender-modal-title"
              className={`mt-1 text-xl font-bold tracking-tight ${inkPrimary}`}
            >
              Blender 4.x 硬表面建模与 Cycles PBR 渲染工作流
            </h2>
            <p className={`mt-1 font-mono text-[11px] tracking-[0.04em] ${inkSecondary}`}>
              [ EXPORT REAL-TIME .GLB MESH OR EXECUTE BPY PROCEDURAL SCRIPT ]
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 Blender 导出面板"
            className={`p-1.5 transition-colors ${inkSecondary} ${
              isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
            }`}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-Toolbar: Frameless Editorial Tabs + Cycles Config */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-3 ${borderCls}`}>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setTab('specs')}
              className={`inline-flex items-center gap-2 border-b-2 py-1 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap ${
                tab === 'specs'
                  ? `${accentInk} ${isDark ? 'border-[#FBBF24]' : 'border-[#D97706]'}`
                  : `border-transparent ${inkSecondary} ${isDark ? 'hover:text-[#F3F5F8]' : 'hover:text-[#111317]'}`
              }`}
            >
              <span className="font-mono text-[11px]">01 /</span>
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cycles 材质与硬表面规范</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('script')}
              className={`inline-flex items-center gap-2 border-b-2 py-1 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap ${
                tab === 'script'
                  ? `${accentInk} ${isDark ? 'border-[#FBBF24]' : 'border-[#D97706]'}`
                  : `border-transparent ${inkSecondary} ${isDark ? 'hover:text-[#F3F5F8]' : 'hover:text-[#111317]'}`
              }`}
            >
              <span className="font-mono text-[11px]">02 /</span>
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Blender Python (bpy) 脚本</span>
            </button>
          </div>

          <div className={`flex flex-wrap items-center gap-4 text-xs ${inkSecondary}`}>
            <label className="inline-flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase">BEVEL</span>
              <select
                value={bevelSegments}
                onChange={(e) => setBevelSegments(Number(e.target.value))}
                className={`border bg-transparent px-2 py-1 font-mono text-xs outline-none ${borderCls} ${inkPrimary}`}
              >
                <option value={2} className="text-black">2 Segments</option>
                <option value={3} className="text-black">3 Segments</option>
                <option value={4} className="text-black">4 Segments</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-2">
              <span className="font-mono text-[11px] uppercase">SAMPLES</span>
              <select
                value={cyclesSamples}
                onChange={(e) => setCyclesSamples(Number(e.target.value))}
                className={`border bg-transparent px-2 py-1 font-mono text-xs outline-none ${borderCls} ${inkPrimary}`}
              >
                <option value={64} className="text-black">64 Samples</option>
                <option value={128} className="text-black">128 Samples</option>
                <option value={256} className="text-black">256 Samples</option>
              </select>
            </label>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'specs' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {specs.map((section, idx) => (
                <section key={section.id} className={`border p-4 ${blockCls}`}>
                  <div className="flex items-baseline gap-2">
                    <span className={`font-mono text-[11px] font-semibold ${accentInk}`}>
                      0{idx + 1} /
                    </span>
                    <h3 className={`text-sm font-bold tracking-tight ${inkPrimary}`}>
                      {section.title}
                    </h3>
                  </div>
                  <p className={`mt-1.5 text-xs leading-relaxed ${inkSecondary}`}>{section.summary}</p>
                  <dl className={`mt-3.5 space-y-2 border-t pt-3 ${borderCls}`}>
                    {section.parameters.map((p) => (
                      <div key={p.label} className="flex items-baseline justify-between gap-3 text-xs">
                        <dt className={inkMuted}>{p.label}</dt>
                        <dd className={`font-mono font-medium tabular-nums text-right ${inkPrimary}`}>
                          {p.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden border border-[#2C3340] bg-[#111419]">
              <div className="flex items-center justify-between border-b border-[#252A33] px-4 py-2 text-xs text-[#9BA3B0]">
                <span className="font-mono">aigc_workstation_1985_blender.py</span>
                <span className="font-mono text-[11px] uppercase">Blender 4.0+ · Cycles AgX</span>
              </div>
              <pre className="max-h-[46vh] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#DDE3EC]">
                <code>{script}</code>
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className={`flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4 ${borderCls}`}>
          <p className={`font-mono text-[11px] ${inkSecondary}`}>
            BLENDER // <span className={inkPrimary}>File → Import → glTF 2.0 (.glb)</span>
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${borderCls} ${inkPrimary} ${
                isDark ? 'hover:border-[#FBBF24] hover:text-[#FBBF24]' : 'hover:border-[#D97706] hover:text-[#D97706]'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>已复制脚本</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>复制 bpy 脚本</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadPy}
              className={`inline-flex items-center gap-1.5 border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${borderCls} ${inkPrimary} ${
                isDark ? 'hover:border-[#FBBF24] hover:text-[#FBBF24]' : 'hover:border-[#D97706] hover:text-[#D97706]'
              }`}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>下载 .py 脚本</span>
            </button>
            <button
              type="button"
              onClick={handleGlbClick}
              disabled={exportingGlb}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap ${
                isDark
                  ? 'bg-[#F3F5F8] text-[#111317] hover:bg-[#FBBF24]'
                  : 'bg-[#111317] text-white hover:bg-[#D97706]'
              }`}
            >
              <FileBox className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{exportingGlb ? '正在打包 GLB...' : '导出 3D 模型 (.glb)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
