'use strict';

// Automatic browser-language localization (Korean for ko*, English for all other locales)
// Supports URL override (?lang=en or ?lang=ko) and manual header toggle.
window.riffI18n = (() => {
  function detectLang() {
    try {
      const qs = new URLSearchParams(location.search).get('lang');
      if (qs && /^en/i.test(qs)) return 'en';
      if (qs && /^ko/i.test(qs)) return 'ko';
      const saved = localStorage.getItem('rockband_lang');
      if (saved === 'en' || saved === 'ko') return saved;
    } catch {}
    const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';
    return /^ko\b/i.test(nav) ? 'ko' : 'en';
  }

  let lang = detectLang();

  function L(ko, en) {
    return lang === 'en' ? en : ko;
  }

  function setText(sel, ko, en) {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (el) el.textContent = L(ko, en);
  }

  function setAttr(sel, attr, ko, en) {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (el) el.setAttribute(attr, L(ko, en));
  }

  function setFirstTextNode(el, ko, en) {
    if (!el) return;
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && n.nodeValue.trim()) {
        n.nodeValue = L(ko, en);
        return;
      }
    }
  }

  function applyDom() {
    document.documentElement.lang = lang;
    document.title = L('락밴드 | 5인조 한국식 밴드 라이브', 'ROCKBAND | 5-Piece Live Band Simulator');

    setAttr('meta[name="description"]', 'content',
      'MIDI 또는 MP3 파일을 브라우저에서 로컬로 분석해 5인조 한국식 락밴드가 실시간 연주하는 웹 시뮬레이터입니다.',
      'Browser-local 5-piece live rock band simulator that analyzes MIDI or MP3 files in real time right inside your browser.');
    setAttr('meta[property="og:title"]', 'content',
      '락밴드 | 5인조 한국식 밴드 라이브',
      'ROCKBAND | 5-Piece Live Band Simulator');
    setAttr('meta[property="og:description"]', 'content',
      'MIDI·MP3 실시간 분석으로 즐기는 5인조 밴드 라이브. 음원은 서버로 전송되지 않고 브라우저 안에서 로컬 처리됩니다.',
      'Enjoy a 5-piece live band powered by real-time MIDI & MP3 analysis. All audio is processed locally in your browser with no server upload.');

    const brand = document.querySelector('header .brand');
    if (brand) {
      brand.innerHTML = lang === 'en'
        ? '<span class="brand-symbol">R</span> ROCK<span class="accent">BAND</span>'
        : '<span class="brand-symbol">락</span> 락<span class="accent">밴드</span>';
    }

    const langBtn = document.getElementById('langToggle');
    if (langBtn) {
      langBtn.textContent = lang === 'en' ? '한국어' : 'EN';
      langBtn.setAttribute('aria-label', L('영어로 전환', 'Switch to Korean'));
    }

    setText('.eyebrow', 'SEOUL LIVE HOUSE / 락밴드 5-PIECE', 'SEOUL LIVE HOUSE / ROCKBAND 5-PIECE');
    setText('.hero h1', '음악을 무대로.', 'Put Music on Stage.');
    setText('.hero .sub',
      'MIDI 또는 MP3 한 파일로 펼쳐지는 5인조 한국식 락밴드 공연 (키보드 · 드럼 · 보컬 · 일렉 · 베이스).',
      'Drop any MIDI or MP3 file to watch a 5-piece rock band perform live (Keys · Drums · Vocal · Guitar · Bass).');

    setFirstTextNode(document.querySelector('.upload-actions label.upload'), '＋ MIDI / MP3 불러오기', '＋ Load MIDI / MP3');
    setText('.upload-actions a[download]', '샘플 MIDI 저장', 'Sample MIDI');
    const stemBtn = document.getElementById('stemBtn');
    if (stemBtn && !stemBtn.disabled) {
      stemBtn.textContent = window.DemucsBridge?.supported()
        ? L('✨ AI 6-Stem 분리 (WebGPU)', '✨ AI 6-Stem Split (WebGPU)')
        : L('✨ AI 6-Stem 분리 (WebGPU 미지원)', '✨ AI 6-Stem Split (No WebGPU)');
    }

    // Stagebar selects & actions
    const bs = document.getElementById('bandStyle');
    if (bs) {
      bs.setAttribute('aria-label', L('밴드 스타일', 'Band Style'));
      const map = {
        kband: ['K-밴드 (기본)', 'K-Band (Classic)'],
        qwer: ['걸밴드 (QWER)', 'Girl Band (QWER)'],
        metal: ['올드스쿨 메탈', 'Old-School Metal'],
        visual: ['비주얼 록 (J-ROCK)', 'Visual Rock (J-Rock)'],
        acoustic: ['인디 · 어쿠스틱', 'Indie · Acoustic']
      };
      for (const opt of bs.options) if (map[opt.value]) opt.textContent = L(...map[opt.value]);
    }

    const vg = document.getElementById('vocalGender');
    if (vg) {
      vg.setAttribute('aria-label', L('보컬 성별', 'Vocal Gender'));
      const map = {
        auto: ['보컬 자동', 'Auto Vocal'],
        f: ['여성 보컬', 'Female Vocal'],
        m: ['남성 보컬', 'Male Vocal']
      };
      for (const opt of vg.options) if (map[opt.value]) opt.textContent = L(...map[opt.value]);
    }

    const bg = document.getElementById('bgTheme');
    if (bg) {
      bg.setAttribute('aria-label', L('배경 선택', 'Stage Background'));
      const map = {
        rehearsal: ['합주실 (우드)', 'Rehearsal (Wood)'],
        white: ['화이트 스튜디오', 'White Studio'],
        club: ['라이브 클럽', 'Live Club'],
        sunset: ['루프탑 노을', 'Rooftop Sunset'],
        festival: ['야외 공연장', 'Outdoor Festival'],
        minimal: ['미니멀 다크', 'Minimal Dark']
      };
      for (const opt of bg.options) if (map[opt.value]) opt.textContent = L(...map[opt.value]);
    }

    const cam = document.getElementById('camera');
    if (cam) {
      cam.setAttribute('aria-label', L('카메라', 'Camera'));
      const map = {
        auto: ['자동 카메라', 'Auto Camera'],
        free: ['자유 시점', 'Free Cam'],
        wide: ['전체 무대', 'Wide Stage'],
        vocal: ['보컬 클로즈업', 'Vocal Close-Up'],
        guitar: ['일렉 기타 클로즈업', 'Guitar Close-Up'],
        bass: ['베이스 클로즈업', 'Bass Close-Up'],
        drums: ['드럼 클로즈업', 'Drums Close-Up'],
        keys: ['키보드 클로즈업', 'Keys Close-Up']
      };
      for (const opt of cam.options) if (map[opt.value]) opt.textContent = L(...map[opt.value]);
    }

    setFirstTextNode(document.getElementById('vrmWrap'), '＋ VRM 변경', '＋ Load VRM');
    const qBtn = document.getElementById('quality');
    if (qBtn) {
      const isHigh = qBtn.textContent.includes('VRM');
      qBtn.textContent = isHigh
        ? L('VRM 라이트', 'VRM Lite')
        : L('실사 모델 (사람형)', 'Realistic Human');
    }
    setAttr('#fullscreen', 'aria-label', '전체 화면', 'Fullscreen');

    // Transport
    const playRec = document.getElementById('playRecord');
    if (playRec && !playRec.classList.contains('recording') && !playRec.disabled) {
      playRec.innerHTML = '⏺ <span>' + L('연주 및 녹화', 'Play & Record') + '</span>';
    } else if (playRec && !playRec.classList.contains('recording')) {
      const sp = playRec.querySelector('span');
      if (sp) sp.textContent = L('연주 및 녹화', 'Play & Record');
    }
    const playBtn = document.getElementById('play');
    if (playBtn && playBtn.disabled) {
      playBtn.innerHTML = '▶ <span>' + L('연주', 'Play') + '</span>';
    }
    setAttr('#reset', 'aria-label', '처음으로', 'Reset');
    setAttr('#seek', 'aria-label', '재생 위치', 'Seek');

    const rateLabel = document.getElementById('rate')?.closest('label');
    setFirstTextNode(rateLabel, '속도 ', 'Speed ');
    const volLabel = document.getElementById('volume')?.closest('label');
    setFirstTextNode(volLabel, '음량 ', 'Vol ');

    // Ad banner & Footer
    setAttr('#adBannerWrap', 'aria-label', '광고', 'Advertisement');
    setText('.ad-banner-label', '광고', 'Ad');
    setText('.foot p',
      'MIDI / MP3 모두 브라우저에서 로컬 처리(서버 업로드 없음). 캐릭터 움직임은 음표 이벤트와 연결된 근사 연주 동작이며 실제 운지 검증은 아직 아닙니다.',
      'Both MIDI and MP3 are processed locally in your browser (no server upload). Character motions are note-responsive approximations rather than validated instrument fingering.');
    setText('.foot a', '오픈소스 및 출처', 'Open Source & Credits');

    // Initial loading message (if still at initial default)
    const loadText = document.getElementById('loadText');
    if (loadText && (loadText.textContent.includes('VRM 라이트 무대 준비 중') || loadText.textContent.includes('Preparing VRM Lite stage'))) {
      loadText.textContent = L('VRM 라이트 무대 준비 중…', 'Preparing VRM Lite stage…');
    }
    const loadSub = document.getElementById('loadSub');
    if (loadSub && (loadSub.textContent.includes('가벼운 VRM') || loadSub.textContent.includes('lightweight VRM'))) {
      loadSub.textContent = L(
        '가벼운 VRM 5인조 무대를 준비하고 있습니다 (최초 1회 캐시)',
        'Preparing lightweight VRM 5-piece stage (cached once)'
      );
    }
  }

  function setLang(next) {
    lang = next === 'en' ? 'en' : 'ko';
    try { localStorage.setItem('rockband_lang', lang); } catch {}
    applyDom();
    window.dispatchEvent(new CustomEvent('riff-lang-change', { detail: { lang } }));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      applyDom();
      document.getElementById('langToggle')?.addEventListener('click', () => setLang(lang === 'en' ? 'ko' : 'en'));
    });
  } else {
    applyDom();
    document.getElementById('langToggle')?.addEventListener('click', () => setLang(lang === 'en' ? 'ko' : 'en'));
  }

  return {
    get lang() { return lang; },
    get isEn() { return lang === 'en'; },
    L,
    setLang,
    applyDom
  };
})();
