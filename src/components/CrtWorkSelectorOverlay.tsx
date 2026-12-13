import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PortfolioChapterCode, ViewportLayoutMode } from '../model/dimensions';
import { PORTFOLIO_WORKS } from '../model/portfolioWorks';

export interface CrtWorkSelectorOverlayProps {
  visible: boolean;
  isDark: boolean;
  layoutMode?: ViewportLayoutMode;
  isCompactHeight?: boolean;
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
  layoutMode = 'split',
  isCompactHeight = false,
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

  const isStacked = layoutMode === 'stacked';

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
  }, [updateTabIndicator, visible, layoutMode]);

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
      const ratio = isStacked ? 0.21 : isCompactHeight ? 0.34 : 0.42;
      const maxH = Math.max(96, Math.round(window.innerHeight * ratio));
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
  }, [chapterFilter, visible, isStacked, isCompactHeight]);

  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const accentBg = isDark ? 'bg-[#FBBF24]' : 'bg-[#D97706]';
  const stackedSurface = isDark
    ? 'border-[#2C3340] bg-[#111419]/95 backdrop-blur-sm'
    : 'border-[#C8CDD5] bg-[#EAECEF]/95 backdrop-blur-sm';

  return (
    <aside
      aria-label="选择作品"
      aria-hidden={!visible}
      data-testid="crt-work-selector"
      data-layout-mode={layoutMode}
      className={
        isStacked
          ? `fixed inset-x-0 bottom-0 z-20 flex max-h-[36vh] flex-col border-t px-4 py-2.5 transition-[opacity,transform] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:px-6 sm:py-3 ${stackedSurface} ${
              visible
                ? 'pointer-events-auto translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-2 opacity-0'
            }`
          : `fixed top-13 right-4 z-20 flex w-[25.5vw] min-w-[205px] max-w-[440px] flex-col transition-[opacity,transform,padding-top] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:top-15 lg:right-6 xl:right-8 2xl:w-[26vw] 2xl:max-w-[500px] ${
              visible
                ? 'pointer-events-auto translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-2 opacity-0'
            }`
      }
      style={!isStacked && topOffsetPx > 0 ? { paddingTop: `${topOffsetPx}px` } : undefined}
    >
      <div className={isStacked ? 'mx-auto flex w-full max-w-[680px] flex-col' : 'flex w-full flex-col'}>
        {/* Level 1: Editorial Section Header Lockup */}
        <div className="flex items-start justify-between gap-3">
          <div className={isStacked ? 'flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5' : undefined}>
            <div className="flex items-center gap-1.5 xl:gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F59E0B] xl:h-2 xl:w-2" aria-hidden="true" />
              <span className={`font-mono text-[9.5px] font-semibold tracking-[0.09em] uppercase xl:text-[10.5px] 2xl:text-[11px] ${inkMuted}`}>
                02 / SELECT WORKS · {filteredWorks.length} DISKS
              </span>
            </div>
            <h2
              className={`font-bold tracking-tight leading-tight ${
                isStacked
                  ? 'text-sm sm:text-base'
                  : 'mt-1 text-base lg:text-lg xl:mt-1.5 xl:text-xl 2xl:text-2xl'
              } ${inkPrimary}`}
            >
              选择作品
            </h2>
          </div>

          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={onReturnHome}
            aria-label="返回作品集首页"
            className={`group/back inline-flex items-center gap-1 py-0.5 text-[11px] font-medium tracking-tight transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] whitespace-nowrap shrink-0 xl:gap-1.5 xl:text-xs ${
              isDark
                ? 'text-[#A2AAB8] hover:text-[#FBBF24]'
                : 'text-[#4E5562] hover:text-[#D97706]'
            }`}
          >
            <ArrowLeft
              className="h-3 w-3 transition-transform duration-200 ease-out group-hover/back:-translate-x-0.5 xl:h-3.5 xl:w-3.5"
              aria-hidden="true"
            />
            <span>返回</span>
          </button>
        </div>

        <div className={`${isStacked ? 'mt-2' : 'mt-2.5 xl:mt-3.5'} h-px w-full ${hairline}`} />

        {/* Level 2: Chapter Filter Tabs with Gliding Underline */}
        <div
          ref={tabContainerRef}
          className={`relative flex flex-wrap items-center ${
            isStacked
              ? 'mt-2 gap-x-3 gap-y-1 pb-2'
              : 'mt-2 gap-x-2.5 gap-y-1 pb-2 lg:gap-x-3.5 xl:mt-3 xl:gap-x-4 xl:pb-2.5'
          }`}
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
                className={`font-mono text-[10.5px] tracking-[0.02em] transition-colors duration-250 ease-out whitespace-nowrap shrink-0 lg:text-[11px] xl:text-xs ${
                  isActive
                    ? isDark
                      ? 'font-semibold text-[#FBBF24]'
                      : 'font-semibold text-[#D97706]'
                    : `font-medium ${inkMuted} ${isDark ? 'hover:text-[#F3F5F8]' : 'hover:text-[#111317]'}`
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          {/* Gliding Active Tab Underline */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-0 left-0 h-[1.5px] transition-[transform,width,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${accentBg} ${
              indicator.ready ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              width: `${indicator.width}px`,
              transform: `translate3d(${indicator.left}px, 0, 0)`,
            }}
          />
        </div>

        {/* Level 3: Responsive Work Options Index */}
        <div
          className={`${
            isStacked ? 'mt-2' : 'mt-2.5 xl:mt-4'
          } overflow-y-auto overflow-x-hidden pr-1 transition-[height] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]`}
          style={
            listHeight !== null
              ? { height: `${listHeight}px` }
              : { maxHeight: isStacked ? '21vh' : isCompactHeight ? '34vh' : '42vh' }
          }
        >
          <div
            key={chapterFilter}
            ref={gridContentRef}
            className={
              isStacked
                ? 'grid grid-cols-1 gap-x-4 gap-y-1.5 py-0.5 sm:grid-cols-2'
                : 'grid grid-cols-1 gap-x-5 gap-y-1.5 py-0.5 lg:gap-y-2 xl:gap-y-2.5 2xl:grid-cols-2'
            }
          >
            {filteredWorks.map((work, idx) => {
              const isMounted = activeDiskIndex === work.diskIndex;
              const itemNum = String(work.diskIndex + 1).padStart(2, '0');
              const delayMs = Math.min(idx * 14, 140);
              const splitPos = work.title.indexOf(' · ');
              const primaryTitle = splitPos >= 0 ? work.title.slice(0, splitPos) : work.title;
              const secondarySub = splitPos >= 0 ? work.title.slice(splitPos) : '';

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
                  className={`crt-work-item-reveal group/item flex w-full items-baseline gap-1.5 py-0.5 text-left transition-[color,transform] duration-200 ease-out hover:translate-x-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] xl:gap-2 ${
                    isMounted
                      ? isDark
                        ? 'text-[#FBBF24]'
                        : 'text-[#D97706]'
                      : isDark
                        ? 'text-[#E5E8EE] hover:text-[#FBBF24]'
                        : 'text-[#111317] hover:text-[#D97706]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 self-center rounded-full transition-[transform,background-color] duration-250 ease-out ${
                      isMounted ? 'scale-125 bg-[#F59E0B]' : 'opacity-85 group-hover/item:scale-115'
                    }`}
                    style={
                      isMounted
                        ? undefined
                        : { backgroundColor: work.cartridge.spineBotHex }
                    }
                    aria-hidden="true"
                  />
                  <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-55 xl:text-[10.5px]">
                    {itemNum}
                  </span>
                  <span className="min-w-0 truncate leading-snug tracking-tight">
                    <span
                      className={`text-[11.5px] lg:text-[12px] xl:text-[13px] ${
                        isMounted ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {primaryTitle}
                    </span>
                    {secondarySub && (
                      <span
                        className={`text-[10px] lg:text-[11px] xl:text-[11.5px] transition-colors ${
                          isMounted
                            ? isDark
                              ? 'text-[#FDE68A]/85'
                              : 'text-[#C26A0A]/90'
                            : isDark
                              ? 'text-[#8C95A6] group-hover/item:text-[#FCD34D]'
                              : 'text-[#5C6472] group-hover/item:text-[#D97706]'
                        }`}
                      >
                        {secondarySub}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
