import { ArrowRight } from 'lucide-react';
import { DISK_CARTRIDGES } from '../model/dimensions';
import { PORTFOLIO_WORKS, ZRH_STUDIO_PROFILE } from '../model/portfolioWorks';

export type PortfolioDrawerTab = 'works' | 'curate' | 'contact';
export type HeroMenuOptionId = 'works' | 'select' | 'contact';

export interface PortfolioHeroOverlayProps {
  visible: boolean;
  isDark: boolean;
  activeOption: HeroMenuOptionId | null;
  activeDiskIndex: number | null;
  topOffsetPx?: number;
  onFocusScreen: () => void;
  onFocusDiskBox: () => void;
  onSelectWorkDisk: (diskIndex: number) => void;
  onOpenContact: () => void;
}

export function PortfolioHeroOverlay({
  visible,
  isDark,
  activeOption,
  activeDiskIndex,
  topOffsetPx = 0,
  onFocusScreen,
  onFocusDiskBox,
  onSelectWorkDisk,
  onOpenContact,
}: PortfolioHeroOverlayProps) {
  const activeCartridge =
    activeDiskIndex !== null ? DISK_CARTRIDGES[activeDiskIndex] ?? null : null;

  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const inkSecondary = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const subBorder = isDark ? 'border-[#2E3544]' : 'border-[#D0D5DD]';

  const heroMenuItems: readonly {
    id: HeroMenuOptionId;
    index: string;
    zhLabel: string;
    enLabel: string;
    caption: string;
    onClick: () => void;
  }[] = [
    {
      id: 'works',
      index: '01',
      zhLabel: '查看作品',
      enLabel: 'VIEW WORKS',
      caption: '[ FOCUS CRT MONITOR · 定位到电脑屏幕 ]',
      onClick: onFocusScreen,
    },
    {
      id: 'select',
      index: '02',
      zhLabel: '选择作品',
      enLabel: 'SELECT WORKS',
      caption: '[ FOCUS DISK BOX · 点击下方小标题联动磁盘箱 ]',
      onClick: onFocusDiskBox,
    },
    {
      id: 'contact',
      index: '03',
      zhLabel: '个人联系方式',
      enLabel: 'CONTACT ME',
      caption: '[ BUSINESS INQUIRIES & COLLABORATIONS ]',
      onClick: onOpenContact,
    },
  ];

  const isCrtCloseup = activeOption === 'works';

  return (
    <section
      aria-label="ZRH 个人作品集主视觉导览"
      aria-hidden={!visible}
      className={`pointer-events-none fixed inset-x-0 top-13 bottom-0 z-10 flex justify-end px-6 py-6 transition-opacity duration-300 ${
        isCrtCloseup ? 'lg:px-8 xl:px-10' : 'lg:px-12 xl:px-16'
      } ${visible ? 'opacity-100' : 'opacity-0'}`}
    >
      <div
        className={`flex h-full w-full flex-col justify-between transition-[padding-top,max-width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isCrtCloseup
            ? 'max-w-[380px] lg:w-[30vw] lg:max-w-[400px]'
            : 'max-w-[540px] lg:w-[43vw] lg:max-w-[600px]'
        }`}
        style={topOffsetPx > 0 ? { paddingTop: `${topOffsetPx}px` } : undefined}
      >
        {/* Top Right: Oversized Editorial Title Lockup & Archive Metadata */}
        <div className="pt-2 text-right lg:pt-6">
          <h1
            className={`font-bold tracking-tight leading-[1.08] transition-[font-size] duration-300 ${inkPrimary}`}
            style={{
              fontSize: isCrtCloseup
                ? 'clamp(1.85rem, 2.85vw, 2.85rem)'
                : 'clamp(2.35rem, 4.35vw, 4.15rem)',
            }}
          >
            {ZRH_STUDIO_PROFILE.headline}
          </h1>
          <p
            className={`mt-2 font-bold tracking-[0.09em] uppercase ${
              isCrtCloseup ? 'text-xs sm:text-sm' : 'text-sm sm:text-base lg:text-[1.18rem]'
            } ${inkPrimary}`}
          >
            {ZRH_STUDIO_PROFILE.subheadline}
          </p>

          <div className={`mt-4 h-px w-full ${hairline}`} />

          <div
            className={`mt-3 space-y-1 font-mono text-[11px] tracking-[0.09em] uppercase sm:text-xs ${inkSecondary}`}
          >
            <p>{ZRH_STUDIO_PROFILE.archiveTag}</p>
            <p className={activeCartridge ? (isDark ? 'text-[#FBBF24]' : 'text-[#D97706]') : ''}>
              {activeCartridge
                ? `MOUNTED: ${activeCartridge.slotCode} · CH.${activeCartridge.chapterCode} ${activeCartridge.pageRef} // ${activeCartridge.title}`
                : 'PORTFOLIO 2026 // 4 CHAPTERS · 40 PAGES'}
            </p>
          </div>
        </div>

        {/* Middle Right: Text-Only 01 / 02 / 03 Portfolio Navigation Rows (Active turns warm orange-yellow) */}
        <nav
          aria-label="作品集核心导航"
          className={`mb-auto ml-auto w-full space-y-4 py-2 transition-[margin-top,max-width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isCrtCloseup ? 'max-w-[360px]' : 'max-w-[480px]'
          } ${
            topOffsetPx > 0 ? 'mt-4 lg:mt-6' : 'mt-8 lg:mt-12'
          } ${visible ? 'pointer-events-auto' : 'pointer-events-none'}`}
        >
          {heroMenuItems.map((item) => {
            const isActive = activeOption === item.id;
            const titleCls = isActive
              ? isDark
                ? 'text-[#FBBF24]'
                : 'text-[#D97706]'
              : `${inkPrimary} ${isDark ? 'group-hover:text-[#FBBF24]' : 'group-hover:text-[#D97706]'}`;
            const subCls = isActive
              ? isDark
                ? 'text-[#FDE68A]'
                : 'text-[#D97706]'
              : `${inkSecondary} ${isDark ? 'group-hover:text-[#FCD34D]' : 'group-hover:text-[#D97706]'}`;
            const captionCls = isActive
              ? isDark
                ? 'text-[#FCD34D]'
                : 'text-[#C26A0A]'
              : inkMuted;
            const dotCls = isActive
              ? 'bg-[#F59E0B]'
              : isDark
                ? 'bg-[#E5E7EB] group-hover:bg-[#F59E0B]'
                : 'bg-[#181B20] group-hover:bg-[#F59E0B]';

            return (
              <div key={item.id}>
                <button
                  type="button"
                  tabIndex={visible ? 0 : -1}
                  aria-pressed={isActive}
                  aria-expanded={item.id === 'select' ? isActive : undefined}
                  data-active={isActive ? 'true' : 'false'}
                  onClick={item.onClick}
                  data-portfolio-nav={item.id}
                  className="group flex w-full items-center justify-between gap-4 py-1 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full transition-colors ${dotCls}`}
                        aria-hidden="true"
                      />
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums transition-colors ${titleCls}`}
                      >
                        {item.index} /
                      </span>
                      <span
                        className={`text-base font-bold tracking-tight transition-colors sm:text-lg ${titleCls}`}
                      >
                        {item.zhLabel}
                      </span>
                      <span
                        className={`hidden font-mono text-xs font-semibold tracking-[0.06em] transition-colors sm:inline ${subCls}`}
                      >
                        · {item.enLabel}
                      </span>
                    </div>
                    <p
                      className={`mt-1 font-mono transition-colors ${
                        isCrtCloseup
                          ? 'pl-[2.5rem] text-[10px] tracking-[0.015em] whitespace-nowrap'
                          : 'pl-[3.1rem] text-[11px] tracking-[0.05em]'
                      } ${captionCls}`}
                    >
                      {item.caption}
                    </p>
                  </div>
                  <ArrowRight
                    className={`h-4 w-4 shrink-0 transition-all duration-150 ${
                      isActive
                        ? 'translate-x-1 ' + titleCls
                        : 'group-hover:translate-x-1.5 ' + titleCls
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {/* Expandable Text-Only Project Subtitles directly underneath 02 选择作品 */}
                {item.id === 'select' && (
                  <div
                    role="region"
                    aria-label="磁盘作品小标题列表"
                    aria-hidden={!isActive}
                    data-testid="disk-subtitles-list"
                    data-expanded={isActive ? 'true' : 'false'}
                    className={`grid transition-[grid-template-rows,opacity,margin] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? 'mt-2.5 grid-rows-[1fr] opacity-100'
                        : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div
                        className={`ml-6 max-h-[36vh] overflow-y-auto border-l pl-4 pr-1 transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${subBorder} ${
                          isActive ? 'translate-y-0' : '-translate-y-2.5'
                        }`}
                      >
                        <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 py-0.5">
                          {PORTFOLIO_WORKS.map((work) => {
                            const isMounted = activeDiskIndex === work.diskIndex;
                            const itemNum = String(work.diskIndex + 1).padStart(2, '0');
                            return (
                              <button
                                key={work.slotCode}
                                type="button"
                                tabIndex={visible && isActive ? 0 : -1}
                                aria-pressed={isMounted}
                                data-disk-subtitle={work.slotCode}
                                data-mounted={isMounted ? 'true' : 'false'}
                                onClick={() => onSelectWorkDisk(work.diskIndex)}
                                className={`group/sub flex w-full items-center gap-2 py-0.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
                                  isMounted
                                    ? isDark
                                      ? 'text-[#FBBF24] font-semibold'
                                      : 'text-[#D97706] font-semibold'
                                    : isDark
                                      ? 'text-[#B8C1CF] hover:text-[#FBBF24]'
                                      : 'text-[#3A414D] hover:text-[#D97706]'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full transition-transform duration-200 ${
                                    isMounted ? 'scale-125 bg-[#F59E0B]' : 'opacity-75 group-hover/sub:scale-110'
                                  }`}
                                  style={
                                    isMounted
                                      ? undefined
                                      : { backgroundColor: work.cartridge.spineBotHex }
                                  }
                                  aria-hidden="true"
                                />
                                <span className="font-mono text-[10.5px] tabular-nums opacity-70 shrink-0">
                                  {itemNum}
                                </span>
                                <span className="truncate text-xs tracking-tight">
                                  {work.title}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Right: Hairline Footer & Archive Index Metadata */}
        <footer className="pb-1 text-right">
          <div className={`mb-3 h-px w-full ${hairline}`} />
          <div
            className={`space-y-1 font-mono text-[10.5px] tracking-[0.07em] uppercase sm:text-[11px] ${inkMuted}`}
          >
            <p>WORKS: 4 CHAPTERS / 20 DISKS / 40 PAGES | ZPORTFOLIO.PAGES.DEV</p>
            <p className={inkSecondary}>© 2026 ZRH · VISUAL DESIGN PORTFOLIO. ALL RIGHTS RESERVED.</p>
          </div>
        </footer>
      </div>
    </section>
  );
}
