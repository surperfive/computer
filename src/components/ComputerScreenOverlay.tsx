import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DISK_CARTRIDGES, ViewportLayoutMode } from '../model/dimensions';
import { PORTFOLIO_WORKS } from '../model/portfolioWorks';
import { CrtScreenProjection } from './WorkstationViewport';

export type ComputerScreenMode = 'hidden' | 'crt' | 'fullscreen';

export interface ComputerScreenOverlayProps {
  mode: ComputerScreenMode;
  crtRect: CrtScreenProjection | null;
  preloadReady: boolean;
  isDark?: boolean;
  layoutMode?: ViewportLayoutMode;
  activeDiskIndex: number | null;
  targetPageNumber: number | null;
  pageTrigger: number;
  onCurrentPageChange?: (pageNumber: number) => void;
  onRequestFullscreen?: () => void;
  onCloseFullscreen: () => void;
}

const PORTFOLIO_HTML_URL = '/assets/portfolio-viewer/index.html';
const INNER_CRT_SCROLLBAR_STYLE_ID = 'zrh-inner-crt-scrollbar';
const HIDE_SCROLLBAR_CSS = `
  html, body {
    overflow: hidden !important;
    overscroll-behavior: none !important;
  }
  html, body, * {
    scrollbar-width: none !important;
    -ms-overflow-style: none !important;
  }
  html::-webkit-scrollbar,
  body::-webkit-scrollbar,
  *::-webkit-scrollbar {
    display: none !important;
    width: 0 !important;
    height: 0 !important;
    background: transparent !important;
  }
`;

