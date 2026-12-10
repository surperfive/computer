import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DISK_CARTRIDGES } from '../model/dimensions';
import { PORTFOLIO_WORKS } from '../model/portfolioWorks';

export interface WorkLightboxModalProps {
  open: boolean;
  activeDiskIndex: number | null;
  activePageIndex: number;
  onChangePageIndex: (pageIndex: number) => void;
  onSelectDisk: (diskIndex: number) => void;
  onClose: () => void;
}

const OVERVIEW_PAGES = [
  '/assets/portfolio/page-01.jpg',
  '/assets/portfolio/page-02.jpg',
] as const;

export function WorkLightboxModal({
  open,
  activeDiskIndex,
  activePageIndex,
  onChangePageIndex,
  onSelectDisk,
  onClose,
}: WorkLightboxModalProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [overviewPageIdx, setOverviewPageIdx] = useState(0);
  const dragOriginRef = useRef({ startX: 0, startY: 0, origX: 0, origY: 0 });

  const activeWork = activeDiskIndex !== null ? PORTFOLIO_WORKS[activeDiskIndex] ?? null : null;
  const activeCartridge = activeDiskIndex !== null ? DISK_CARTRIDGES[activeDiskIndex] ?? null : null;

  const pages = useMemo(() => {
    if (activeCartridge) {
      return activeCartridge.previewPages.length > 0
        ? activeCartridge.previewPages
        : [activeCartridge.previewImage];
    }
    return OVERVIEW_PAGES;
  }, [activeCartridge]);

  const currentPageIdx = activeCartridge
    ? Math.max(0, Math.min(pages.length - 1, activePageIndex))
    : Math.max(0, Math.min(pages.length - 1, overviewPageIdx));

  const currentImageUrl = pages[currentPageIdx] ?? pages[0];

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Reset zoom/pan whenever switching work or page or opening
  useEffect(() => {
    resetView();
  }, [activeDiskIndex, currentPageIdx, open, resetView]);

  const handleSetZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, Math.round(nextZoom * 100) / 100));
    setZoom(clamped);
    if (clamped <= 1) {
      setPan({ x: 0, y: 0 });
    }
  }, []);

  const handlePrevPage = useCallback(() => {
    if (!activeCartridge) {
      if (overviewPageIdx > 0) {
        setOverviewPageIdx(overviewPageIdx - 1);
      }
      return;
    }
    if (currentPageIdx > 0) {
      onChangePageIndex(currentPageIdx - 1);
    } else if (activeDiskIndex !== null && activeDiskIndex > 0) {
      onSelectDisk(activeDiskIndex - 1);
    }
  }, [activeCartridge, activeDiskIndex, currentPageIdx, onChangePageIndex, onSelectDisk, overviewPageIdx]);

  const handleNextPage = useCallback(() => {
    if (!activeCartridge) {
      if (overviewPageIdx < OVERVIEW_PAGES.length - 1) {
        setOverviewPageIdx(overviewPageIdx + 1);
      } else {
        onSelectDisk(0);
      }
      return;
    }
    if (currentPageIdx < pages.length - 1) {
      onChangePageIndex(currentPageIdx + 1);
    } else if (activeDiskIndex !== null && activeDiskIndex < DISK_CARTRIDGES.length - 1) {
      onSelectDisk(activeDiskIndex + 1);
    }
  }, [
    activeCartridge,
    activeDiskIndex,
    currentPageIdx,
    onChangePageIndex,
    onSelectDisk,
    overviewPageIdx,
    pages.length,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        handlePrevPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        handleNextPage();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleSetZoom(zoom + 0.35);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        handleSetZoom(zoom - 0.35);
      } else if (e.key === '0') {
        e.preventDefault();
        resetView();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose, handlePrevPage, handleNextPage, handleSetZoom, zoom, resetView]);

  if (!open) return null;

  const pdfPageNumMatch = currentImageUrl.match(/page-(\d+)\.jpg$/);
  const rawPdfNum = pdfPageNumMatch ? Number(pdfPageNumMatch[1]) : 1;
  const workPageLabel =
    rawPdfNum <= 2 ? (rawPdfNum === 1 ? 'COVER' : 'CONTENTS') : `/${String(rawPdfNum - 2).padStart(2, '0')}`;

  const canGoPrev = activeCartridge
    ? currentPageIdx > 0 || (activeDiskIndex !== null && activeDiskIndex > 0)
    : overviewPageIdx > 0;
  const canGoNext = activeCartridge
    ? currentPageIdx < pages.length - 1 ||
      (activeDiskIndex !== null && activeDiskIndex < DISK_CARTRIDGES.length - 1)
    : true;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="作品高清大图查看器"
      data-testid="work-lightbox"
      className="fixed inset-0 z-50 flex flex-col bg-[#0B0C0F]/96 text-[#F2F0EA] backdrop-blur-md"
    >
      {/* Minimal Frameless Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-4 px-5 py-3 sm:px-7">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 className="truncate text-sm font-semibold tracking-tight text-[#F5F3EE] sm:text-[15px]">
            {activeCartridge ? activeCartridge.title : 'ZRH · 作品集 2026'}
          </h2>
          {pages.length > 1 && (
            <span className="font-mono text-xs text-[#8E96A4] tabular-nums shrink-0">
              {currentPageIdx + 1} / {pages.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          {/* Lightweight Frameless Zoom Controls */}
          <div className="flex items-center gap-1 text-[#A6AEBC]">
            <button
              type="button"
              onClick={() => handleSetZoom(zoom - 0.35)}
              disabled={zoom <= 1}
              aria-label="缩小"
              className="p-1 transition-colors hover:text-white disabled:opacity-30"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleSetZoom(zoom === 1 ? 1.75 : 1)}
              className="min-w-[2.9rem] text-center font-mono text-xs text-[#E4E7EC] transition-colors hover:text-[#FBBF24]"
              title="点击切换 100% / 175%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => handleSetZoom(zoom + 0.35)}
              disabled={zoom >= 3}
              aria-label="放大"
              className="p-1 transition-colors hover:text-white disabled:opacity-30"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={resetView}
                aria-label="重置缩放"
                title="重置为适应屏幕"
                className="p-1 text-[#E5A93C] transition-colors hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {activeWork?.liveUrl && (
            <a
              href={activeWork.liveUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1 text-xs font-medium text-[#E5A93C] transition-opacity hover:opacity-80 sm:inline-flex"
            >
              <span>在线访问</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            data-testid="close-lightbox"
            aria-label="关闭高清大图查看器"
            className="inline-flex items-center justify-center p-1 text-[#C5CCD6] transition-colors hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {/* Main High-Res Canvas Stage */}
      <div
        className={`relative flex flex-1 items-center justify-center overflow-hidden p-3 sm:p-5 ${
          zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
        onWheel={(e) => {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.22 : -0.22;
          handleSetZoom(zoom + delta);
        }}
        onPointerDown={(e) => {
          if (zoom <= 1 || e.button !== 0) return;
          setIsDragging(true);
          dragOriginRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pan.x,
            origY: pan.y,
          };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!isDragging) return;
          const dx = e.clientX - dragOriginRef.current.startX;
          const dy = e.clientY - dragOriginRef.current.startY;
          setPan({
            x: dragOriginRef.current.origX + dx,
            y: dragOriginRef.current.origY + dy,
          });
        }}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        onDoubleClick={() => handleSetZoom(zoom > 1.1 ? 1 : 1.85)}
      >
        <img
          src={currentImageUrl}
          alt={activeCartridge ? `${activeCartridge.title} ${workPageLabel}` : 'ZRH 作品集 2026'}
          draggable={false}
          className="max-h-full max-w-full rounded-md border border-white/12 object-contain shadow-2xl transition-transform duration-150 ease-out select-none"
          style={{
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          }}
        />

        {/* Floating Left / Right Page Arrows */}
        {canGoPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrevPage();
            }}
            aria-label="上一页"
            className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-[#121419]/85 p-2.5 text-white shadow-lg transition-all hover:scale-105 hover:border-[#EB6519]/60 hover:bg-[#1C1F26] sm:left-5"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {canGoNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNextPage();
            }}
            aria-label="下一页"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-[#121419]/85 p-2.5 text-white shadow-lg transition-all hover:scale-105 hover:border-[#EB6519]/60 hover:bg-[#1C1F26] sm:right-5"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Bottom Filmstrip & Work Switcher */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#111317]/95 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={activeDiskIndex === null || activeDiskIndex <= 0}
            onClick={() => {
              if (activeDiskIndex !== null && activeDiskIndex > 0) {
                onSelectDisk(activeDiskIndex - 1);
              }
            }}
            className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#D3D8E0] transition-colors hover:bg-white/12 disabled:opacity-35"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>上一个作品</span>
          </button>
          <button
            type="button"
            disabled={activeDiskIndex !== null && activeDiskIndex >= DISK_CARTRIDGES.length - 1}
            onClick={() => {
              if (activeDiskIndex === null) {
                onSelectDisk(0);
              } else if (activeDiskIndex < DISK_CARTRIDGES.length - 1) {
                onSelectDisk(activeDiskIndex + 1);
              }
            }}
            className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#D3D8E0] transition-colors hover:bg-white/12 disabled:opacity-35"
          >
            <span>下一个作品</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Multi-page Thumbnail Filmstrip */}
        {pages.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto py-0.5">
            {pages.map((url, idx) => {
              const isCurrent = idx === currentPageIdx;
              return (
                <button
                  key={url}
                  type="button"
                  onClick={() => {
                    if (activeCartridge) {
                      onChangePageIndex(idx);
                    } else {
                      setOverviewPageIdx(idx);
                    }
                  }}
                  aria-label={`切换到第 ${idx + 1} 页`}
                  className={`relative h-10 w-14 shrink-0 overflow-hidden rounded border transition-all ${
                    isCurrent
                      ? 'border-[#EB6519] ring-1 ring-[#EB6519] opacity-100'
                      : 'border-white/15 opacity-55 hover:opacity-90'
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <span className="absolute right-0.5 bottom-0.5 rounded bg-black/75 px-1 font-mono text-[9px] text-white">
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <p className="hidden font-mono text-[11px] text-[#8E96A4] md:block">
          滚轮或双击放大细节 · 放大后可拖拽画面 · ← / → 翻页 · ESC 关闭
        </p>
      </footer>
    </div>
  );
}
