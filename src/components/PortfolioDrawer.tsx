import {
  ArrowUpRight,
  Check,
  Copy,
  Disc3,
  HardDrive,
  Mail,
  Monitor,
  Search,
  Send,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  PORTFOLIO_CATEGORIES,
  PORTFOLIO_WORKS,
  PortfolioCategory,
  PortfolioWorkItem,
  ZRH_STUDIO_PROFILE,
} from '../model/portfolioWorks';
import { PortfolioDrawerTab } from './PortfolioHeroOverlay';

export interface PortfolioDrawerProps {
  activeTab: PortfolioDrawerTab | null;
  onChangeTab: (tab: PortfolioDrawerTab) => void;
  onClose: () => void;
  isDark: boolean;
  activeDiskIndex: number | null;
  onMountWorkDisk: (diskIndex: number, focusDiskBox?: boolean) => void;
  onFocusScreen: () => void;
}

const DRAWER_TABS: readonly { id: PortfolioDrawerTab; label: string; code: string }[] = [
  { id: 'works', code: '01', label: '作品档案' },
  { id: 'curate', code: '02', label: '精选专题' },
  { id: 'contact', code: '03', label: '联系方式' },
];

export function PortfolioDrawer({
  activeTab,
  onChangeTab,
  onClose,
  isDark,
  activeDiskIndex,
  onMountWorkDisk,
  onFocusScreen,
}: PortfolioDrawerProps) {
  const [selectedCategory, setSelectedCategory] = useState<'全部' | PortfolioCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedWorkIndex, setInspectedWorkIndex] = useState<number>(activeDiskIndex ?? 0);

  useEffect(() => {
    if (activeDiskIndex !== null) {
      setInspectedWorkIndex(activeDiskIndex);
    }
  }, [activeDiskIndex]);

  // Contact copy & inquiry form state
  const [copiedField, setCopiedField] = useState<'website' | 'miniapp' | null>(null);
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [projectScope, setProjectScope] = useState('AIGC 小程序 / Vibe Coding 落地');
  const [message, setMessage] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    scope: string;
    time: string;
  } | null>(null);

  const filteredWorks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PORTFOLIO_WORKS.filter((work) => {
      if (selectedCategory !== '全部' && work.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        work.title.toLowerCase().includes(q) ||
        work.enTitle.toLowerCase().includes(q) ||
        work.slotCode.toLowerCase().includes(q) ||
        work.tools.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const featuredWorks = useMemo(
    () => PORTFOLIO_WORKS.filter((work) => work.featured),
    [],
  );

  const inspectedWork: PortfolioWorkItem =
    PORTFOLIO_WORKS[inspectedWorkIndex] ?? PORTFOLIO_WORKS[0];

  if (!activeTab) return null;

  const panelSurface = isDark
    ? 'bg-[#14171D] text-[#F2F4F8] border-[#2A303D]'
    : 'bg-[#F8F9FA] text-[#14171B] border-[#D4D9E0]';
  const cardSurface = isDark
    ? 'bg-[#1B2028] border-[#2C3340]'
    : 'bg-[#FFFFFF] border-[#DDE2E8]';
  const subtleSurface = isDark ? 'bg-[#1E242E]' : 'bg-[#EEF0F3]';
  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#14171B]';
  const inkSecondary = isDark ? 'text-[#A2ABB9]' : 'text-[#525A67]';
  const inkMuted = isDark ? 'text-[#7D8797]' : 'text-[#6A7382]';
  const borderCls = isDark ? 'border-[#2A303D]' : 'border-[#DDE2E8]';
  const primaryBtn = isDark
    ? 'bg-[#F2E8D8] text-[#14161A] hover:bg-white'
    : 'bg-[#16191E] text-white hover:bg-[#2A303A]';
  const secondaryBtn = isDark
    ? 'border-[#333B4A] bg-[#1B2028] text-[#DCE1EA] hover:bg-[#252C37]'
    : 'border-[#CFD5DD] bg-white text-[#1E232A] hover:bg-[#EEF1F4]';

  const handleCopy = async (field: 'website' | 'miniapp', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Fallback if clipboard permission is restricted in iframe
    }
    setCopiedField(field);
    window.setTimeout(() => {
      setCopiedField((prev) => (prev === field ? null : prev));
    }, 1800);
  };

  const handleSubmitInquiry = (e: FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !senderEmail.trim() || !message.trim()) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes(),
    ).padStart(2, '0')}`;
    setSubmittedRecord({
      name: senderName.trim(),
      scope: projectScope,
      time: timeStr,
    });
    setSenderName('');
    setSenderEmail('');
    setMessage('');
  };

  const handleSelectWork = (work: PortfolioWorkItem) => {
    setInspectedWorkIndex(work.diskIndex);
    if (activeDiskIndex !== work.diskIndex) {
      onMountWorkDisk(work.diskIndex, false);
    }
  };

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-label="ZRH 作品集详情面板"
      data-drawer={activeTab}
      className={`fixed top-13 right-0 bottom-0 z-30 flex w-full max-w-[560px] flex-col border-l shadow-[-16px_0_40px_rgba(16,20,28,0.12)] transition-colors ${panelSurface}`}
    >
      {/* Drawer Header & Tab Switcher */}
      <div className={`flex items-center justify-between gap-2 border-b px-5 py-3.5 ${borderCls}`}>
        <div role="tablist" aria-label="作品集栏目" className="flex items-center gap-1">
          {DRAWER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? primaryBtn
                    : `${inkSecondary} hover:${inkPrimary} ${isDark ? 'hover:bg-[#222833]' : 'hover:bg-[#E7EBF0]'}`
                }`}
              >
                <span className="font-mono text-[11px] opacity-80">{tab.code}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭作品集面板"
          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${secondaryBtn}`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Drawer Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {activeTab === 'works' && (
          <div className="space-y-5">
            {/* Active / Inspected Work Monograph Plate */}
            <div className={`overflow-hidden rounded-xl border ${cardSurface}`}>
              <div className="flex h-3 w-full">
                <div
                  className="h-full flex-1"
                  style={{ backgroundColor: inspectedWork.cartridge.spineTopHex }}
                />
                <div
                  className="h-full flex-[1.5]"
                  style={{ backgroundColor: inspectedWork.cartridge.spineMidHex }}
                />
                <div
                  className="h-full flex-1"
                  style={{ backgroundColor: inspectedWork.cartridge.spineBotHex }}
                />
              </div>

              <div className="relative aspect-[1123/795] w-full overflow-hidden bg-[#111214]">
                <img
                  src={inspectedWork.previewImage}
                  alt={`${inspectedWork.title} 作品集原页预览`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>

              <div className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className={`font-mono text-[11px] tracking-[0.08em] uppercase ${inkMuted}`}>
                    {inspectedWork.slotCode} · {inspectedWork.seriesCode} · {inspectedWork.year}
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      activeDiskIndex === inspectedWork.diskIndex
                        ? isDark
                          ? 'text-[#7EE0A3]'
                          : 'text-[#16794B]'
                        : inkMuted
                    }`}
                  >
                    {activeDiskIndex === inspectedWork.diskIndex ? '3D 磁盘已装载' : '点击下方同步装载'}
                  </span>
                </div>

                <h2 className={`mt-1.5 text-lg font-bold tracking-tight ${inkPrimary}`}>
                  {inspectedWork.title}
                </h2>
                <p className={`font-mono text-[11px] tracking-[0.06em] uppercase ${inkMuted}`}>
                  {inspectedWork.enTitle}
                </p>

                <p className={`mt-2.5 text-sm leading-relaxed ${inkSecondary}`}>
                  {inspectedWork.summary}
                </p>

                <dl
                  className={`mt-3.5 grid grid-cols-2 gap-3 border-t pt-3 text-xs ${borderCls}`}
                >
                  <div>
                    <dt className={`font-mono text-[10px] uppercase tracking-wider ${inkMuted}`}>
                      工具与管线
                    </dt>
                    <dd className={`mt-0.5 font-medium ${inkPrimary}`}>{inspectedWork.tools}</dd>
                  </div>
                  <div>
                    <dt className={`font-mono text-[10px] uppercase tracking-wider ${inkMuted}`}>
                      交付内容
                    </dt>
                    <dd className={`mt-0.5 font-medium ${inkPrimary}`}>
                      {inspectedWork.deliverables}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onMountWorkDisk(inspectedWork.diskIndex, true)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${primaryBtn}`}
                  >
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>装载并在屏幕查看</span>
                  </button>
                  <button
                    type="button"
                    onClick={onFocusScreen}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                  >
                    <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>对准电脑屏幕</span>
                  </button>
                  {inspectedWork.liveUrl && (
                    <a
                      href={inspectedWork.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                    >
                      <span>{inspectedWork.liveLabel ?? '在线访问'}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Category Filters & Search */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {PORTFOLIO_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={active}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? primaryBtn
                            : `${inkSecondary} ${isDark ? 'hover:bg-[#222833]' : 'hover:bg-[#E7EBF0]'}`
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <span className={`font-mono text-[11px] tabular-nums ${inkMuted}`}>
                  {filteredWorks.length} / {PORTFOLIO_WORKS.length}
                </span>
              </div>

              <div className="relative">
                <Search
                  className={`pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 ${inkMuted}`}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索作品名称、编号 (DSK-01) 或工具..."
                  aria-label="搜索作品档案"
                  className={`w-full rounded-lg border py-2 pr-3 pl-9 text-xs outline-none transition-colors ${
                    isDark
                      ? 'border-[#2E3543] bg-[#1B2028] text-[#F2F4F8] placeholder-[#717C8E] focus:border-[#9CA8BC]'
                      : 'border-[#D4D9E0] bg-white text-[#14171B] placeholder-[#828B99] focus:border-[#181B20]'
                  }`}
                />
              </div>
            </div>

            {/* 20-Cartridge Archive List */}
            <div className={`divide-y overflow-hidden rounded-xl border ${cardSurface} ${isDark ? 'divide-[#262C38]' : 'divide-[#E6EAEF]'}`}>
              {filteredWorks.map((work) => {
                const isInspected = inspectedWork.diskIndex === work.diskIndex;
                const isMounted = activeDiskIndex === work.diskIndex;
                return (
                  <button
                    key={work.slotCode}
                    type="button"
                    data-work-slot={work.slotCode}
                    onClick={() => handleSelectWork(work)}
                    className={`group flex w-full items-center gap-3.5 px-3.5 py-3 text-left transition-colors ${
                      isInspected
                        ? isDark
                          ? 'bg-[#232A36]'
                          : 'bg-[#EEF1F5]'
                        : isDark
                          ? 'hover:bg-[#202631]'
                          : 'hover:bg-[#F5F7F9]'
                    }`}
                  >
                    <div
                      className="flex h-10 w-2.5 shrink-0 flex-col overflow-hidden rounded-[2px] border border-black/15"
                      aria-hidden="true"
                    >
                      <span
                        className="flex-1"
                        style={{ backgroundColor: work.cartridge.spineTopHex }}
                      />
                      <span
                        className="flex-[1.6]"
                        style={{ backgroundColor: work.cartridge.spineMidHex }}
                      />
                      <span
                        className="flex-1"
                        style={{ backgroundColor: work.cartridge.spineBotHex }}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm font-semibold ${inkPrimary}`}>
                          {work.title}
                        </span>
                        <span className={`font-mono text-[11px] shrink-0 tabular-nums ${inkMuted}`}>
                          {work.slotCode}
                        </span>
                      </div>
                      <div className={`mt-0.5 flex items-center gap-2 text-xs ${inkMuted}`}>
                        <span>{work.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{work.clientOrVenue}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{work.year}</span>
                      </div>
                    </div>

                    {isMounted && (
                      <span
                        className={`shrink-0 font-mono text-[10px] font-semibold tracking-wider uppercase ${
                          isDark ? 'text-[#7EE0A3]' : 'text-[#16794B]'
                        }`}
                      >
                        MOUNTED
                      </span>
                    )}
                  </button>
                );
              })}

              {filteredWorks.length === 0 && (
                <div className={`px-4 py-8 text-center text-xs ${inkMuted}`}>
                  未找到匹配的作品档案，请尝试切换分类或清空搜索词。
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'curate' && (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className={`font-mono text-[11px] tracking-[0.08em] uppercase ${inkMuted}`}>
                CURATED SELECTION · {featuredWorks.length} FLAGSHIP CASE STUDIES
              </p>
              <h2 className={`text-xl font-bold tracking-tight ${inkPrimary}`}>
                精选专题与代表作
              </h2>
              <p className={`text-xs leading-relaxed ${inkSecondary}`}>
                {ZRH_STUDIO_PROFILE.statement}
              </p>
            </div>

            <div className="space-y-3.5">
              {featuredWorks.map((work, idx) => {
                const isMounted = activeDiskIndex === work.diskIndex;
                return (
                  <article
                    key={work.slotCode}
                    className={`overflow-hidden rounded-xl border transition-colors ${cardSurface}`}
                  >
                    <div className="relative aspect-[1123/795] w-full overflow-hidden bg-[#111214]">
                      <img
                        src={work.previewImage}
                        alt={`${work.title} 精选原页预览`}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pt-8 pb-3 text-white">
                        <div className="font-mono text-[10px] font-semibold tracking-[0.12em] uppercase text-[#F5B041]">
                          FEATURED 0{idx + 1} // {work.slotCode} · {work.seriesCode}
                        </div>
                        <h3 className="text-base font-bold tracking-tight">{work.title}</h3>
                      </div>
                    </div>

                    <div className="p-4">
                      <p className={`font-mono text-[11px] tracking-[0.06em] uppercase ${inkMuted}`}>
                        {work.enTitle} · {work.clientOrVenue}
                      </p>
                      <p className={`mt-2 text-sm leading-relaxed ${inkSecondary}`}>
                        {work.summary}
                      </p>
                      <div
                        className={`mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${borderCls}`}
                      >
                        <span className={`font-mono text-[11px] ${inkMuted}`}>{work.tools}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onMountWorkDisk(work.diskIndex, true)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              isMounted ? secondaryBtn + ' border' : primaryBtn
                            }`}
                          >
                            <Disc3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isMounted ? '已在磁盘箱装载' : '装载并对准磁盘箱'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedWorkIndex(work.diskIndex);
                              onChangeTab('works');
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                          >
                            <span>档案详情</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'contact' && (
          <div className="space-y-6">
            <section className="space-y-2.5">
              <p className={`font-mono text-[11px] tracking-[0.08em] uppercase ${inkMuted}`}>
                ABOUT &amp; STUDIO PROFILE · {ZRH_STUDIO_PROFILE.cities}
              </p>
              <h2 className={`text-xl font-bold tracking-tight ${inkPrimary}`}>
                {ZRH_STUDIO_PROFILE.brandName} — 关于创作者
              </h2>
              <p className={`text-sm leading-relaxed ${inkSecondary}`}>
                {ZRH_STUDIO_PROFILE.bio}
              </p>
            </section>

            <section className={`rounded-xl border p-4 ${cardSurface}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.08em] uppercase ${inkMuted}`}>
                CORE DISCIPLINES · 专业方向
              </h3>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ZRH_STUDIO_PROFILE.disciplines.map((item, i) => (
                  <li
                    key={item}
                    className={`flex items-baseline gap-2 text-xs font-medium ${inkPrimary}`}
                  >
                    <span className={`font-mono text-[10px] ${inkMuted}`}>0{i + 1}</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`rounded-xl border p-4 ${cardSurface}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.08em] uppercase ${inkMuted}`}>
                EXHIBITIONS &amp; ARCHIVE · 展映与履历
              </h3>
              <ul className={`mt-3 divide-y ${isDark ? 'divide-[#262C38]' : 'divide-[#EAEEF2]'}`}>
                {ZRH_STUDIO_PROFILE.highlights.map((row) => (
                  <li
                    key={row.title}
                    className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="min-w-0">
                      <span className={`font-semibold ${inkPrimary}`}>{row.title}</span>
                      <span className={`ml-2 ${inkMuted}`}>{row.venue}</span>
                    </div>
                    <span className={`font-mono text-[11px] shrink-0 tabular-nums ${inkMuted}`}>
                      {row.year}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`rounded-xl border p-4 space-y-3 ${cardSurface}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.08em] uppercase ${inkMuted}`}>
                ONLINE PORTFOLIO &amp; DEMO · 作品集在线链接
              </h3>

              <div className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 ${subtleSurface}`}>
                <div className="min-w-0">
                  <div className={`font-mono text-[10px] uppercase ${inkMuted}`}>
                    VIBE CODING 作品站（含视频内容，外网环境加载更快）
                  </div>
                  <a
                    href={ZRH_STUDIO_PROFILE.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`block truncate font-mono text-xs font-semibold underline-offset-4 hover:underline ${inkPrimary}`}
                  >
                    {ZRH_STUDIO_PROFILE.websiteUrl}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('website', ZRH_STUDIO_PROFILE.websiteUrl)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                >
                  {copiedField === 'website' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>复制网址</span>
                    </>
                  )}
                </button>
              </div>

              <div className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 ${subtleSurface}`}>
                <div className="min-w-0">
                  <div className={`font-mono text-[10px] uppercase ${inkMuted}`}>
                    CH.00 轻食小绿小程序在线成品
                  </div>
                  <a
                    href={ZRH_STUDIO_PROFILE.miniAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`block truncate font-mono text-xs font-semibold underline-offset-4 hover:underline ${inkPrimary}`}
                  >
                    {ZRH_STUDIO_PROFILE.miniAppUrl}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('miniapp', ZRH_STUDIO_PROFILE.miniAppUrl)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                >
                  {copiedField === 'miniapp' ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>复制网址</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                {ZRH_STUDIO_PROFILE.socials.map((s) => (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline ${inkPrimary}`}
                  >
                    <span>{s.label}</span>
                    <span className={`font-mono text-[11px] ${inkMuted}`}>{s.handle}</span>
                    <ArrowUpRight className="h-3 w-3 opacity-70" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </section>

            <section className={`rounded-xl border p-4 ${cardSurface}`}>
              <div className="flex items-center gap-2">
                <Mail className={`h-4 w-4 ${inkPrimary}`} aria-hidden="true" />
                <h3 className={`text-sm font-bold ${inkPrimary}`}>发送合作委托咨询</h3>
              </div>

              {submittedRecord ? (
                <div className={`mt-3 rounded-lg p-3.5 text-xs leading-relaxed ${subtleSurface}`}>
                  <p className={`font-semibold ${inkPrimary}`}>
                    已收到您的咨询留言，{submittedRecord.name}。
                  </p>
                  <p className={`mt-1 ${inkSecondary}`}>
                    项目类型：{submittedRecord.scope} · 记录时间 {submittedRecord.time}。ZRH Studio
                    将在 24 小时内通过邮件与您取得联系。
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className={`mt-3 inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-medium ${secondaryBtn}`}
                  >
                    继续填写新咨询
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitInquiry} className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="inquiry-name"
                        className={`block text-[11px] font-medium ${inkSecondary}`}
                      >
                        您的称呼
                      </label>
                      <input
                        id="inquiry-name"
                        type="text"
                        required
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="姓名 / 机构"
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-[#2E3543] bg-[#14171D] text-[#F2F4F8] focus:border-[#9CA8BC]'
                            : 'border-[#D4D9E0] bg-[#FAFBFD] text-[#14171B] focus:border-[#181B20]'
                        }`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="inquiry-email"
                        className={`block text-[11px] font-medium ${inkSecondary}`}
                      >
                        联系邮箱
                      </label>
                      <input
                        id="inquiry-email"
                        type="email"
                        required
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        placeholder="you@studio.com"
                        className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                          isDark
                            ? 'border-[#2E3543] bg-[#14171D] text-[#F2F4F8] focus:border-[#9CA8BC]'
                            : 'border-[#D4D9E0] bg-[#FAFBFD] text-[#14171B] focus:border-[#181B20]'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-scope"
                      className={`block text-[11px] font-medium ${inkSecondary}`}
                    >
                      合作方向
                    </label>
                    <select
                      id="inquiry-scope"
                      value={projectScope}
                      onChange={(e) => setProjectScope(e.target.value)}
                      className={`mt-1 w-full rounded-lg border px-3 py-2 text-xs outline-none ${
                        isDark
                          ? 'border-[#2E3543] bg-[#14171D] text-[#F2F4F8] focus:border-[#9CA8BC]'
                          : 'border-[#D4D9E0] bg-[#FAFBFD] text-[#14171B] focus:border-[#181B20]'
                      }`}
                    >
                      <option value="AIGC 小程序 / Vibe Coding 落地">AIGC 小程序 / Vibe Coding 落地</option>
                      <option value="AIGC 视频生成与 Alpha 特效">AIGC 视频生成与 Alpha 特效</option>
                      <option value="品牌 VI / B 端系统 / 电商视觉">品牌 VI / B 端系统 / 电商视觉</option>
                      <option value="活动主视觉 KV / 定制 LoRA 训练">活动主视觉 KV / 定制 LoRA 训练</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-msg"
                      className={`block text-[11px] font-medium ${inkSecondary}`}
                    >
                      项目简述
                    </label>
                    <textarea
                      id="inquiry-msg"
                      rows={3}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="请简述项目背景、预期周期或参考方向..."
                      className={`mt-1 w-full resize-none rounded-lg border px-3 py-2 text-xs outline-none ${
                        isDark
                          ? 'border-[#2E3543] bg-[#14171D] text-[#F2F4F8] focus:border-[#9CA8BC]'
                          : 'border-[#D4D9E0] bg-[#FAFBFD] text-[#14171B] focus:border-[#181B20]'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${primaryBtn}`}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>发送合作咨询</span>
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