export function ComputerScreenOverlay({
  mode,
  crtRect,
  preloadReady,
  isDark = false,
  layoutMode = 'split',
  activeDiskIndex,
  targetPageNumber,
  pageTrigger,
  onCurrentPageChange,
  onRequestFullscreen,
  onCloseFullscreen,
}: ComputerScreenOverlayProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);
  const stageObserverRef = useRef<MutationObserver | null>(null);
  const boundInnerFramesRef = useRef<WeakSet<HTMLIFrameElement>>(new WeakSet());
  const boundWheelDocsRef = useRef<WeakSet<Document>>(new WeakSet());
  const wheelCleanupRef = useRef<(() => void)[]>([]);
  const restoreScrollInFullscreenRef = useRef(false);
  const pendingPageRef = useRef<number | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const onCurrentPageChangeRef = useRef(onCurrentPageChange);
  onCurrentPageChangeRef.current = onCurrentPageChange;

  const [shouldMount, setShouldMount] = useState(mode !== 'hidden');
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const activeWork = activeDiskIndex !== null ? PORTFOLIO_WORKS[activeDiskIndex] ?? null : null;
  const activeCartridge =
    activeDiskIndex !== null ? DISK_CARTRIDGES[activeDiskIndex] ?? null : null;

  // Mount once immediately when opened, or gently preload shortly after WebGL boots
  useEffect(() => {
    if (shouldMount) return;
    if (mode !== 'hidden') {
      setShouldMount(true);
      return;
    }
    if (!preloadReady) return;
    const timer = window.setTimeout(() => setShouldMount(true), 360);
    return () => window.clearTimeout(timer);
  }, [mode, preloadReady, shouldMount]);

  const navigateIframeToPage = useCallback((pageNum: number) => {
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentWindow) return;
    const clamped = Math.max(1, Math.min(42, Math.floor(pageNum)));
    try {
      const doc = iframe.contentDocument;
      doc?.getElementById('jump')?.classList.remove('on');
    } catch {
      // Ignore if document is not ready
    }
    // quan_e65eb174.html postMessage handler computes target index as (d.p + 1)
    iframe.contentWindow.postMessage({ zrh: 'goto', p: clamped - 2 }, '*');
  }, []);

  // Queue or immediately apply external page navigation requests (disk click / page buttons)
  useEffect(() => {
    if (pageTrigger === 0 || targetPageNumber === null) return;
    pendingPageRef.current = targetPageNumber;
    if (iframeLoaded) {
      navigateIframeToPage(targetPageNumber);
    }
  }, [targetPageNumber, pageTrigger, iframeLoaded, navigateIframeToPage]);

  // Pause/resume embedded videos inside the HTML portfolio when CRT is hidden or powered off
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !iframeLoaded) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const innerFrames = doc.querySelectorAll('iframe');
      innerFrames.forEach((inner) => {
        try {
          const innerDoc = inner.contentDocument;
          if (!innerDoc) return;
          const videos = innerDoc.querySelectorAll('video');
          videos.forEach((v) => {
            if (mode === 'hidden') {
              v.pause();
            } else if (v.autoplay && v.paused) {
              v.play().catch(() => {});
            }
          });
        } catch {
          // Ignore cross-frame access issues
        }
      });
    } catch {
      // Ignore
    }
  }, [mode, iframeLoaded]);

  const blockCrtWheelScroll = useCallback((e: WheelEvent) => {
    if (modeRef.current !== 'crt') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    e.stopPropagation();

    // Forward wheel zoom smoothly to the 3D WebGL canvas instead of scrolling inside the CRT
    if (!e.ctrlKey && !e.metaKey) {
      try {
        const canvas = document.querySelector('canvas');
        if (canvas) {
          const iframeRect = iframeRef.current?.getBoundingClientRect();
          const isFromIframe = e.view !== window;
          const clientX =
            isFromIframe && iframeRect ? iframeRect.left + e.clientX : e.clientX;
          const clientY =
            isFromIframe && iframeRect ? iframeRect.top + e.clientY : e.clientY;
          canvas.dispatchEvent(
            new WheelEvent('wheel', {
              deltaX: e.deltaX,
              deltaY: e.deltaY,
              deltaZ: e.deltaZ,
              deltaMode: e.deltaMode,
              clientX,
              clientY,
              bubbles: true,
              cancelable: true,
            }),
          );
        }
      } catch {
        // Ignore synthetic event errors
      }
    }
  }, []);

  const bindDocWheelGuard = useCallback(
    (targetDoc: Document | null | undefined) => {
      if (!targetDoc || boundWheelDocsRef.current.has(targetDoc)) return;
      boundWheelDocsRef.current.add(targetDoc);

      const targetWin = targetDoc.defaultView;
      const blockMiddleAutoscroll = (ev: MouseEvent) => {
        if (ev.button !== 1) return;
        if (modeRef.current !== 'crt' && modeRef.current !== 'fullscreen') return;
        const target = ev.target as Element | null;
        if (target?.closest?.('a[href]')) return;
        ev.preventDefault();
        ev.stopPropagation();
      };

      targetDoc.addEventListener('wheel', blockCrtWheelScroll, { passive: false, capture: true });
      targetWin?.addEventListener('wheel', blockCrtWheelScroll, { passive: false, capture: true });
      targetDoc.addEventListener('mousedown', blockMiddleAutoscroll, { capture: true });
      targetDoc.addEventListener('auxclick', blockMiddleAutoscroll, { capture: true });

      wheelCleanupRef.current.push(() => {
        targetDoc.removeEventListener('wheel', blockCrtWheelScroll, true);
        targetWin?.removeEventListener('wheel', blockCrtWheelScroll, true);
        targetDoc.removeEventListener('mousedown', blockMiddleAutoscroll, true);
        targetDoc.removeEventListener('auxclick', blockMiddleAutoscroll, true);
      });
    },
    [blockCrtWheelScroll],
  );

  const applyInnerScrollbarStyle = useCallback((inner: HTMLIFrameElement, hide: boolean) => {
    try {
      const innerDoc = inner.contentDocument;
      if (!innerDoc) return;
      const existing = innerDoc.getElementById(INNER_CRT_SCROLLBAR_STYLE_ID);
      if (hide) {
        if (existing) {
          if (existing.textContent !== HIDE_SCROLLBAR_CSS) {
            existing.textContent = HIDE_SCROLLBAR_CSS;
          }
        } else {
          const styleEl = innerDoc.createElement('style');
          styleEl.id = INNER_CRT_SCROLLBAR_STYLE_ID;
          styleEl.textContent = HIDE_SCROLLBAR_CSS;
          (innerDoc.head ?? innerDoc.documentElement)?.appendChild(styleEl);
        }
      } else if (existing) {
        existing.remove();
      }
    } catch {
      // Ignore cross-frame or uninitialized document access
    }
  }, []);

  const syncInnerIframeScrollbars = useCallback(
    (doc: Document, hide: boolean) => {
      const hasActiveContent = (frame: HTMLIFrameElement) => {
        const src = frame.getAttribute('src');
        const srcdoc = frame.getAttribute('srcdoc');
        return Boolean((src && src !== 'about:blank') || srcdoc);
      };
      const innerFrames = doc.querySelectorAll('iframe');
      innerFrames.forEach((inner) => {
        if (!boundInnerFramesRef.current.has(inner)) {
          boundInnerFramesRef.current.add(inner);
          inner.addEventListener('load', () => {
            if (!hasActiveContent(inner)) return;
            applyInnerScrollbarStyle(inner, modeRef.current === 'crt');
            try {
              bindDocWheelGuard(inner.contentDocument);
            } catch {
              // Ignore
            }
          });
        }
        if (!hasActiveContent(inner)) return;
        applyInnerScrollbarStyle(inner, hide);
        try {
          bindDocWheelGuard(inner.contentDocument);
        } catch {
          // Ignore
        }
      });
    },
    [applyInnerScrollbarStyle, bindDocWheelGuard],
  );

  // Inject mode-specific CSS override into the viewer shell (never alters internal iframe#fr / #scroller iframe artwork)
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !iframeLoaded) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc?.head) return;
      const crtStyleId = 'zrh-crt-override';
      const fullscreenStyleId = 'zrh-fullscreen-override';
      const existingCrt = doc.getElementById(crtStyleId);
      const existingFullscreen = doc.getElementById(fullscreenStyleId);

      if (mode === 'crt') {
        if (existingFullscreen) existingFullscreen.remove();
        // Keep the 3D CRT monitor strictly in single-page mode (never a vertically scrolling strip)
        const stageEl = doc.getElementById('stage');
        if (stageEl?.classList.contains('scroll')) {
          restoreScrollInFullscreenRef.current = true;
          (doc.getElementById('modebtn') as HTMLButtonElement | null)?.click();
        }
        const css = `
          :root {
            --bar-h: 0px !important;
            --edge: 0px !important;
            --bar-total: 0px !important;
          }
          html, body, #stage, #stage.scroll, #scroller, #jump {
            background: #111 !important;
            overflow: hidden !important;
            overscroll-behavior: none !important;
          }
          ${HIDE_SCROLLBAR_CSS}
          #bar, #rotate {
            display: none !important;
          }
          #stage, .zone, #jump {
            bottom: 0 !important;
          }
          #pager > iframe#fr {
            width: 100% !important;
            height: 100% !important;
            max-width: none !important;
            max-height: none !important;
            border: 0 !important;
            box-shadow: none !important;
            background: #111 !important;
            transform-origin: center center !important;
            animation: zrhCrtMildJitter 1.7s ease-in-out infinite !important;
          }
          @keyframes zrhCrtMildJitter {
            0%, 100% {
              transform: translate3d(0px, 0px, 0);
              filter: brightness(1.022) contrast(1.025) drop-shadow(0 0 3.5px rgba(255, 215, 162, 0.12));
            }
            16% {
              transform: translate3d(0.28px, -0.10px, 0);
              filter: brightness(1.004) contrast(1.02) drop-shadow(0 0 2.6px rgba(255, 215, 162, 0.09));
            }
            34% {
              transform: translate3d(-0.22px, 0.18px, 0);
              filter: brightness(1.036) contrast(1.03) drop-shadow(0 0 4.5px rgba(255, 215, 162, 0.15));
            }
            52% {
              transform: translate3d(0.18px, 0.12px, 0);
              filter: brightness(0.994) contrast(1.018) drop-shadow(0 0 2.4px rgba(255, 215, 162, 0.08));
            }
            71% {
              transform: translate3d(-0.20px, -0.15px, 0);
              filter: brightness(1.028) contrast(1.025) drop-shadow(0 0 3.8px rgba(255, 215, 162, 0.13));
            }
            84% {
              transform: translate3d(0.42px, 0px, 0);
              filter: brightness(1.032) contrast(1.028) drop-shadow(0 0 4px rgba(255, 215, 162, 0.14));
            }
            91% {
              transform: translate3d(-0.12px, 0.08px, 0);
              filter: brightness(1.008) contrast(1.02) drop-shadow(0 0 3px rgba(255, 215, 162, 0.10));
            }
          }
          @media (prefers-reduced-motion: reduce) {
            #pager > iframe#fr {
              animation: none !important;
              transform: none !important;
            }
          }
          #stage.scroll #scroller {
            padding: 0 !important;
          }
          #scroller iframe {
            box-shadow: none !important;
          }
        `;
        if (existingCrt) {
          if (existingCrt.textContent !== css) existingCrt.textContent = css;
        } else {
          const styleEl = doc.createElement('style');
          styleEl.id = crtStyleId;
          styleEl.textContent = css;
          doc.head.appendChild(styleEl);
        }
      } else if (mode === 'fullscreen') {
        if (existingCrt) existingCrt.remove();
        if (restoreScrollInFullscreenRef.current) {
          restoreScrollInFullscreenRef.current = false;
          const stageEl = doc.getElementById('stage');
          if (stageEl && !stageEl.classList.contains('scroll')) {
            (doc.getElementById('modebtn') as HTMLButtonElement | null)?.click();
          }
        }
        const bgCanvas = isDark ? '#0E1116' : '#EAECEF';
        const bgBar = isDark ? 'rgba(17, 20, 25, 0.96)' : 'rgba(234, 236, 239, 0.96)';
        const bgControl = isDark ? '#161A21' : '#F4F5F7';
        const bgControlHover = isDark ? '#1C212B' : '#FFFFFF';
        const bgJump = isDark ? 'rgba(14, 17, 22, 0.97)' : 'rgba(234, 236, 239, 0.97)';
        const borderLine = isDark ? '#2C3340' : '#C8CDD5';
        const inkPrimary = isDark ? '#F3F5F8' : '#111317';
        const inkSecondary = isDark ? '#A2AAB8' : '#4E5562';
        const inkMuted = isDark ? '#7F8898' : '#666E7C';
        const dividerInk = isDark ? '#4B5565' : '#AEB6C2';
        const accent = isDark ? '#FBBF24' : '#D97706';
        const accentSoftBg = isDark ? 'rgba(251, 191, 36, 0.08)' : 'rgba(217, 119, 6, 0.08)';
        const accentHotspotBg = isDark ? 'rgba(251, 191, 36, 0.12)' : 'rgba(217, 119, 6, 0.12)';
        const accentHotspotRing = isDark ? 'rgba(251, 191, 36, 0.55)' : 'rgba(217, 119, 6, 0.55)';
        const plateShadow = isDark
          ? '0 0 0 1px #2C3340, 0 24px 58px rgba(0, 0, 0, 0.58)'
          : '0 0 0 1px #C8CDD5, 0 22px 54px rgba(17, 19, 23, 0.14)';
        const scrollPlateShadow = isDark
          ? '0 0 0 1px #2C3340, 0 14px 36px rgba(0, 0, 0, 0.45)'
          : '0 0 0 1px #C8CDD5, 0 14px 36px rgba(17, 19, 23, 0.12)';

        const fullscreenCss = `
          :root {
            --bar-h: 68px !important;
            --edge: 28px !important;
          }
          @media (max-width: 900px) {
            :root {
              --bar-h: 62px !important;
              --edge: 16px !important;
            }
          }
          @media (max-width: 600px) {
            :root {
              --bar-h: 58px !important;
              --edge: 10px !important;
            }
          }
          html, body, #stage {
            background: ${bgCanvas} !important;
            color: ${inkPrimary} !important;
            font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
          }
          #pager > iframe#fr {
            box-shadow: ${plateShadow} !important;
          }
          #bar {
            background: ${bgBar} !important;
            border-top: 1px solid ${borderLine} !important;
            padding-left: 28px !important;
            padding-right: 28px !important;
          }
          .side.right {
            gap: 16px !important;
          }
          @media (max-width: 600px) {
            #bar {
              padding-left: 14px !important;
              padding-right: 14px !important;
            }
            .side.right {
              gap: 10px !important;
            }
          }
          #ttl {
            color: ${inkPrimary} !important;
            font-size: 14.5px !important;
            font-weight: 700 !important;
            letter-spacing: -0.01em !important;
          }
          #brand {
            font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            color: ${inkMuted} !important;
            font-size: 12px !important;
            font-weight: 600 !important;
            letter-spacing: 0.12em !important;
          }
          #hint {
            font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            color: ${inkSecondary} !important;
            font-size: 13.5px !important;
            font-weight: 500 !important;
            letter-spacing: 0.05em !important;
          }
          .center {
            gap: 14px !important;
          }
          .nav {
            width: 42px !important;
            height: 40px !important;
            border-radius: 0 !important;
            background: ${bgControl} !important;
            border: 1px solid ${borderLine} !important;
            color: ${inkPrimary} !important;
            font-size: 22px !important;
            line-height: 1 !important;
            transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease !important;
          }
          .nav:not([disabled]):hover {
            border-color: ${accent} !important;
            color: ${accent} !important;
            background: ${bgControlHover} !important;
          }
          .nav[disabled] {
            opacity: 0.32 !important;
            border-color: ${borderLine} !important;
            color: ${inkMuted} !important;
          }
          #idx {
            font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            font-variant-numeric: tabular-nums !important;
            min-width: 90px !important;
            gap: 6px !important;
            letter-spacing: 0.04em !important;
          }
          #cur {
            color: ${accent} !important;
            font-size: 19px !important;
            font-weight: 600 !important;
          }
          #idx i {
            color: ${dividerInk} !important;
            font-size: 13.5px !important;
          }
          #tot {
            color: ${inkMuted} !important;
            font-size: 14.5px !important;
            font-weight: 500 !important;
          }
          #modebtn, #tocbtn {
            height: 42px !important;
            padding: 0 20px !important;
            gap: 8px !important;
            border-radius: 0 !important;
            background: ${bgControl} !important;
            border: 1px solid ${borderLine} !important;
            color: ${inkPrimary} !important;
            font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif !important;
            font-size: 14.5px !important;
            font-weight: 600 !important;
            letter-spacing: 0.03em !important;
            transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease !important;
          }
          #modebtn .ico {
            font-size: 16px !important;
            line-height: 1 !important;
          }
          @media (max-width: 600px) {
            #modebtn, #tocbtn {
              height: 36px !important;
              padding: 0 13px !important;
              font-size: 13px !important;
            }
          }
          #modebtn:hover, #tocbtn:hover {
            border-color: ${accent} !important;
            color: ${accent} !important;
            background: ${bgControlHover} !important;
          }
          #jump {
            background: ${bgJump} !important;
            backdrop-filter: blur(10px) !important;
          }
          #jumpgrid {
            gap: 10px !important;
          }
          .cell {
            border-radius: 0 !important;
            border: 1px solid ${borderLine} !important;
            background: ${bgControl} !important;
            color: ${inkSecondary} !important;
            padding: 14px 14px !important;
            font-size: 12.5px !important;
            font-weight: 500 !important;
            letter-spacing: -0.01em !important;
            transition: border-color 150ms ease, color 150ms ease, background-color 150ms ease !important;
          }
          .cell b {
            font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            font-variant-numeric: tabular-nums !important;
            color: ${inkMuted} !important;
            font-size: 11.5px !important;
            font-weight: 600 !important;
            letter-spacing: 0.06em !important;
            margin-bottom: 6px !important;
          }
          .cell:hover {
            border-color: ${accent} !important;
            color: ${inkPrimary} !important;
            background: ${bgControlHover} !important;
          }
          .cell:hover b {
            color: ${accent} !important;
          }
          .cell.on {
            border-color: ${accent} !important;
            background: ${accentSoftBg} !important;
            color: ${inkPrimary} !important;
            font-weight: 600 !important;
          }
          .cell.on b {
            color: ${accent} !important;
          }
          .pglabel {
            color: ${inkSecondary} !important;
            font-size: 12px !important;
            font-weight: 500 !important;
            letter-spacing: 0.02em !important;
          }
          .pglabel b {
            font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;
            font-variant-numeric: tabular-nums !important;
            color: ${accent} !important;
            font-size: 12px !important;
          }
          #scroller iframe {
            box-shadow: ${scrollPlateShadow} !important;
          }
          #boot {
            background: ${bgCanvas} !important;
          }
          #boot::before {
            background: none !important;
            box-shadow: inset 0 0 0 1px ${borderLine} !important;
          }
          #boot .btxt {
            color: ${inkPrimary} !important;
            text-shadow: none !important;
          }
          #boot .bline {
            background: linear-gradient(90deg, transparent 0%, ${accent} 50%, transparent 100%) !important;
          }
          @media (hover: hover) and (pointer: fine) {
            #urllink:hover, #urllink:focus-visible {
              background: ${accentHotspotBg} !important;
              box-shadow: inset 0 0 0 1px ${accentHotspotRing} !important;
            }
          }
        `;
        if (existingFullscreen) {
          if (existingFullscreen.textContent !== fullscreenCss) {
            existingFullscreen.textContent = fullscreenCss;
          }
        } else {
          const styleEl = doc.createElement('style');
          styleEl.id = fullscreenStyleId;
          styleEl.textContent = fullscreenCss;
          doc.head.appendChild(styleEl);
        }
      } else {
        if (existingCrt) existingCrt.remove();
        if (existingFullscreen) existingFullscreen.remove();
      }
      bindDocWheelGuard(doc);
      syncInnerIframeScrollbars(doc, mode === 'crt');
      iframe.contentWindow?.dispatchEvent(new Event('resize'));
    } catch {
      // Ignore if document is not ready
    }
  }, [mode, iframeLoaded, isDark, bindDocWheelGuard, syncInnerIframeScrollbars]);

  // ESC closes fullscreen; forward Left/Right arrows while CRT or fullscreen is active
  useEffect(() => {
    if (mode !== 'fullscreen' && mode !== 'crt') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (mode === 'fullscreen' && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseFullscreen();
      } else if (
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const iframe = iframeRef.current;
        const win = iframe?.contentWindow;
        if (!win) return;
        const btnId = e.key === 'ArrowLeft' ? 'prev' : 'next';
        const btn = iframe.contentDocument?.getElementById(btnId) as HTMLButtonElement | null;
        if (btn && !btn.disabled) {
          e.preventDefault();
          e.stopPropagation();
          btn.click();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [mode, onCloseFullscreen]);

  // Prevent wheel events on the CRT stage wrapper from scrolling embedded content and forward to 3D canvas
  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el) return;
    el.addEventListener('wheel', blockCrtWheelScroll, { passive: false, capture: true });
    return () => el.removeEventListener('wheel', blockCrtWheelScroll, true);
  }, [shouldMount, blockCrtWheelScroll]);

  const handleIframeLoad = useCallback(() => {
    setIframeLoaded(true);
    const iframe = iframeRef.current;
    if (!iframe) return;

    observerRef.current?.disconnect();
    observerRef.current = null;
    stageObserverRef.current?.disconnect();
    stageObserverRef.current = null;
    wheelCleanupRef.current.forEach((fn) => fn());
    wheelCleanupRef.current = [];
    boundWheelDocsRef.current = new WeakSet();

    try {
      const doc = iframe.contentDocument;
      if (doc) {
        bindDocWheelGuard(doc);
      }
      const curEl = doc?.getElementById('cur');
      if (curEl) {
        const emitCur = () => {
          const parsed = parseInt((curEl.textContent || '').trim(), 10);
          if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 42) {
            onCurrentPageChangeRef.current?.(parsed);
          }
          if (doc) {
            syncInnerIframeScrollbars(doc, modeRef.current === 'crt');
          }
        };
        const obs = new MutationObserver(emitCur);
        obs.observe(curEl, { childList: true, characterData: true, subtree: true });
        observerRef.current = obs;
      }

      if (doc) {
        const stageRoot = doc.getElementById('stage') ?? doc.body;
        if (stageRoot) {
          const stageObs = new MutationObserver(() => {
            syncInnerIframeScrollbars(doc, modeRef.current === 'crt');
          });
          stageObs.observe(stageRoot, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['src', 'srcdoc'],
          });
          stageObserverRef.current = stageObs;
        }
        syncInnerIframeScrollbars(doc, modeRef.current === 'crt');
      }
    } catch {
      // Ignore
    }

    if (pendingPageRef.current !== null) {
      const pending = pendingPageRef.current;
      window.setTimeout(() => {
        navigateIframeToPage(pending);
      }, 60);
    }
  }, [bindDocWheelGuard, navigateIframeToPage, syncInnerIframeScrollbars]);

  // Recover immediately if the iframe finished loading from cache before onLoad fired
  useEffect(() => {
    if (!shouldMount || iframeLoaded) return;
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (doc && doc.readyState === 'complete' && doc.getElementById('stage')) {
        handleIframeLoad();
      }
    } catch {
      // Ignore cross-origin or unready document
    }
  }, [shouldMount, iframeLoaded, handleIframeLoad]);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      stageObserverRef.current?.disconnect();
      wheelCleanupRef.current.forEach((fn) => fn());
      wheelCleanupRef.current = [];
    };
  }, []);

  if (!shouldMount) return null;

  const isCrt = mode === 'crt' && crtRect !== null && crtRect.visible;
  const isFullscreen = mode === 'fullscreen';
  const isVisible = isCrt || isFullscreen;

  const crtRadius = isCrt && crtRect ? Math.max(16, Math.round(crtRect.width * 0.048)) : 0;

  const titleSplitIdx = activeCartridge ? activeCartridge.title.indexOf(' · ') : -1;
  const cartridgePrimaryTitle = activeCartridge
    ? titleSplitIdx >= 0
      ? activeCartridge.title.slice(0, titleSplitIdx)
      : activeCartridge.title
    : '';
  const cartridgeSecondaryTitle =
    activeCartridge && titleSplitIdx >= 0 ? activeCartridge.title.slice(titleSplitIdx) : '';

  // Keep the single iframe DOM node mounted in a stable container across hidden / crt / fullscreen
  const stageClassName = isFullscreen
    ? `fixed top-12 sm:top-14 right-0 bottom-0 left-0 z-55 overflow-hidden opacity-100 visible pointer-events-auto transition-opacity duration-200 ${
        isDark ? 'bg-[#0E1116]' : 'bg-[#EAECEF]'
      }`
    : isCrt
      ? 'fixed z-15 overflow-hidden bg-[#111] opacity-100 visible pointer-events-auto transition-opacity duration-200'
      : 'fixed top-0 left-0 -z-20 h-[680px] w-[960px] overflow-hidden bg-[#111] opacity-0 invisible pointer-events-none';

  const stageDynamicStyle: React.CSSProperties | undefined =
    isCrt && crtRect
      ? {
          left: `${crtRect.left}px`,
          top: `${crtRect.top}px`,
          width: `${crtRect.width}px`,
          height: `${crtRect.height}px`,
          borderRadius: `${crtRadius}px`,
          boxShadow:
            '0 0 22px rgba(242, 165, 92, 0.08), 0 0 8px rgba(255, 226, 188, 0.05)',
        }
      : undefined;

  // Position the fullscreen CTA beside the upper-right CRT monitor bezel (red-circled zone)
  const crtFullscreenTriggerLayout = (() => {
    if (!isCrt || !crtRect || !onRequestFullscreen) return null;
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;
    const bezelRightX = crtRect.left + crtRect.width + crtRect.width * 0.082;
    const bezelTopY = crtRect.top - crtRect.height * 0.132;
    const bezelBottomY = crtRect.top + crtRect.height + crtRect.height * 0.197;
    const gapPx = Math.max(8, Math.round(crtRect.width * 0.014));

    if (layoutMode === 'stacked' && viewportW - (bezelRightX + gapPx) < 60) {
      const horizWidth = Math.min(256, Math.max(204, Math.round(crtRect.width * 0.84)));
      return {
        orientation: 'horizontal' as const,
        style: {
          left: `${Math.round(crtRect.left + crtRect.width / 2 - horizWidth / 2)}px`,
          top: `${Math.min(Math.round(viewportH * 0.56), Math.round(bezelBottomY + 8))}px`,
          width: `${horizWidth}px`,
        },
      };
    }

    const heroPadRight =
      viewportW >= 1536 ? 64 : viewportW >= 1280 ? 48 : viewportW >= 1024 ? 32 : 16;
    const rightLimit =
      layoutMode === 'split'
        ? viewportW - Math.min(350, viewportW * 0.27) - heroPadRight - 10
        : viewportW - 12;
    const desiredLeft = Math.round(bezelRightX + gapPx);
    const estWidth = 56;
    const estHeight = 236;
    const clampedLeft = Math.max(
      Math.round(bezelRightX + 4),
      Math.min(desiredLeft, Math.floor(rightLimit - estWidth)),
    );
    const clampedTop = Math.max(
      56,
      Math.min(Math.round(bezelTopY + 4), Math.max(56, viewportH - estHeight - 24)),
    );

    return {
      orientation: 'vertical' as const,
      style: {
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
      },
    };
  })();

  return (
    <>
      {/* Fullscreen Backdrop & Homepage-Aligned Editorial Header Bar */}
      {isFullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ZRH 作品集全屏交互阅读器"
          data-testid="work-lightbox"
          className={`fixed inset-0 z-50 flex flex-col ${
            isDark ? 'bg-[#0E1116] text-[#F3F5F8]' : 'bg-[#EAECEF] text-[#111317]'
          }`}
        >
          <header
            className={`flex h-12 shrink-0 items-center justify-between gap-4 border-b px-3.5 sm:h-14 sm:px-6 lg:gap-6 lg:px-8 ${
              isDark ? 'border-[#2C3340] bg-[#111419]' : 'border-[#C8CDD5] bg-[#EAECEF]'
            }`}
          >
            {/* Left Zone: Editorial Brand / Mounted Work Title Lockup */}
            <div className="flex min-w-0 items-baseline gap-3">
              {activeCartridge ? (
                <>
                  <span
                    className={`shrink-0 font-mono text-[11px] font-semibold tracking-[0.09em] uppercase whitespace-nowrap ${
                      isDark ? 'text-[#FBBF24]' : 'text-[#D97706]'
                    }`}
                  >
                    {activeCartridge.slotCode} · CH.{activeCartridge.chapterCode}
                  </span>
                  <span
                    className={`h-3 w-px shrink-0 self-center ${
                      isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]'
                    }`}
                    aria-hidden="true"
                  />
                  <h2 className="min-w-0 truncate tracking-tight leading-none">
                    <span
                      className={`text-[15px] font-bold sm:text-base ${
                        isDark ? 'text-[#F3F5F8]' : 'text-[#111317]'
                      }`}
                    >
                      {cartridgePrimaryTitle}
                    </span>
                    {cartridgeSecondaryTitle && (
                      <span
                        className={`hidden text-xs font-medium sm:inline ${
                          isDark ? 'text-[#A2AAB8]' : 'text-[#4E5562]'
                        }`}
                      >
                        {cartridgeSecondaryTitle}
                      </span>
                    )}
                  </h2>
                </>
              ) : (
                <>
                  <h2
                    className={`shrink-0 text-[15px] font-bold tracking-tight whitespace-nowrap sm:text-base ${
                      isDark ? 'text-[#F3F5F8]' : 'text-[#111317]'
                    }`}
                  >
                    ZRH · 个人作品集
                  </h2>
                  <span
                    className={`hidden h-3 w-px shrink-0 self-center sm:inline-block ${
                      isDark ? 'bg-[#2C3340]' : 'bg-[#C8CDD5]'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`hidden font-mono text-[11px] tracking-[0.09em] uppercase whitespace-nowrap sm:inline ${
                      isDark ? 'text-[#7F8898]' : 'text-[#666E7C]'
                    }`}
                  >
                    VISUAL DESIGN PORTFOLIO · 2026
                  </span>
                </>
              )}
            </div>

            {/* Center Zone: Clean Unboxed Archive Index */}
            <div
              className={`hidden shrink-0 items-center gap-2 font-mono text-[11px] tracking-[0.08em] uppercase whitespace-nowrap md:flex ${
                isDark ? 'text-[#7F8898]' : 'text-[#666E7C]'
              }`}
            >
              <span>4 CHAPTERS</span>
              <span aria-hidden="true">·</span>
              <span>42 PAGES</span>
            </div>

            {/* Right Zone: Live Link + Sharp Architectural Return Action */}
            <div className="flex shrink-0 items-center gap-5">
              {activeWork?.liveUrl && (
                <a
                  href={activeWork.liveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`hidden items-center gap-1 text-xs font-semibold tracking-tight underline-offset-4 transition-colors hover:underline whitespace-nowrap shrink-0 sm:inline-flex ${
                    isDark
                      ? 'text-[#A2AAB8] hover:text-[#FBBF24]'
                      : 'text-[#4E5562] hover:text-[#D97706]'
                  }`}
                >
                  <span>在线访问</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={onCloseFullscreen}
                data-testid="close-lightbox"
                aria-label="返回"
                className={`group inline-flex cursor-pointer items-center gap-2.5 px-1.5 py-1.5 text-base font-bold tracking-[0.04em] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] sm:text-[17px] ${
                  isDark
                    ? 'text-[#F3F5F8] hover:text-[#FBBF24]'
                    : 'text-[#111317] hover:text-[#D97706]'
                }`}
              >
                <ArrowLeft
                  className="h-[18px] w-[18px] stroke-[2.25] transition-transform duration-150 group-hover:-translate-x-0.5 sm:h-5 sm:w-5"
                  aria-hidden="true"
                />
                <span>返回</span>
              </button>
            </div>
          </header>
        </div>
      )}

      {/* Single Persistent Live HTML Portfolio Stage (Docked Inside 3D CRT Bezel OR Fullscreen) */}
      <div
        ref={stageContainerRef}
        data-testid="computer-screen-stage"
        data-screen-mode={isFullscreen ? 'fullscreen' : isCrt ? 'crt' : 'hidden'}
        className={stageClassName}
        style={stageDynamicStyle}
      >
        <iframe
          ref={iframeRef}
          src={`${PORTFOLIO_HTML_URL}#1`}
          title="ZRH 作品集 · 2026 · 合订版"
          onLoad={handleIframeLoad}
          className={`block h-full w-full border-0 ${
            isFullscreen ? (isDark ? 'bg-[#0E1116]' : 'bg-[#EAECEF]') : 'bg-[#111]'
          }`}
          allow="autoplay; fullscreen"
        />

        {/* Loading Curtain while the 48MB self-contained portfolio bundle initializes */}
        {isVisible && !iframeLoaded && (
          <div
            className={`absolute inset-0 flex flex-col items-center justify-center ${
              isFullscreen
                ? isDark
                  ? 'bg-[#0E1116] text-[#F3F5F8]'
                  : 'bg-[#EAECEF] text-[#111317]'
                : 'bg-[#111] text-[#f4ebdd]'
            }`}
          >
            <p className="font-mono text-sm tracking-[0.22em] uppercase">PORTFOLIO // LOADING</p>
            <div
              className={`mt-4 h-0.5 w-40 bg-gradient-to-r from-transparent to-transparent ${
                isFullscreen
                  ? isDark
                    ? 'via-[#FBBF24]'
                    : 'via-[#D97706]'
                  : 'via-[#e6ac47]'
              }`}
            />
          </div>
        )}

        {/* Characteristic CRT Electron-Beam Scanlines, RGB Phosphor Aperture Grille, Sweep Trace & Convex Glass */}
        {isCrt && (
          <>
            {/* Horizontal electron-beam raster scanlines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                borderRadius: `${crtRadius}px`,
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(255, 246, 230, 0.028) 0px, rgba(255, 246, 230, 0.028) 1px, rgba(0, 0, 0, 0.22) 1px, rgba(0, 0, 0, 0.22) 3px)',
                opacity: 0.72,
              }}
            />

            {/* Vertical RGB Trinitron phosphor aperture grille */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mix-blend-screen"
              style={{
                borderRadius: `${crtRadius}px`,
                backgroundImage:
                  'repeating-linear-gradient(to right, rgba(255, 65, 55, 0.055) 0px, rgba(255, 65, 55, 0.055) 1px, rgba(55, 255, 95, 0.048) 1px, rgba(55, 255, 95, 0.048) 2px, rgba(70, 145, 255, 0.055) 2px, rgba(70, 145, 255, 0.055) 3px)',
                opacity: 0.85,
              }}
            />

            {/* Mild breathing center phosphor glow */}
            <div
              aria-hidden="true"
              className="crt-phosphor-glow pointer-events-none absolute inset-0 mix-blend-screen"
              style={{
                borderRadius: `${crtRadius}px`,
                background:
                  'radial-gradient(ellipse 68% 64% at 50% 49%, rgba(255, 214, 156, 0.058) 0%, rgba(242, 115, 20, 0.02) 54%, transparent 100%)',
              }}
            />

            {/* Active rolling electron-beam horizontal trace + phosphor persistence tail */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
              style={{ borderRadius: `${crtRadius}px` }}
            >
              <div
                className="crt-scan-sweep flex h-[28%] w-full flex-col justify-end"
                style={{
                  background:
                    'linear-gradient(to bottom, transparent 0%, rgba(255, 208, 142, 0.016) 45%, rgba(255, 224, 178, 0.045) 94%, rgba(255, 242, 218, 0.085) 100%)',
                }}
              >
                <div className="h-[1.5px] w-full bg-[#FFEAD0]/12 shadow-[0_0_8px_rgba(255,220,170,0.22)]" />
              </div>
            </div>

            {/* Convex spherical glass dome specular highlight, curved limb-darkening & subtle RGB gun convergence */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                borderRadius: `${crtRadius}px`,
                background: [
                  'radial-gradient(ellipse 46% 30% at 28% 20%, rgba(255, 250, 240, 0.105) 0%, rgba(255, 246, 232, 0.036) 48%, rgba(255, 255, 255, 0) 76%)',
                  'radial-gradient(ellipse 36% 24% at 78% 82%, rgba(215, 232, 255, 0.05) 0%, rgba(215, 232, 255, 0) 72%)',
                  'radial-gradient(ellipse 75% 73% at 50% 50%, rgba(0, 0, 0, 0) 56%, rgba(0, 0, 0, 0.17) 81%, rgba(0, 0, 0, 0.48) 100%)',
                ].join(', '),
                boxShadow:
                  'inset -1.5px 0 3px rgba(255, 72, 56, 0.08), inset 1.5px 0 3px rgba(68, 198, 255, 0.08), inset 0 0 26px rgba(0, 0, 0, 0.64), inset 0 2px 3px rgba(255, 255, 255, 0.08), inset 0 -2px 4px rgba(0, 0, 0, 0.55)',
              }}
            />

            {/* Subtle barrel-curved CRT tube mask around the glass perimeter */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 730"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              style={{ borderRadius: `${crtRadius}px` }}
            >
              <path
                fillRule="evenodd"
                fill="#0b0c0e"
                d="M0 0 H1000 V730 H0 Z M10 10 Q500 1 990 10 Q998 365 990 720 Q500 729 10 720 Q2 365 10 10 Z"
              />
              <path
                fill="none"
                stroke="rgba(255,255,255,0.065)"
                strokeWidth="1.4"
                d="M10 10 Q500 1 990 10 Q998 365 990 720 Q500 729 10 720 Q2 365 10 10 Z"
              />
            </svg>
          </>
        )}
      </div>

      {/* Compact Editorial Fullscreen Colophon anchored beside the upper-right CRT monitor bezel */}
      {crtFullscreenTriggerLayout && onRequestFullscreen && (
        <button
          type="button"
          onClick={onRequestFullscreen}
          data-testid="open-hd-lightbox"
          aria-label="点击进入全屏详情"
          style={crtFullscreenTriggerLayout.style}
          className={`group/fs fixed z-20 cursor-pointer bg-transparent text-left transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706] ${
            crtFullscreenTriggerLayout.orientation === 'vertical'
              ? 'flex min-w-[56px] flex-col items-start gap-3 px-2 py-2'
              : 'inline-flex min-h-[44px] items-center justify-between gap-3 px-2.5 py-2'
          }`}
        >
          {crtFullscreenTriggerLayout.orientation === 'vertical' ? (
            <>
              {/* Crisp viewfinder mark aligned over the vertical headline */}
              <svg
                className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/fs:scale-110 ${
                  isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                }`}
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M1 4V1H4M8 1H11V4M11 8V11H8M4 11H1V8"
                  stroke="currentColor"
                  strokeWidth="1.55"
                />
              </svg>

              {/* Tight dual-column Swiss-Japanese vertical spine */}
              <span className="flex items-stretch gap-2.5">
                <span
                  className={`select-none [writing-mode:vertical-rl] [text-orientation:upright] text-[19px] font-bold tracking-[0.14em] leading-none xl:text-[21px] ${
                    isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                  }`}
                >
                  点击进入全屏详情
                </span>

                <span className="flex flex-col items-center justify-between gap-2.5 py-0.5">
                  <span
                    className={`select-none [writing-mode:vertical-rl] font-mono text-[11px] font-medium tracking-[0.22em] leading-none uppercase transition-colors duration-200 ${
                      isDark
                        ? 'text-[#8C95A6] group-hover/fs:text-[#FBBF24]'
                        : 'text-[#555D6B] group-hover/fs:text-[#D97706]'
                    }`}
                  >
                    FULLSCREEN
                  </span>

                  <span
                    aria-hidden="true"
                    className={`w-px flex-1 min-h-4 transition-colors duration-200 ${
                      isDark
                        ? 'bg-[#363E4D] group-hover/fs:bg-[#FBBF24]'
                        : 'bg-[#B8BFC9] group-hover/fs:bg-[#D97706]'
                    }`}
                  />

                  <ArrowUpRight
                    className={`h-5 w-5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/fs:translate-x-0.5 group-hover/fs:-translate-y-0.5 ${
                      isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex min-w-0 items-center gap-2">
                <svg
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover/fs:scale-110 ${
                    isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                  }`}
                  viewBox="0 0 12 12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M1 4V1H4M8 1H11V4M11 8V11H8M4 11H1V8"
                    stroke="currentColor"
                    strokeWidth="1.55"
                  />
                </svg>
                <span
                  className={`truncate text-[15px] font-bold tracking-[0.06em] ${
                    isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                  }`}
                >
                  点击进入全屏详情
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1.5">
                <span
                  className={`font-mono text-[10.5px] font-medium tracking-[0.14em] uppercase transition-colors duration-200 ${
                    isDark
                      ? 'text-[#8C95A6] group-hover/fs:text-[#FBBF24]'
                      : 'text-[#555D6B] group-hover/fs:text-[#D97706]'
                  }`}
                >
                  FULL
                </span>
                <ArrowUpRight
                  className={`h-4 w-4 shrink-0 transition-transform duration-200 group-hover/fs:translate-x-0.5 group-hover/fs:-translate-y-0.5 ${
                    isDark ? 'crt-prompt-fade-dark' : 'crt-prompt-fade'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </>
          )}
        </button>
      )}
    </>
  );
}
