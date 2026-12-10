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

  return (
    <div
      role="dialog"
      aria-label="复古电脑三视图设计蓝图对照"
      className={`fixed top-20 right-5 z-30 w-[min(460px,90vw)] rounded-2xl border p-4 shadow-xl ${
        isDark
          ? 'border-[#303640] bg-[#181B20] text-[#F1F3F5]'
          : 'border-[#D4D9DF] bg-white text-[#17191C]'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">三视图原稿对照</h2>
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#9AA2AF]' : 'text-[#626A76]'}`}>
            点击下方视角按钮可立即将 3D 模型对齐至对应正交面
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭三视图对照"
          className={`rounded-lg p-1.5 transition-colors ${
            isDark ? 'hover:bg-[#2A2F38]' : 'hover:bg-[#EEF0F3]'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`mt-3 overflow-hidden rounded-xl border ${
          isDark ? 'border-[#2E343D] bg-[#101216]' : 'border-[#E2E6EB] bg-[#F5F6F8]'
        }`}
      >
        <img
          src="/assets/aistudio/image_b5c7f182.png"
          alt="复古电脑前视图、右侧视图与后视图三视图参考原稿"
          referrerPolicy="no-referrer"
          className="block h-auto w-full object-contain"
        />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {(
          [
            ['front', '对齐前视图'],
            ['side', '对齐右侧视图'],
            ['back', '对齐后视图'],
          ] as [CameraPresetId, string][]
        ).map(([preset, label]) => (
          <button
            key={preset}
            type="button"
            onClick={() => onAlignCamera(preset)}
            className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              isDark
                ? 'border-[#333A45] bg-[#22262E] text-[#E6EAF0] hover:bg-[#2D333E]'
                : 'border-[#D8DDE3] bg-[#F7F8FA] text-[#1D2127] hover:bg-[#EAECEF]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
