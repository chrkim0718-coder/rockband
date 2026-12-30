'use strict';

// Google AdSense 수평형 고정 슬롯 설정
// 슬롯 번호를 아래 상수에 입력하거나(예: '1234567890'), window.NEXT_PUBLIC_ADSENSE_SLOT 또는
// index.html의 <ins data-ad-slot="..."> 속성에 설정하세요.
// 비어 있거나 플레이스홀더 상태이면 빈 공간을 차지하지 않도록 광고 영역이 자동으로 숨겨집니다.
const NEXT_PUBLIC_ADSENSE_SLOT = (typeof window !== 'undefined' && window.NEXT_PUBLIC_ADSENSE_SLOT) || '';
const ADSENSE_CLIENT = 'ca-pub-3321070604000141';
const PLACEHOLDER_SLOT = '여기에_수평형_슬롯번호';

(function initAdSenseBanner() {
  const wrap = document.getElementById('adBannerWrap');
  if (!wrap) return;
  const ins = wrap.querySelector('ins.adsbygoogle');
  if (!ins) {
    wrap.hidden = true;
    return;
  }

  const attrSlot = (ins.getAttribute('data-ad-slot') || '').trim();
  const resolvedSlot = (String(NEXT_PUBLIC_ADSENSE_SLOT || '').trim() || attrSlot).trim();
  const isValidSlot = /^\d{6,}$/.test(resolvedSlot) && resolvedSlot !== PLACEHOLDER_SLOT;

  if (!isValidSlot) {
    wrap.hidden = true;
    return;
  }

  ins.setAttribute('data-ad-client', ADSENSE_CLIENT);
  ins.setAttribute('data-ad-slot', resolvedSlot);
  wrap.hidden = false;

  if (!ins.dataset.adInitialized) {
    ins.dataset.adInitialized = '1';
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      // 광고 차단기 등으로 adsbygoogle 초기화에 실패해도 앱 동작에 영향을 주지 않음
      console.warn('AdSense init skipped:', e);
    }
  }
})();

// 공통 로딩 진행률 바 헬퍼 (초기 무대/엔진 준비, AI 6-Stem 분리, MP4 변환 공용)
(function initLoadingHelper() {
  const defaultSub = () => window.riffI18n
    ? window.riffI18n.L('고음질 AI 6-Stem 분리 엔진을 불러오는 중입니다 (최초 1회)', 'Loading high-quality AI 6-Stem separation engine (first time only)')
    : '고음질 AI 6-Stem 분리 엔진을 불러오는 중입니다 (최초 1회)';
  let lastPct = 0;

  window.riffSetLoading = function riffSetLoading(text, pct, subtext) {
    const box = document.getElementById('loadMsg');
    if (!box) return;
    box.hidden = false;

    const textEl = document.getElementById('loadText');
    const pctEl = document.getElementById('loadPct');
    const fillEl = document.getElementById('loadFill');
    const subEl = document.getElementById('loadSub');

    if (textEl && typeof text === 'string') {
      textEl.textContent = text;
    } else if (!textEl && typeof text === 'string') {
      box.textContent = text;
    }

    let resolvedPct = pct;
    if (resolvedPct == null && typeof text === 'string') {
      const mPct = text.match(/(\d{1,3})\s*%/);
      if (mPct) {
        resolvedPct = Number(mPct[1]);
      } else {
        const mFrac = text.match(/(\d+)\s*\/\s*(\d+)/);
        if (mFrac && Number(mFrac[2]) > 0) {
          resolvedPct = Math.round((Number(mFrac[1]) / Number(mFrac[2])) * 100);
        }
      }
    }

    if (typeof resolvedPct === 'number' && Number.isFinite(resolvedPct)) {
      lastPct = Math.max(0, Math.min(100, Math.round(resolvedPct)));
    }

    if (pctEl) pctEl.textContent = lastPct + '%';
    if (fillEl) fillEl.style.width = lastPct + '%';
    if (subEl) {
      const s = subtext !== undefined ? subtext : defaultSub();
      subEl.textContent = s;
      subEl.hidden = !s;
    }
  };

  window.riffHideLoading = function riffHideLoading() {
    const box = document.getElementById('loadMsg');
    if (box) box.hidden = true;
    lastPct = 0;
  };
})();
