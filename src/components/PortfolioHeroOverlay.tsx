import { ArrowRight, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { DISK_CARTRIDGES, ViewportLayoutMode } from '../model/dimensions';
import { PORTFOLIO_WORKS, ZRH_STUDIO_PROFILE } from '../model/portfolioWorks';

export type PortfolioDrawerTab = 'works' | 'curate' | 'contact';
export type HeroMenuOptionId = 'works' | 'select' | 'contact';

export interface PortfolioHeroOverlayProps {
  visible: boolean;
  isDark: boolean;
  layoutMode?: ViewportLayoutMode;
  isCompactHeight?: boolean;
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
  layoutMode = 'split',
  isCompactHeight = false,
  activeOption,
  activeDiskIndex,
  topOffsetPx = 0,
  onFocusScreen,
  onFocusDiskBox,
  onSelectWorkDisk,
  onOpenContact,
}: PortfolioHeroOverlayProps) {
  const [copiedContact, setCopiedContact] = useState<'email' | 'phone' | null>(null);
  const activeCartridge =
    activeDiskIndex !== null ? DISK_CARTRIDGES[activeDiskIndex] ?? null : null;

  const handleCopyContact = async (field: 'email' | 'phone', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Ignore if clipboard is blocked
    }
    setCopiedContact(field);
    window.setTimeout(() => {
      setCopiedContact((prev) => (prev === field ? null : prev));
    }, 1600);
  };

  const isStacked = layoutMode === 'stacked';
  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const inkSecondary = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const subBorder = isDark ? 'border-[#2E3544]' : 'border-[#D0D5DD]';
  const stackedSurface = isDark
    ? 'border-[#2C3340] bg-[#111419]/94 backdrop-blur-sm'
    : 'border-[#C8CDD5] bg-[#EAECEF]/94 backdrop-blur-sm';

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
      data-layout-mode={layoutMode}
      className={
        isStacked
          ? `fixed inset-x-0 bottom-0 z-10 flex ${
              isCrtCloseup
                ? 'h-[42vh] min-h-[230px] max-h-[380px]'
                : 'h-[50vh] min-h-[260px] max-h-[460px]'
            } flex-col justify-between border-t px-4 py-3 transition-[opacity,height] duration-300 sm:px-6 sm:py-4 ${stackedSurface} ${
              visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
            }`
          : `pointer-events-none fixed inset-x-0 top-12 bottom-0 z-10 flex justify-end px-4 py-4 transition-opacity duration-300 lg:top-13 lg:px-8 lg:py-5 xl:px-12 xl:py-6 2xl:px-16 ${
              visible ? 'opacity-100' : 'opacity-0'
            }`
      }
    >
      <div
        className={
          isStacked
            ? 'mx-auto flex h-full w-full max-w-[680px] flex-col justify-between overflow-hidden'
            : `flex w-full flex-col transition-[padding-top,max-width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isCrtCloseup
                  ? 'h-auto self-start justify-start w-[27vw] max-w-[350px]'
                  : 'h-full justify-between w-[37vw] max-w-[490px] xl:w-[39vw] xl:max-w-[560px] 2xl:w-[40vw] 2xl:max-w-[600px]'
              }`
        }
        style={!isStacked && topOffsetPx > 0 ? { paddingTop: `${topOffsetPx}px` } : undefined}
      >
        {/* Top Block: Responsive Editorial Title Lockup & Archive Metadata */}
        <div className={isStacked ? 'shrink-0 text-left' : isCompactHeight ? 'pt-0.5 text-right' : 'pt-1 text-right xl:pt-5'}>
          <div className={isStacked ? 'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5' : undefined}>
            <h1
              className={`font-bold tracking-tight leading-[1.08] transition-[font-size] duration-300 ${inkPrimary}`}
              style={{
                fontSize: isStacked
                  ? 'clamp(1.22rem, 4.4vw, 1.85rem)'
                  : isCrtCloseup
                    ? 'clamp(1.45rem, min(2.6vw, 4.4vh), 2.75rem)'
                    : 'clamp(1.55rem, min(3.65vw, 5.4vh), 3.95rem)',
              }}
            >
              {ZRH_STUDIO_PROFILE.headline}
            </h1>
            <p
              className={`font-bold tracking-[0.09em] uppercase ${
                isStacked ? 'text-[10px] sm:text-xs' : 'mt-1.5 xl:mt-2'
              } ${inkPrimary}`}
              style={
                !isStacked
                  ? {
                      fontSize: isCrtCloseup
                        ? 'clamp(0.68rem, min(0.95vw, 1.5vh), 0.9rem)'
                        : 'clamp(0.72rem, min(1.06vw, 1.65vh), 1.14rem)',
                    }
                  : undefined
              }
            >
              {ZRH_STUDIO_PROFILE.subheadline}
            </p>
          </div>

          <div
            className={`${isStacked ? 'mt-2' : isCompactHeight ? 'mt-2.5' : 'mt-3 xl:mt-4'} h-px w-full ${hairline}`}
          />

          <div
            className={`${
              isStacked
                ? 'mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[9.5px] sm:text-[10.5px]'
                : 'mt-2 space-y-0.5 text-[10px] xl:mt-3 xl:space-y-1 xl:text-[11px] 2xl:text-xs'
            } font-mono tracking-[0.08em] uppercase ${inkSecondary}`}
          >
            <p className="truncate">{ZRH_STUDIO_PROFILE.archiveTag}</p>
            <p
              className={`truncate ${
                activeCartridge ? (isDark ? 'text-[#FBBF24]' : 'text-[#D97706]') : ''
              }`}
            >
              {activeCartridge
                ? `MOUNTED: ${activeCartridge.slotCode} · CH.${activeCartridge.chapterCode} ${activeCartridge.pageRef} // ${activeCartridge.title}`
                : 'PORTFOLIO 2026 // 4 CHAPTERS · 40 PAGES'}
            </p>
          </div>
        </div>

        {/* Middle Block: 01 / 02 / 03 Portfolio Navigation Rows */}
        <nav
          aria-label="作品集核心导航"
          className={
            isStacked
              ? `my-2 flex-1 overflow-y-auto pr-1 space-y-2 sm:space-y-2.5 ${
                  visible ? 'pointer-events-auto' : 'pointer-events-none'
                }`
              : `${isCrtCloseup ? 'mt-3 space-y-2.5 xl:mt-5 xl:space-y-3' : 'mb-auto'} ml-auto w-full py-1.5 transition-[margin-top,max-width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isCrtCloseup ? 'max-w-[360px]' : 'max-w-[440px] xl:max-w-[480px]'
                } ${
                  !isCrtCloseup && (isCompactHeight || topOffsetPx > 0)
                    ? 'mt-3 space-y-2.5 xl:mt-6 xl:space-y-3.5'
                    : !isCrtCloseup
                      ? 'mt-5 space-y-3.5 lg:mt-7 lg:space-y-4 xl:mt-11 xl:space-y-5'
                      : ''
                } ${visible ? 'pointer-events-auto' : 'pointer-events-none'}`
          }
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
                  aria-expanded={isActive}
                  data-active={isActive ? 'true' : 'false'}
                  onClick={item.onClick}
                  data-portfolio-nav={item.id}
                  className="group flex w-full items-center justify-between gap-3 py-0.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D97706]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 xl:gap-2.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full transition-colors xl:h-2 xl:w-2 ${dotCls}`}
                        aria-hidden="true"
                      />
                      <span
                        className={`font-mono font-semibold tabular-nums transition-colors ${
                          isStacked
                            ? 'text-xs'
                            : 'text-xs xl:text-[13px] 2xl:text-sm'
                        } ${titleCls}`}
                      >
                        {item.index} /
                      </span>
                      <span
                        className={`font-bold tracking-tight transition-colors ${
                          isStacked
                            ? 'text-sm sm:text-[15px]'
                            : 'text-[15px] lg:text-base xl:text-[18px] 2xl:text-[19px]'
                        } ${titleCls}`}
                      >
                        {item.zhLabel}
                      </span>
                      <span
                        className={`hidden font-mono font-semibold tracking-[0.06em] transition-colors sm:inline ${
                          isStacked
                            ? 'text-[10.5px]'
                            : 'text-[10.5px] xl:text-[11.5px] 2xl:text-xs'
                        } ${subCls}`}
                      >
                        · {item.enLabel}
                      </span>
                    </div>
                    <p
                      className={`font-mono transition-colors ${
                        isStacked
                          ? 'mt-0.5 truncate pl-[2rem] text-[9.5px] tracking-[0.03em]'
                          : isCrtCloseup
                            ? 'mt-1 truncate pl-[2.1rem] text-[9.5px] tracking-[0.015em]'
                            : 'mt-1 truncate pl-[2.15rem] text-[9.5px] tracking-[0.04em] lg:pl-[2.5rem] xl:mt-1.5 xl:pl-[2.95rem] xl:text-[10.5px] 2xl:text-[11px]'
                      } ${captionCls}`}
                    >
                      {item.caption}
                    </p>
                  </div>
                  <ArrowRight
                    className={`h-3.5 w-3.5 shrink-0 transition-all duration-150 xl:h-4 xl:w-4 ${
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
                        ? isStacked
                          ? 'mt-2 grid-rows-[1fr] opacity-100'
                          : 'mt-2.5 grid-rows-[1fr] opacity-100 xl:mt-3.5'
                        : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div
                        className={`overflow-y-auto border-l pr-1 transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${subBorder} ${
                          isStacked
                            ? 'ml-3 max-h-[20vh] pl-3'
                            : isCompactHeight
                              ? 'ml-4 max-h-[26vh] pl-3 xl:ml-6 xl:pl-4'
                              : 'ml-4 max-h-[30vh] pl-3 xl:ml-6 xl:max-h-[36vh] xl:pl-4'
                        } ${isActive ? 'translate-y-0' : '-translate-y-2.5'}`}
                      >
                        <div
                          className={`grid py-0.5 ${
                            isStacked
                              ? 'grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2'
                              : 'grid-cols-1 gap-x-5 gap-y-1.5 xl:grid-cols-2 xl:gap-y-2'
                          }`}
                        >
                          {PORTFOLIO_WORKS.map((work) => {
                            const isMounted = activeDiskIndex === work.diskIndex;
                            const itemNum = String(work.diskIndex + 1).padStart(2, '0');
                            const splitPos = work.title.indexOf(' · ');
                            const primaryTitle = splitPos >= 0 ? work.title.slice(0, splitPos) : work.title;
                            const secondarySub = splitPos >= 0 ? work.title.slice(splitPos) : '';
                            return (
                              <button
                                key={work.slotCode}
                                type="button"
                                tabIndex={visible && isActive ? 0 : -1}
                                aria-pressed={isMounted}
                                data-disk-subtitle={work.slotCode}
                                data-mounted={isMounted ? 'true' : 'false'}
                                onClick={() => onSelectWorkDisk(work.diskIndex)}
                                className={`group/sub flex w-full items-baseline gap-1.5 py-0.5 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] xl:gap-2 ${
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
                                  className={`h-1.5 w-1.5 shrink-0 self-center rounded-full transition-transform duration-200 ${
                                    isMounted ? 'scale-125 bg-[#F59E0B]' : 'opacity-80 group-hover/sub:scale-110'
                                  }`}
                                  style={
                                    isMounted
                                      ? undefined
                                      : { backgroundColor: work.cartridge.spineBotHex }
                                  }
                                  aria-hidden="true"
                                />
                                <span className="font-mono text-[10px] tabular-nums opacity-55 shrink-0 xl:text-[10.5px]">
                                  {itemNum}
                                </span>
                                <span className="min-w-0 truncate leading-snug tracking-tight">
                                  <span
                                    className={`text-[11.5px] xl:text-[12.5px] ${
                                      isMounted ? 'font-semibold' : 'font-medium'
                                    }`}
                                  >
                                    {primaryTitle}
                                  </span>
                                  {secondarySub && (
                                    <span
                                      className={`text-[10.5px] xl:text-[11px] ${
                                        isMounted
                                          ? isDark
                                            ? 'text-[#FDE68A]/85'
                                            : 'text-[#C26A0A]/90'
                                          : isDark
                                            ? 'text-[#8C95A6] group-hover/sub:text-[#FCD34D]'
                                            : 'text-[#5C6472] group-hover/sub:text-[#D97706]'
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
                  </div>
                )}

                {/* Expandable Contact Info directly underneath 03 个人联系方式 (Email & Phone ONLY) */}
                {item.id === 'contact' && (
                  <div
                    role="region"
                    aria-label="个人联系方式"
                    aria-hidden={!isActive}
                    data-testid="contact-info-list"
                    data-expanded={isActive ? 'true' : 'false'}
                    className={`grid transition-[grid-template-rows,opacity,margin] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive
                        ? isStacked
                          ? 'mt-2 grid-rows-[1fr] opacity-100'
                          : 'mt-2.5 grid-rows-[1fr] opacity-100 xl:mt-3'
                        : 'pointer-events-none mt-0 grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div
                        className={`border-l transition-transform duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${subBorder} ${
                          isStacked ? 'ml-3 pl-3' : 'ml-4 pl-3 xl:ml-6 xl:pl-4'
                        } ${isActive ? 'translate-y-0' : '-translate-y-2'}`}
                      >
                        <div className="space-y-2 py-0.5 xl:space-y-2.5">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-baseline gap-2.5">
                              <span className={`font-mono text-[10.5px] tracking-[0.06em] shrink-0 xl:text-[11px] ${inkMuted}`}>
                                邮箱
                              </span>
                              <a
                                href={`mailto:${ZRH_STUDIO_PROFILE.email}`}
                                tabIndex={visible && isActive ? 0 : -1}
                                className={`truncate font-mono text-xs font-medium tracking-tight underline-offset-4 hover:underline xl:text-[13px] ${inkPrimary} ${
                                  isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
                                }`}
                              >
                                {ZRH_STUDIO_PROFILE.email}
                              </a>
                            </div>
                            <button
                              type="button"
                              tabIndex={visible && isActive ? 0 : -1}
                              onClick={() => handleCopyContact('email', ZRH_STUDIO_PROFILE.email)}
                              aria-label="复制邮箱"
                              className={`inline-flex items-center gap-1 py-0.5 font-mono text-[10px] tracking-[0.05em] transition-colors shrink-0 xl:text-[10.5px] ${
                                copiedContact === 'email'
                                  ? isDark
                                    ? 'text-[#FBBF24]'
                                    : 'text-[#D97706]'
                                  : `${inkMuted} ${isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'}`
                              }`}
                            >
                              {copiedContact === 'email' ? (
                                <>
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>已复制</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" aria-hidden="true" />
                                  <span>复制</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-baseline gap-2.5">
                              <span className={`font-mono text-[10.5px] tracking-[0.06em] shrink-0 xl:text-[11px] ${inkMuted}`}>
                                电话
                              </span>
                              <a
                                href={`tel:${ZRH_STUDIO_PROFILE.phone.replace(/[^+\d]/g, '')}`}
                                tabIndex={visible && isActive ? 0 : -1}
                                className={`truncate font-mono text-xs font-medium tabular-nums tracking-tight underline-offset-4 hover:underline xl:text-[13px] ${inkPrimary} ${
                                  isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
                                }`}
                              >
                                {ZRH_STUDIO_PROFILE.phone}
                              </a>
                            </div>
                            <button
                              type="button"
                              tabIndex={visible && isActive ? 0 : -1}
                              onClick={() => handleCopyContact('phone', ZRH_STUDIO_PROFILE.phone)}
                              aria-label="复制电话"
                              className={`inline-flex items-center gap-1 py-0.5 font-mono text-[10px] tracking-[0.05em] transition-colors shrink-0 xl:text-[10.5px] ${
                                copiedContact === 'phone'
                                  ? isDark
                                    ? 'text-[#FBBF24]'
                                    : 'text-[#D97706]'
                                  : `${inkMuted} ${isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'}`
                              }`}
                            >
                              {copiedContact === 'phone' ? (
                                <>
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  <span>已复制</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" aria-hidden="true" />
                                  <span>复制</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Block: Hairline Footer & Archive Index Metadata */}
        <footer
          className={`shrink-0 ${
            isStacked ? 'pt-1 text-left' : isCrtCloseup ? 'mt-4 text-right xl:mt-6' : 'pb-0.5 text-right xl:pb-1'
          }`}
        >
          <div className={`${isStacked ? 'mb-1.5' : 'mb-2 xl:mb-3'} h-px w-full ${hairline}`} />
          <div
            className={`font-mono uppercase ${
              isStacked
                ? 'flex flex-wrap items-center justify-between gap-x-3 text-[9px] tracking-[0.06em] sm:text-[10px]'
                : 'space-y-0.5 text-[9.5px] tracking-[0.06em] xl:space-y-1 xl:text-[10.5px] 2xl:text-[11px]'
            } ${inkMuted}`}
          >
            <p className="truncate">WORKS: 4 CHAPTERS / 20 DISKS / 40 PAGES | ZPORTFOLIO.PAGES.DEV</p>
            <p className={`truncate ${inkSecondary}`}>
              © 2026 ZRH · VISUAL DESIGN PORTFOLIO. ALL RIGHTS RESERVED.
            </p>
          </div>
        </footer>
      </div>
    </section>
  );
}
