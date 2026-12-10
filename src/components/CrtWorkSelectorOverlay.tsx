import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PortfolioChapterCode } from '../model/dimensions';
import { PORTFOLIO_WORKS } from '../model/portfolioWorks';

export interface CrtWorkSelectorOverlayProps {
  visible: boolean;
  isDark: boolean;
  activeDiskIndex: number | null;
  topOffsetPx?: number;
  onSelectWorkDisk: (diskIndex: number) => void;
  onReturnHome: () => void;
}

const CHAPTER_FILTERS: readonly { code: 'all' | PortfolioChapterCode; label: string }[] = [
  { code: 'all', label: '全部' },
  { code: '00', label: '00 小程序' },
  { code: '01', label: '01 视频' },
  { code: '02', label: '02 生图' },
  { code: '03', label: '03 实战' },
];

export function CrtWorkSelectorOverlay({
  visible,
  isDark,
  activeDiskIndex,
  topOffsetPx = 0,
  onSelectWorkDisk,
  onReturnHome,
}: CrtWorkSelectorOverlayProps) {
  const [chapterFilter, setChapterFilter] = useState<'all' | PortfolioChapterCode>('all');
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 0,
    width: 0,
    ready: false,
  });
  const [listHeight, setListHeight] = useState<number | null>(null);

  const tabContainerRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const gridContentRef = useRef<HTMLDivElement | null>(null);

  const filteredWorks =
    chapterFilter === 'all'
      ? PORTFOLIO_WORKS
      : PORTFOLIO_WORKS.filter((w) => w.cartridge.chapterCode === chapterFilter);

  const updateTabIndicator = useCallback(() => {
    const activeBtn = tabButtonRefs.current[chapterFilter];
    if (!activeBtn) return;
    setIndicator({
      left: activeBtn.offsetLeft,
      width: activeBtn.offsetWidth,
      ready: true,
    });
  }, [chapterFilter]);

  useLayoutEffect(() => {
    updateTabIndicator();
  }, [updateTabIndicator, visible]);

  useEffect(() => {
    const container = tabContainerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(updateTabIndicator);
    ro.observe(container);
    return () => ro.disconnect();
  }, [updateTabIndicator]);

  // Smoothly animate list container height when switching between chapter counts (4 / 8 / 20)
  useLayoutEffect(() => {
    const contentEl = gridContentRef.current;
    if (!contentEl) return;
    const measure = () => {
      const maxH = Math.round(window.innerHeight * 0.44);
      const nextH = Math.min(contentEl.scrollHeight, maxH);
      setListHeight(nextH);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(contentEl);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [chapterFilter, visible]);

  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#14171C]';
  const inkSecondary = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const subBorder = isDark ? 'border-[#2E3544]' : 'border-[#CFD5DD]';
  const accentBg = isDark ? 'bg-[#FBBF24]' : 'bg-[#D97706]';

  return (
    <aside
      aria-label="选择作品"
      aria-hidden={!visible}
      data-testid="crt-work-selector"
      className={`fixed top-15 right-5 z-20 flex w-[22.5vw] min-w-[235px] max-w-[440px] flex-col transition-[opacity,transform,padding-top] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:right-7 2xl:w-[25vw] 2xl:max-w-[460px] ${
        visible
          ? 'pointer-events-auto translate-y-0 opacity-100'
          : 'pointer-events-none translate-y-2 opacity-0'
      }`}
      style={topOffsetPx > 0 ? { paddingTop: `${topOffsetPx}px` } : undefined}
    >
      {/* Header Row matching Hero Menu Editorial Style */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#F59E0B]" aria-hidden="true" />
          <h2 className={`text-sm font-bold tracking-tight sm:text-base ${inkPrimary}`}>
            选择作品
          </h2>
          <span
            className={`hidden font-mono text-[11px] font-semibold tracking-[0.06em] 2xl:inline ${inkSecondary}`}
          >
            · SELECT WORKS
          </span>
        </div>
        <button
          type="button"
          tabIndex={visible ? 0 : -1}
          onClick={onReturnHome}
          aria-label="返回作品集首页"
          className={`group/back inline-flex items-center gap-1 text-xs font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
            isDark
              ? 'text-[#A2AAB8] hover:text-[#FBBF24]'
              : 'text-[#4E5562] hover:text-[#D97706]'
          }`}
        >
          <ArrowLeft
            className="h-3.5 w-3.5 transition-transform duration-200 ease-out group-hover/back:-translate-x-0.5"
            aria-hidden="true"
          />
          <span>返回</span>
        </button>
      </div>

      <div className={`mt-2 h-px w-full ${hairline}`} />

      {/* Minimal Frameless Chapter Filter Tabs with Smooth Gliding Underline */}
      <div
        ref={tabContainerRef}
        className="relative mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pb-1.5"
      >
        {CHAPTER_FILTERS.map((tab) => {
          const isActive = chapterFilter === tab.code;
          return (
            <button
              key={tab.code}
              ref={(el) => {
                tabButtonRefs.current[tab.code] = el;
              }}
              type="button"
              tabIndex={visible ? 0 : -1}
              onClick={() => setChapterFilter(tab.code)}
              aria-pressed={isActive}
              className={`font-mono text-[11px] font-medium transition-colors duration-250 ease-out ${
                isActive
                  ? isDark
                    ? 'text-[#FBBF24]'
                    : 'text-[#D97706]'
                  : `${inkMuted} ${isDark ? 'hover:text-[#F3F5F8]' : 'hover:text-[#14171C]'}`
              }`}
            >
              {tab.label}
            </button>
          );
        })}

        {/* Gliding Active Tab Underline */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] rounded-full transition-[transform,width,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${accentBg} ${
            indicator.ready ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            width: `${indicator.width}px`,
            transform: `translate3d(${indicator.left}px, 0, 0)`,
          }}
        />
      </div>

      {/* Smoothly Resizing Work Options Grid (sits cleanly above the disk box) */}
      <div
        className={`mt-2.5 overflow-y-auto overflow-x-hidden border-l pl-3 pr-1 transition-[height] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${subBorder}`}
        style={listHeight !== null ? { height: `${listHeight}px` } : { maxHeight: '44vh' }}
      >
        <div
          key={chapterFilter}
          ref={gridContentRef}
          className="grid grid-cols-1 gap-x-4 gap-y-1.5 py-0.5 2xl:grid-cols-2"
        >
          {filteredWorks.map((work, idx) => {
            const isMounted = activeDiskIndex === work.diskIndex;
            const itemNum = String(work.diskIndex + 1).padStart(2, '0');
            const delayMs = Math.min(idx * 14, 140);
            return (
              <button
                key={work.slotCode}
                type="button"
                tabIndex={visible ? 0 : -1}
                aria-pressed={isMounted}
                data-crt-work-option={work.slotCode}
                data-mounted={isMounted ? 'true' : 'false'}
                onClick={() => onSelectWorkDisk(work.diskIndex)}
                style={{ animationDelay: `${delayMs}ms` }}
                className={`crt-work-item-reveal group/item flex w-full items-center gap-1.5 py-0.5 text-left transition-[color,transform] duration-200 ease-out hover:translate-x-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
                  isMounted
                    ? isDark
                      ? 'font-semibold text-[#FBBF24]'
                      : 'font-semibold text-[#D97706]'
                    : isDark
                      ? 'text-[#BCC4D2] hover:text-[#FBBF24]'
                      : 'text-[#333A46] hover:text-[#D97706]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full transition-[transform,background-color] duration-250 ease-out ${
                    isMounted ? 'scale-125 bg-[#F59E0B]' : 'opacity-80 group-hover/item:scale-115'
                  }`}
                  style={
                    isMounted
                      ? undefined
                      : { backgroundColor: work.cartridge.spineBotHex }
                  }
                  aria-hidden="true"
                />
                <span className="shrink-0 font-mono text-[10.5px] tabular-nums opacity-65">
                  {itemNum}
                </span>
                <span className="truncate text-xs tracking-tight">{work.title}</span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
