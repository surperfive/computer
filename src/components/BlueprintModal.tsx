import { X } from 'lucide-react';
import { CameraPresetId } from '../model/dimensions';

interface BlueprintModalProps {
  open: boolean;
  onClose: () => void;
  onAlignCamera: (preset: CameraPresetId) => void;
  isDark: boolean;
}

export function BlueprintModal({
  open,
  onClose,
  onAlignCamera,
  isDark,
}: BlueprintModalProps) {
  if (!open) return null;

  const surfaceCls = isDark
    ? 'border-[#2C3340] bg-[#111419]/96 text-[#F3F5F8]'
    : 'border-[#C8CDD5] bg-[#EAECEF]/96 text-[#111317]';
  const mutedCls = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const secondaryCls = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const hairlineCls = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const borderCls = isDark ? 'border-[#2C3340]' : 'border-[#C8CDD5]';

  return (
    <div
      role="dialog"
      aria-label="复古电脑三视图设计蓝图对照"
      className={`fixed top-16 right-5 z-30 w-[min(460px,90vw)] border p-5 backdrop-blur-md lg:right-8 ${surfaceCls}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`font-mono text-[10.5px] tracking-[0.09em] uppercase ${mutedCls}`}>
            BLUEPRINT // THREE-VIEW ORTHOGRAPHIC
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight">三视图原稿对照</h2>
          <p className={`mt-0.5 font-mono text-[11px] tracking-[0.04em] ${secondaryCls}`}>
            [ ALIGN ORTHOGRAPHIC VIEW · 点击对齐正交视角 ]
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭三视图对照"
          className={`p-1 transition-colors ${secondaryCls} ${
            isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className={`my-3.5 h-px w-full ${hairlineCls}`} />

      <div
        className={`overflow-hidden border ${borderCls} ${
          isDark ? 'bg-[#0E1116]' : 'bg-[#E2E5E9]'
        }`}
      >
        <img
          src="/assets/aistudio/image_b5c7f182.png"
          alt="复古电脑前视图、右侧视图与后视图三视图参考原稿"
          referrerPolicy="no-referrer"
          className="block h-auto w-full object-contain"
        />
      </div>

      <div className={`mt-3.5 grid grid-cols-3 gap-2 border-t pt-3 ${borderCls}`}>
        {(
          [
            ['01', 'front', '对齐前视图'],
            ['02', 'side', '对齐右侧视图'],
            ['03', 'back', '对齐后视图'],
          ] as [string, CameraPresetId, string][]
        ).map(([code, preset, label]) => (
          <button
            key={preset}
            type="button"
            onClick={() => onAlignCamera(preset)}
            className={`group flex items-center justify-center gap-1.5 border py-2 px-2 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap ${borderCls} ${
              isDark
                ? 'hover:border-[#FBBF24] hover:text-[#FBBF24]'
                : 'hover:border-[#D97706] hover:text-[#D97706]'
            }`}
          >
            <span className={`font-mono text-[10.5px] opacity-65`}>{code} /</span>
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
