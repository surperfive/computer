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
    ? 'bg-[#111419]/96 text-[#F3F5F8] border-[#2C3340] backdrop-blur-md'
    : 'bg-[#EAECEF]/96 text-[#111317] border-[#C8CDD5] backdrop-blur-md';
  const cardSurface = isDark
    ? 'bg-[#161A21] border-[#2C3340]'
    : 'bg-[#F3F4F6] border-[#C8CDD5]';
  const subtleSurface = isDark
    ? 'bg-[#181D25] border-[#2C3340]'
    : 'bg-[#E2E5EA] border-[#C8CDD5]';
  const inkPrimary = isDark ? 'text-[#F3F5F8]' : 'text-[#111317]';
  const inkSecondary = isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]';
  const inkMuted = isDark ? 'text-[#7F8898]' : 'text-[#666E7C]';
  const accentInk = isDark ? 'text-[#FBBF24]' : 'text-[#D97706]';
  const borderCls = isDark ? 'border-[#2C3340]' : 'border-[#C8CDD5]';
  const hairline = isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]';
  const primaryBtn = isDark
    ? 'bg-[#F3F5F8] text-[#111317] hover:bg-[#FBBF24]'
    : 'bg-[#111317] text-white hover:bg-[#D97706]';
  const secondaryBtn = isDark
    ? 'border-[#2C3340] text-[#E5E7EB] hover:border-[#FBBF24] hover:text-[#FBBF24]'
    : 'border-[#C8CDD5] text-[#111317] hover:border-[#D97706] hover:text-[#D97706]';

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
      className={`fixed top-11 sm:top-12 lg:top-13 right-0 bottom-0 z-30 flex w-full max-w-[560px] flex-col border-l transition-colors ${panelSurface}`}
    >
      {/* Drawer Header & Frameless Editorial Tab Switcher */}
      <div className={`flex items-center justify-between gap-4 border-b px-6 pt-3.5 pb-0 ${borderCls}`}>
        <div role="tablist" aria-label="作品集栏目" className="flex items-center gap-5">
          {DRAWER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-3 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? isDark
                      ? 'border-[#FBBF24] text-[#FBBF24]'
                      : 'border-[#D97706] text-[#D97706]'
                    : `border-transparent ${inkSecondary} ${
                        isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
                      }`
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] tabular-nums">{tab.code} /</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="关闭作品集面板"
          className={`mb-2 inline-flex items-center gap-1 py-1 text-xs font-medium transition-colors ${inkSecondary} ${
            isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'
          }`}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Drawer Body */}
      <div className="flex-1 overflow-y-auto px-6 py-7">
        {activeTab === 'works' && (
          <div className="space-y-7">
            {/* Editorial Section Header */}
            <header className="space-y-2">
              <p className={`font-mono text-[10.5px] tracking-[0.1em] uppercase ${inkMuted}`}>
                01 / WORKS ARCHIVE · 20 DISKS / 40 PAGES
              </p>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={`text-2xl font-bold tracking-tight ${inkPrimary}`}>
                  作品文字与磁盘档案
                </h2>
                <span className={`font-mono text-[11px] tracking-[0.06em] uppercase ${inkSecondary}`}>
                  [ INSPECTOR ]
                </span>
              </div>
              <div className="pt-1.5">
                <div className={`h-px w-full ${hairline}`} />
              </div>
            </header>

            {/* Active / Inspected Work Monograph Plate */}
            <div className={`border ${cardSurface}`}>
              <div className="flex h-2 w-full">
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

              <div className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className={`font-mono text-[11px] tracking-[0.08em] uppercase ${inkMuted}`}>
                    {inspectedWork.slotCode} · {inspectedWork.seriesCode} // {inspectedWork.year}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-[0.07em] uppercase ${
                      activeDiskIndex === inspectedWork.diskIndex ? accentInk : inkMuted
                    }`}
                  >
                    {activeDiskIndex === inspectedWork.diskIndex && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                    )}
                    {activeDiskIndex === inspectedWork.diskIndex ? 'MOUNTED ON 3D' : 'CLICK BELOW TO MOUNT'}
                  </span>
                </div>

                <h3 className={`mt-2 text-xl font-bold tracking-tight ${inkPrimary}`}>
                  {inspectedWork.title}
                </h3>
                <p className={`mt-0.5 font-mono text-[11px] tracking-[0.07em] uppercase ${inkMuted}`}>
                  [ {inspectedWork.enTitle} ]
                </p>

                <p className={`mt-3 text-[13.5px] leading-[1.65] ${inkSecondary}`}>
                  {inspectedWork.summary}
                </p>

                <dl
                  className={`mt-3.5 grid grid-cols-2 gap-3 border-t pt-3 text-xs ${borderCls}`}
                >
                  <div>
                    <dt className={`font-mono text-[10px] uppercase tracking-[0.08em] ${inkMuted}`}>
                      TOOLS &amp; PIPELINE
                    </dt>
                    <dd className={`mt-0.5 font-medium ${inkPrimary}`}>{inspectedWork.tools}</dd>
                  </div>
                  <div>
                    <dt className={`font-mono text-[10px] uppercase tracking-[0.08em] ${inkMuted}`}>
                      DELIVERABLES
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
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold tracking-tight transition-colors whitespace-nowrap shrink-0 ${primaryBtn}`}
                  >
                    <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>装载并在屏幕查看</span>
                  </button>
                  <button
                    type="button"
                    onClick={onFocusScreen}
                    className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-medium tracking-tight transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
                  >
                    <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>对准电脑屏幕</span>
                  </button>
                  {inspectedWork.liveUrl && (
                    <a
                      href={inspectedWork.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 border px-3 py-2 text-xs font-medium tracking-tight transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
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
              <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-2 ${borderCls}`}>
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
                  {PORTFOLIO_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 py-0.5 font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? `${accentInk} font-semibold`
                            : `${inkSecondary} ${isDark ? 'hover:text-[#FBBF24]' : 'hover:text-[#D97706]'}`
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            active ? 'bg-[#F59E0B]' : isDark ? 'bg-[#4B5565]' : 'bg-[#AEB6C2]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{cat}</span>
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
                  className={`pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-1/2 ${inkMuted}`}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="SEARCH BY TITLE / DSK-01 / TOOL..."
                  aria-label="搜索作品档案"
                  className={`w-full border-b bg-transparent py-2 pr-3 pl-6 font-mono text-xs outline-none transition-colors ${
                    isDark
                      ? 'border-[#2C3340] text-[#F3F5F8] placeholder-[#6B7484] focus:border-[#FBBF24]'
                      : 'border-[#C8CDD5] text-[#111317] placeholder-[#7C8492] focus:border-[#D97706]'
                  }`}
                />
              </div>
            </div>

            {/* 20-Cartridge Archive List */}
            <div className={`divide-y border-t border-b ${borderCls} ${isDark ? 'divide-[#2C3340]' : 'divide-[#C8CDD5]'}`}>
              {filteredWorks.map((work) => {
                const isInspected = inspectedWork.diskIndex === work.diskIndex;
                const isMounted = activeDiskIndex === work.diskIndex;
                return (
                  <button
                    key={work.slotCode}
                    type="button"
                    data-work-slot={work.slotCode}
                    onClick={() => handleSelectWork(work)}
                    className={`group flex w-full items-center gap-3.5 px-3 py-3.5 text-left transition-colors ${
                      isInspected
                        ? isDark
                          ? 'bg-[#181D25]'
                          : 'bg-[#E3E6EB]'
                        : isDark
                          ? 'hover:bg-[#161A21]'
                          : 'hover:bg-[#E7EAEE]/70'
                    }`}
                  >
                    <div
                      className="flex h-9 w-2 shrink-0 flex-col border border-black/15"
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
                        <span
                          className={`truncate text-[13.5px] font-bold tracking-tight transition-colors ${
                            isMounted
                              ? accentInk
                              : `${inkPrimary} ${isDark ? 'group-hover:text-[#FBBF24]' : 'group-hover:text-[#D97706]'}`
                          }`}
                        >
                          {work.title}
                        </span>
                        <span className={`font-mono text-[11px] shrink-0 tabular-nums ${inkMuted}`}>
                          {work.slotCode}
                        </span>
                      </div>
                      <div className={`mt-1 flex items-center gap-2 font-mono text-[11px] ${inkMuted}`}>
                        <span>{work.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{work.clientOrVenue}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{work.year}</span>
                      </div>
                    </div>

                    {isMounted && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${accentInk}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
                        MOUNTED
                      </span>
                    )}
                  </button>
                );
              })}

              {filteredWorks.length === 0 && (
                <div className={`px-4 py-8 text-center font-mono text-xs ${inkMuted}`}>
                  [ NO MATCHING ARCHIVES FOUND ]
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'curate' && (
          <div className="space-y-6">
            <header className="space-y-2">
              <p className={`font-mono text-[10.5px] tracking-[0.1em] uppercase ${inkMuted}`}>
                02 / CURATED SELECTION · {featuredWorks.length} FLAGSHIP WORKS
              </p>
              <h2 className={`text-2xl font-bold tracking-tight ${inkPrimary}`}>
                精选专题与代表作
              </h2>
              <p className={`text-[13px] leading-[1.65] ${inkSecondary}`}>
                {ZRH_STUDIO_PROFILE.statement}
              </p>
              <div className="pt-2">
                <div className={`h-px w-full ${hairline}`} />
              </div>
            </header>

            <div className="space-y-5">
              {featuredWorks.map((work, idx) => {
                const isMounted = activeDiskIndex === work.diskIndex;
                return (
                  <article
                    key={work.slotCode}
                    className={`border transition-colors ${cardSurface}`}
                  >
                    <div className="relative aspect-[1123/795] w-full overflow-hidden bg-[#111214]">
                      <img
                        src={work.previewImage}
                        alt={`${work.title} 精选原页预览`}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>

                    <div className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`font-mono text-[10.5px] font-semibold tracking-[0.09em] uppercase ${accentInk}`}>
                          FEATURED 0{idx + 1} // {work.slotCode} · {work.seriesCode}
                        </span>
                        <span className={`font-mono text-[10.5px] tracking-[0.06em] uppercase ${inkMuted}`}>
                          {work.year}
                        </span>
                      </div>

                      <h3 className={`mt-1.5 text-lg font-bold tracking-tight ${inkPrimary}`}>
                        {work.title}
                      </h3>
                      <p className={`mt-0.5 font-mono text-[11px] tracking-[0.06em] uppercase ${inkMuted}`}>
                        [ {work.enTitle} · {work.clientOrVenue} ]
                      </p>
                      <p className={`mt-2.5 text-[13.5px] leading-[1.65] ${inkSecondary}`}>
                        {work.summary}
                      </p>
                      <div
                        className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3.5 ${borderCls}`}
                      >
                        <span className={`font-mono text-[11px] ${inkMuted}`}>{work.tools}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onMountWorkDisk(work.diskIndex, true)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                            className={`inline-flex items-center gap-1 border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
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
          <div className="space-y-7">
            <section className="space-y-2.5">
              <p className={`font-mono text-[10.5px] tracking-[0.1em] uppercase ${inkMuted}`}>
                03 / CONTACT &amp; STUDIO PROFILE · {ZRH_STUDIO_PROFILE.cities}
              </p>
              <h2 className={`text-2xl font-bold tracking-tight ${inkPrimary}`}>
                {ZRH_STUDIO_PROFILE.brandName} — 关于创作者
              </h2>
              <p className={`font-mono text-[11px] tracking-[0.07em] uppercase ${accentInk}`}>
                [ BUSINESS INQUIRIES &amp; COLLABORATIONS ]
              </p>
              <div className="pt-1.5">
                <div className={`h-px w-full ${hairline}`} />
              </div>
              <p className={`pt-2.5 text-[13.5px] leading-[1.7] ${inkSecondary}`}>
                {ZRH_STUDIO_PROFILE.bio}
              </p>
            </section>

            <section className={`border-t pt-5 ${borderCls}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.09em] uppercase ${inkMuted}`}>
                CORE DISCIPLINES // 专业方向
              </h3>
              <ul className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {ZRH_STUDIO_PROFILE.disciplines.map((item, i) => (
                  <li
                    key={item}
                    className={`flex items-baseline gap-2 text-[13px] font-medium ${inkPrimary}`}
                  >
                    <span className={`font-mono text-[11px] tabular-nums ${accentInk}`}>
                      0{i + 1} /
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`border-t pt-5 ${borderCls}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.09em] uppercase ${inkMuted}`}>
                EXHIBITIONS &amp; ARCHIVE // 展映与履历
              </h3>
              <ul className={`mt-3.5 divide-y ${isDark ? 'divide-[#2C3340]' : 'divide-[#C8CDD5]'}`}>
                {ZRH_STUDIO_PROFILE.highlights.map((row) => (
                  <li
                    key={row.title}
                    className="flex items-baseline justify-between gap-3 py-3 first:pt-0 last:pb-0 text-[13px]"
                  >
                    <div className="min-w-0">
                      <span className={`font-bold ${inkPrimary}`}>{row.title}</span>
                      <span className={`ml-2 text-xs ${inkMuted}`}>{row.venue}</span>
                    </div>
                    <span className={`font-mono text-[11px] shrink-0 tabular-nums ${inkMuted}`}>
                      {row.year}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className={`border-t pt-5 space-y-3.5 ${borderCls}`}>
              <h3 className={`font-mono text-[11px] font-semibold tracking-[0.09em] uppercase ${inkMuted}`}>
                ONLINE PORTFOLIO &amp; DEMO // 作品集在线链接
              </h3>

              <div className={`flex items-center justify-between gap-3 border px-3.5 py-2.5 ${subtleSurface}`}>
                <div className="min-w-0">
                  <div className={`font-mono text-[10px] uppercase tracking-[0.06em] ${inkMuted}`}>
                    VIBE CODING 作品站（含视频内容，外网环境加载更快）
                  </div>
                  <a
                    href={ZRH_STUDIO_PROFILE.websiteUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`mt-0.5 block truncate font-mono text-xs font-semibold underline-offset-4 hover:underline ${inkPrimary}`}
                  >
                    {ZRH_STUDIO_PROFILE.websiteUrl}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('website', ZRH_STUDIO_PROFILE.websiteUrl)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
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

              <div className={`flex items-center justify-between gap-3 border px-3.5 py-2.5 ${subtleSurface}`}>
                <div className="min-w-0">
                  <div className={`font-mono text-[10px] uppercase tracking-[0.06em] ${inkMuted}`}>
                    CH.00 AI小程序在线成品
                  </div>
                  <a
                    href={ZRH_STUDIO_PROFILE.miniAppUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`mt-0.5 block truncate font-mono text-xs font-semibold underline-offset-4 hover:underline ${inkPrimary}`}
                  >
                    {ZRH_STUDIO_PROFILE.miniAppUrl}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('miniapp', ZRH_STUDIO_PROFILE.miniAppUrl)}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${secondaryBtn}`}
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

            <section className={`border-t pt-4 ${borderCls}`}>
              <div className="flex items-center gap-2">
                <Mail className={`h-4 w-4 ${accentInk}`} aria-hidden="true" />
                <h3 className={`text-sm font-bold tracking-tight ${inkPrimary}`}>发送合作委托咨询</h3>
                <span className={`font-mono text-[10.5px] uppercase tracking-[0.07em] ${inkMuted}`}>
                  // INQUIRY
                </span>
              </div>

              {submittedRecord ? (
                <div className={`mt-3 border p-4 text-xs leading-relaxed ${subtleSurface}`}>
                  <p className={`font-bold ${inkPrimary}`}>
                    已收到您的咨询留言，{submittedRecord.name}。
                  </p>
                  <p className={`mt-1 ${inkSecondary}`}>
                    项目类型：{submittedRecord.scope} · 记录时间 {submittedRecord.time}。ZRH Studio
                    将在 24 小时内通过邮件与您取得联系。
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedRecord(null)}
                    className={`mt-3 inline-flex items-center border px-3 py-1.5 text-xs font-medium ${secondaryBtn}`}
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
                        className={`block font-mono text-[10.5px] uppercase tracking-[0.06em] ${inkSecondary}`}
                      >
                        您的称呼 / NAME
                      </label>
                      <input
                        id="inquiry-name"
                        type="text"
                        required
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                        placeholder="姓名 / 机构"
                        className={`mt-1 w-full border px-3 py-2 text-xs outline-none transition-colors ${
                          isDark
                            ? 'border-[#2C3340] bg-[#161A21] text-[#F3F5F8] placeholder-[#6B7484] focus:border-[#FBBF24]'
                            : 'border-[#C8CDD5] bg-[#F3F4F6] text-[#111317] placeholder-[#7C8492] focus:border-[#D97706]'
                        }`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="inquiry-email"
                        className={`block font-mono text-[10.5px] uppercase tracking-[0.06em] ${inkSecondary}`}
                      >
                        联系邮箱 / EMAIL
                      </label>
                      <input
                        id="inquiry-email"
                        type="email"
                        required
                        value={senderEmail}
                        onChange={(e) => setSenderEmail(e.target.value)}
                        placeholder="you@studio.com"
                        className={`mt-1 w-full border px-3 py-2 text-xs outline-none transition-colors ${
                          isDark
                            ? 'border-[#2C3340] bg-[#161A21] text-[#F3F5F8] placeholder-[#6B7484] focus:border-[#FBBF24]'
                            : 'border-[#C8CDD5] bg-[#F3F4F6] text-[#111317] placeholder-[#7C8492] focus:border-[#D97706]'
                        }`}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="inquiry-scope"
                      className={`block font-mono text-[10.5px] uppercase tracking-[0.06em] ${inkSecondary}`}
                    >
                      合作方向 / SCOPE
                    </label>
                    <select
                      id="inquiry-scope"
                      value={projectScope}
                      onChange={(e) => setProjectScope(e.target.value)}
                      className={`mt-1 w-full border px-3 py-2 text-xs outline-none transition-colors ${
                        isDark
                          ? 'border-[#2C3340] bg-[#161A21] text-[#F3F5F8] focus:border-[#FBBF24]'
                          : 'border-[#C8CDD5] bg-[#F3F4F6] text-[#111317] focus:border-[#D97706]'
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
                      className={`block font-mono text-[10.5px] uppercase tracking-[0.06em] ${inkSecondary}`}
                    >
                      项目简述 / BRIEF
                    </label>
                    <textarea
                      id="inquiry-msg"
                      rows={3}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="请简述项目背景、预期周期或参考方向..."
                      className={`mt-1 w-full resize-none border px-3 py-2 text-xs outline-none transition-colors ${
                        isDark
                          ? 'border-[#2C3340] bg-[#161A21] text-[#F3F5F8] placeholder-[#6B7484] focus:border-[#FBBF24]'
                          : 'border-[#C8CDD5] bg-[#F3F4F6] text-[#111317] placeholder-[#7C8492] focus:border-[#D97706]'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    className={`inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold tracking-tight transition-colors ${primaryBtn}`}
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
