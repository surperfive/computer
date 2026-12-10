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
  onExportGlb: () => Promise<void>;
}

export function BlenderPipelineModal({
  open,
  onClose,
  patina,
  lightingMode,
  crtPower,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="blender-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4"
    >
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#D4D9DF] bg-white text-[#17191C] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#E5E8EC] px-6 py-4">
          <div>
            <h2 id="blender-modal-title" className="text-lg font-semibold tracking-tight text-[#111317]">
              Blender 4.x 硬表面建模与 Cycles PBR 渲染工作流
            </h2>
            <p className="mt-0.5 text-xs text-[#5E6673]">
              可一键导出实时 3D 网格 (.glb) 导入 Blender，或直接运行下方 bpy 脚本生成完整修改器与 Cycles 节点材质。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭 Blender 导出面板"
            className="rounded-lg p-2 text-[#5E6673] transition-colors hover:bg-[#EEF0F3] hover:text-[#111317]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-Toolbar: Tabs + Cycles Config */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E8EC] bg-[#F8F9FA] px-6 py-3">
          <div className="inline-flex items-center gap-1 rounded-xl bg-[#EAECEF] p-1">
            <button
              type="button"
              onClick={() => setTab('specs')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'specs'
                  ? 'bg-white text-[#111317] shadow-xs'
                  : 'text-[#555D6A] hover:text-[#111317]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cycles 材质与硬表面规范</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('script')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'script'
                  ? 'bg-white text-[#111317] shadow-xs'
                  : 'text-[#555D6A] hover:text-[#111317]'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Blender Python (bpy) 脚本</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#4A525E]">
            <label className="inline-flex items-center gap-2">
              <span>倒角段数 (Bevel)</span>
              <select
                value={bevelSegments}
                onChange={(e) => setBevelSegments(Number(e.target.value))}
                className="rounded-md border border-[#CFD5DC] bg-white px-2 py-1 font-mono text-xs text-[#17191C]"
              >
                <option value={2}>2 Segments</option>
                <option value={3}>3 Segments</option>
                <option value={4}>4 Segments</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-2">
              <span>Cycles 采样</span>
              <select
                value={cyclesSamples}
                onChange={(e) => setCyclesSamples(Number(e.target.value))}
                className="rounded-md border border-[#CFD5DC] bg-white px-2 py-1 font-mono text-xs text-[#17191C]"
              >
                <option value={64}>64 Samples</option>
                <option value={128}>128 Samples</option>
                <option value={256}>256 Samples</option>
              </select>
            </label>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'specs' ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {specs.map((section) => (
                <section
                  key={section.id}
                  className="rounded-xl border border-[#E2E6EB] bg-[#FAFBFD] p-4"
                >
                  <h3 className="text-sm font-semibold text-[#14171C]">{section.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#555E6B]">{section.summary}</p>
                  <dl className="mt-3.5 space-y-2 border-t border-[#E6E9EE] pt-3">
                    {section.parameters.map((p) => (
                      <div key={p.label} className="flex items-baseline justify-between gap-3 text-xs">
                        <dt className="text-[#626B78]">{p.label}</dt>
                        <dd className="font-mono font-medium text-[#1A1E24] tabular-nums text-right">
                          {p.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#2C313A] bg-[#14171C]">
              <div className="flex items-center justify-between border-b border-[#252A33] px-4 py-2 text-xs text-[#9BA3B0]">
                <span className="font-mono">aigc_workstation_1985_blender.py</span>
                <span>Blender 4.0+ · Cycles AgX</span>
              </div>
              <pre className="max-h-[46vh] overflow-auto p-4 font-mono text-xs leading-relaxed text-[#DDE3EC]">
                <code>{script}</code>
              </pre>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E8EC] bg-[#F8F9FA] px-6 py-4">
          <p className="text-xs text-[#5E6673]">
            在 Blender 中选择 <span className="font-mono font-medium text-[#17191C]">File → Import → glTF 2.0 (.glb)</span> 或在 Scripting 工作区运行脚本。
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1F26] transition-colors hover:bg-[#F0F2F5] whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#CFD5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#1B1F26] transition-colors hover:bg-[#F0F2F5] whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>下载 .py 脚本</span>
            </button>
            <button
              type="button"
              onClick={handleGlbClick}
              disabled={exportingGlb}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#181B20] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2C313A] disabled:opacity-60 whitespace-nowrap"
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
