/* =========================================================
   SONFORM Medical Opening Motion Graphics + <오늘의 트렌드>
   - Fullscreen 60fps Canvas Motion Graphics (Chapter-Synced)
   - 3-Pillar Hospital Director Persuasion Sequence
   - Daily Medical Video Ranking System (Shorts/Long/Reels/TikTok)
   ========================================================= */

(() => {
  'use strict';

  /* =========================================================
     1. Persuasion Chapters & Motion Graphic Color Moods
     ========================================================= */
  const CHAPTERS = [
    {
      index: 0,
      eyebrow: '01 / 03 · MEDICAL LAW SAFE SYSTEM',
      kicker: '병원 숏폼 전문 스튜디오 · 의료심의 전담 검수',
      title: '복잡한 <em>의료광고법</em><br />고민 끝.',
      desc: '사전심의 기준과 표현 규정을 정확히 아는 병·의원 전담 팀이 리스크 없는 안전한 기획과 대본으로 원장님의 브랜드를 지킵니다.',
      palette: {
        primary: [46, 229, 178],    // Medical Emerald
        secondary: [210, 255, 58],  // Acid Lime
        tertiary: [40, 128, 255],   // Precision Cyan-Blue
      },
      waveSpeed: 0.9,
      waveAmp: 46,
    },
    {
      index: 1,
      eyebrow: '02 / 03 · ZERO MARKETING STRESS',
      kicker: '원장님은 진료에만 집중하세요 · 올인원 전담 운영',
      title: '병원이 즐거워야 영상도 즐겁다.<br />마케팅 업무 스트레스 <em>Zero</em>.',
      desc: '주제 선정, 대본 기획, 촬영·AI 제작, 트렌디 편집, 채널 업로드까지 손폼이 올인원으로 책임집니다. 병원 식구들이 즐겁게 찍을 수 있는 환경부터 만듭니다.',
      palette: {
        primary: [255, 118, 64],    // Warm Coral Gold
        secondary: [255, 206, 112], // Champagne Gold
        tertiary: [255, 72, 32],    // Vermilion
      },
      waveSpeed: 1.15,
      waveAmp: 58,
    },
    {
      index: 2,
      eyebrow: '03 / 03 · VIRAL FORMULA PROVEN',
      kicker: '초반 3초 후킹 · 조회수 보장 · 내원 전환 설계',
      title: '터지는 영상의 비밀,<br /><em>직접 경험</em>해보세요.',
      desc: '감에 의존하지 않습니다. 매일 업데이트되는 병원 트렌드 데이터와 3개월 이상 검증된 성공 공식으로 조회수와 실제 상담 문의를 만들어냅니다.',
      palette: {
        primary: [255, 72, 32],     // Electric Vermilion
        secondary: [210, 255, 58],  // Neon Lime
        tertiary: [152, 92, 255],   // Kinetic Violet
      },
      waveSpeed: 1.45,
      waveAmp: 68,
    },
  ];

  // Fallback embedded dataset (used if opened directly via file:// without HTTP)
  const FALLBACK_TRENDS = {
    updated_at: '2026-12-12T09:00:00+09:00',
    update_schedule: '매일 오전 09:00 KST 자동 업데이트',
    data_notice: '매일 오전 9시 병원 관련 인기 영상 랭킹이 자동 갱신됩니다. (YouTube Data API 연동 스크립트 포함)',
    items: [
      {
        id: 'yt-shorts-1',
        platform: 'youtube_shorts',
        platform_label: '유튜브 쇼츠',
        format: 'short',
        specialty: '피부과',
        title: '피부과 원장이 절대 집에서 안 하는 세안 습관 1가지 (3초 반전)',
        channel: '청담더마 피부과 TV',
        views: 2480000,
        views_display: '248만',
        likes_display: '9.4만',
        engagement_rate: '6.8%',
        duration: '0:38',
        uploaded_hours_ago: 72,
        uploaded_label: '3일 전',
        is_recent_hot: false,
        thumbnail: 'assets/images/hero-beauty.jpg',
        hook_point: '오프닝 2초 부정형 훅 + 원장님 직접 시연으로 이탈률 42% 감소',
        compliance_point: '일상 생활 습관 정보로 구성해 의료광고법 심의 리스크 Zero',
        apply_tip: '원장님 진료실 배경에서 35초 이내 금지 습관 시리즈로 제작 추천',
      },
      {
        id: 'ig-reels-1',
        platform: 'instagram_reels',
        platform_label: '인스타 릴스',
        format: 'short',
        specialty: '치과',
        title: '스케일링 전날 양치 세게 하면 치과 의사가 바로 아는 이유',
        channel: '@seoul_dental_dr',
        views: 1840000,
        views_display: '184만',
        likes_display: '7.1만',
        engagement_rate: '7.9%',
        duration: '0:29',
        uploaded_hours_ago: 14,
        uploaded_label: '14시간 전',
        is_recent_hot: true,
        thumbnail: 'assets/images/hero-main.jpg',
        hook_point: '환자 공감 심리 저격으로 댓글·공유 폭발',
        compliance_point: '진료 전 주의사항 교육 콘텐츠로 자연스러운 신뢰 확보',
        apply_tip: '원장님·스태프 2인 Q&A 포맷으로 즐거운 병원 분위기 전달',
      },
      {
        id: 'yt-long-1',
        platform: 'youtube_long',
        platform_label: '유튜브 롱폼',
        format: 'long',
        specialty: '정형외과',
        title: '목디스크 수술 전에 반드시 확인해야 할 3가지 자가 체크법 (정형외과 전문의)',
        channel: '바른척추관절 클리닉',
        views: 1620000,
        views_display: '162만',
        likes_display: '4.8만',
        engagement_rate: '5.2%',
        duration: '11:24',
        uploaded_hours_ago: 96,
        uploaded_label: '4일 전',
        is_recent_hot: false,
        thumbnail: 'assets/images/case-b2b.jpg',
        hook_point: '전문의 보이스 + 자가 진단 모션그래픽으로 평균 시청 7분 12초 달성',
        compliance_point: '정확한 의학 정보 고지 및 전문의 상담 권고 문구 준수',
        apply_tip: '롱폼 1편 촬영 시 핵심 3구간을 쇼츠 3편으로 원소스 멀티유즈 추천',
      },
    ],
  };

  /* =========================================================
     2. Fullscreen Motion Graphics Canvas Engine (60fps)
     ========================================================= */
  const canvas = document.getElementById('openingCanvas');
  const openingSection = document.getElementById('opening');
  const headerEl = document.getElementById('header');

  let activeChapterIdx = 0;
  let chapterTimer = null;

  // Smoothly interpolated RGB colors for chapter transitions
  const currentColors = {
    primary: [...CHAPTERS[0].palette.primary],
    secondary: [...CHAPTERS[0].palette.secondary],
    tertiary: [...CHAPTERS[0].palette.tertiary],
    waveSpeed: CHAPTERS[0].waveSpeed,
    waveAmp: CHAPTERS[0].waveAmp,
  };

  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const pointer = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45 };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let t = 0;
    let rafId = null;

    // Floating kinetic particles
    const particles = Array.from({ length: 46 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.1 + Math.random() * 2.3,
      vx: (Math.random() - 0.5) * 0.00028,
      vy: -0.00012 - Math.random() * 0.00032,
      phase: i * 0.7,
    }));

    // Floating 9:16 short-form glass frames in background depth
    const frames = [
      { x: 0.78, y: 0.34, w: 126, h: 224, speed: 0.7, phase: 0.4, alpha: 0.14 },
      { x: 0.88, y: 0.54, w: 96, h: 170, speed: 0.9, phase: 2.1, alpha: 0.1 },
      { x: 0.14, y: 0.62, w: 108, h: 192, speed: 0.6, phase: 4.0, alpha: 0.09 },
    ];

    function resize() {
      if (!openingSection) return;
      const rect = openingSection.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 320);
      height = Math.max(rect.height, 600);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function lerp(a, b, f) {
      return a + (b - a) * f;
    }

    function lerpColor(cur, target, f) {
      cur[0] = lerp(cur[0], target[0], f);
      cur[1] = lerp(cur[1], target[1], f);
      cur[2] = lerp(cur[2], target[2], f);
    }

    function rgbStr(c, a) {
      return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;
    }

    function drawAuroraOrb(cx, cy, radius, color, alpha) {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, rgbStr(color, alpha));
      grad.addColorStop(0.45, rgbStr(color, alpha * 0.42));
      grad.addColorStop(1, rgbStr(color, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawWaveRibbon(baseY, amp, freq, phaseOffset, color, alpha, lineWidth) {
      ctx.beginPath();
      const step = Math.max(12, Math.floor(width / 80));
      for (let x = 0; x <= width + step; x += step) {
        const nx = x / width;
        const env = Math.sin(nx * Math.PI);
        const y =
          baseY +
          Math.sin(nx * freq + t * currentColors.waveSpeed + phaseOffset) * amp * env +
          Math.cos(nx * (freq * 1.7) - t * 0.8 + phaseOffset) * (amp * 0.35) * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgbStr(color, alpha);
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }

    function drawFrame916(fr) {
      const px = fr.x * width + (pointer.x - 0.5) * -36;
      const py = fr.y * height + Math.sin(t * fr.speed + fr.phase) * 16 + (pointer.y - 0.5) * -24;
      const r = 16;

      ctx.save();
      ctx.translate(px, py);
      ctx.strokeStyle = rgbStr(currentColors.secondary, fr.alpha);
      ctx.lineWidth = 1.2;

      // Rounded 9:16 frame
      ctx.beginPath();
      ctx.roundRect(-fr.w / 2, -fr.h / 2, fr.w, fr.h, r);
      ctx.stroke();

      // Subtle inner play triangle
      ctx.fillStyle = rgbStr(currentColors.primary, fr.alpha * 1.2);
      ctx.beginPath();
      ctx.moveTo(-5, -8);
      ctx.lineTo(9, 0);
      ctx.lineTo(-5, 8);
      ctx.closePath();
      ctx.fill();

      // Animated progress line at bottom of frame
      const prog = ((t * 0.16 + fr.phase) % 1);
      ctx.fillStyle = rgbStr(currentColors.secondary, fr.alpha * 1.4);
      ctx.fillRect(-fr.w / 2 + 12, fr.h / 2 - 14, (fr.w - 24) * prog, 2);
      ctx.restore();
    }

    function render() {
      t += 0.014;
      const target = CHAPTERS[activeChapterIdx];

      lerpColor(currentColors.primary, target.palette.primary, 0.035);
      lerpColor(currentColors.secondary, target.palette.secondary, 0.035);
      lerpColor(currentColors.tertiary, target.palette.tertiary, 0.035);
      currentColors.waveSpeed = lerp(currentColors.waveSpeed, target.waveSpeed, 0.035);
      currentColors.waveAmp = lerp(currentColors.waveAmp, target.waveAmp, 0.035);

      pointer.x = lerp(pointer.x, pointer.tx, 0.05);
      pointer.y = lerp(pointer.y, pointer.ty, 0.05);

      // Deep obsidian base
      ctx.fillStyle = '#06070a';
      ctx.fillRect(0, 0, width, height);

      // Kinetic Fluid Aurora Orbs
      ctx.globalCompositeOperation = 'screen';
      drawAuroraOrb(
        width * (0.24 + Math.sin(t * 0.45) * 0.08) + (pointer.x - 0.5) * 60,
        height * (0.28 + Math.cos(t * 0.38) * 0.08) + (pointer.y - 0.5) * 40,
        Math.max(width, height) * 0.42,
        currentColors.primary,
        0.34
      );
      drawAuroraOrb(
        width * (0.78 + Math.cos(t * 0.4) * 0.07) - (pointer.x - 0.5) * 55,
        height * (0.36 + Math.sin(t * 0.5) * 0.09),
        Math.max(width, height) * 0.38,
        currentColors.secondary,
        0.24
      );
      drawAuroraOrb(
        width * (0.52 + Math.sin(t * 0.3) * 0.1),
        height * (0.82 + Math.cos(t * 0.35) * 0.06),
        Math.max(width, height) * 0.36,
        currentColors.tertiary,
        0.22
      );

      // Dual Cinematic Wave Ribbons (Short-form Audio & Algorithm Curves)
      const midY = height * 0.56;
      for (let i = 0; i < 4; i++) {
        drawWaveRibbon(
          midY + (i - 1.5) * 26,
          currentColors.waveAmp + i * 10,
          4.2 + i * 0.65,
          i * 1.15,
          i % 2 === 0 ? currentColors.primary : currentColors.secondary,
          0.16 - i * 0.025,
          i === 0 ? 2 : 1.1
        );
      }

      // Floating 9:16 Wireframe Reels
      ctx.globalCompositeOperation = 'source-over';
      frames.forEach(drawFrame916);

      // Glowing Particles
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = Math.random();
        }
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.phase));
        ctx.fillStyle = rgbStr(currentColors.secondary, twinkle * 0.55);
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2);
        ctx.fill();
      });

      rafId = requestAnimationFrame(render);
    }

    window.addEventListener('resize', resize);
    window.addEventListener(
      'pointermove',
      (e) => {
        pointer.tx = e.clientX / Math.max(window.innerWidth, 1);
        pointer.ty = e.clientY / Math.max(window.innerHeight, 1);
      },
      { passive: true }
    );

    resize();
    rafId = requestAnimationFrame(render);

    // Pause animation when tab hidden for battery efficiency
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      } else if (!document.hidden && !rafId) {
        rafId = requestAnimationFrame(render);
      }
    });
  }

  /* =========================================================
     3. Opening Chapter Switcher & Live Cinema Timecode
     ========================================================= */
  const openingEyebrow = document.getElementById('openingEyebrow');
  const openingKicker = document.getElementById('openingKicker');
  const openingTitle = document.getElementById('openingTitle');
  const openingDesc = document.getElementById('openingDesc');
  const openingTimecode = document.getElementById('openingTimecode');
  const pillarBtns = document.querySelectorAll('.opening-pillar');

  function setChapter(idx, animate = true) {
    const ch = CHAPTERS[idx];
    if (!ch || !openingTitle) return;
    activeChapterIdx = idx;

    pillarBtns.forEach((btn, i) => {
      btn.classList.remove('is-active');
      btn.setAttribute('aria-pressed', 'false');
      if (i === idx) {
        void btn.offsetWidth;
        btn.classList.add('is-active');
        btn.setAttribute('aria-pressed', 'true');
      }
    });

    if (!animate) {
      if (openingEyebrow) openingEyebrow.textContent = ch.eyebrow;
      if (openingKicker) openingKicker.textContent = ch.kicker;
      openingTitle.innerHTML = ch.title;
      if (openingDesc) openingDesc.textContent = ch.desc;
      return;
    }

    openingTitle.classList.add('is-switching');
    if (openingDesc) openingDesc.classList.add('is-switching');

    setTimeout(() => {
      if (openingEyebrow) openingEyebrow.textContent = ch.eyebrow;
      if (openingKicker) openingKicker.textContent = ch.kicker;
      openingTitle.innerHTML = ch.title;
      if (openingDesc) openingDesc.textContent = ch.desc;
      openingTitle.classList.remove('is-switching');
      if (openingDesc) openingDesc.classList.remove('is-switching');
    }, 240);
  }

  function startChapterRotation() {
    clearInterval(chapterTimer);
    chapterTimer = setInterval(() => {
      setChapter((activeChapterIdx + 1) % CHAPTERS.length, true);
    }, 6000);
  }

  pillarBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-chapter'));
      setChapter(idx, true);
      startChapterRotation();
    });
  });

  // Cinema timecode ticker
  if (openingTimecode) {
    let framesCount = 0;
    setInterval(() => {
      framesCount = (framesCount + 1) % (60 * 60 * 60);
      const ff = String(framesCount % 30).padStart(2, '0');
      const totalSec = Math.floor(framesCount / 30);
      const ss = String(totalSec % 60).padStart(2, '0');
      const mm = String(Math.floor(totalSec / 60) % 60).padStart(2, '0');
      openingTimecode.textContent = `TC 00:${mm}:${ss}:${ff}`;
    }, 100);
  }

  // Dark header sync over opening + trends sections
  const trendsSection = document.getElementById('trends');
  function syncHeaderTheme() {
    if (!headerEl || !openingSection) return;
    const darkEndEl = trendsSection || openingSection;
    const darkBottom = darkEndEl.getBoundingClientRect().bottom;
    headerEl.classList.toggle('is-over-dark', darkBottom > 72);
  }
  window.addEventListener('scroll', syncHeaderTheme, { passive: true });
  syncHeaderTheme();

  /* =========================================================
     4. <오늘의 트렌드> Daily Medical Video Ranking System
     ========================================================= */
  const spotlightsEl = document.getElementById('trendSpotlights');
  const trendListEl = document.getElementById('trendList');
  const liveLabelEl = document.getElementById('trendsLiveLabel');
  const updatedAtEl = document.getElementById('trendsUpdatedAt');
  const countdownEl = document.getElementById('trendsCountdown');
  const noticeEl = document.getElementById('trendsNotice');
  const platformTabsEl = document.getElementById('platformTabs');
  const sortToggleEl = document.getElementById('sortToggle');
  const specialtyChipsEl = document.getElementById('specialtyChips');

  const trendModal = document.getElementById('trendModal');
  const trendModalImg = document.getElementById('trendModalImg');
  const trendModalPlatform = document.getElementById('trendModalPlatform');
  const trendModalTitle = document.getElementById('trendModalTitle');
  const trendModalChannel = document.getElementById('trendModalChannel');
  const trendModalViews = document.getElementById('trendModalViews');
  const trendModalLikes = document.getElementById('trendModalLikes');
  const trendModalEng = document.getElementById('trendModalEng');
  const trendModalHook = document.getElementById('trendModalHook');
  const trendModalCompliance = document.getElementById('trendModalCompliance');
  const trendModalTip = document.getElementById('trendModalTip');
  const trendModalWatch = document.getElementById('trendModalWatch');
  const trendModalCta = document.getElementById('trendModalCta');

  let trendItems = [];
  let selectedPlatform = 'all';
  let selectedSort = 'views'; // 'views' | 'recent'
  let selectedSpecialty = 'all';

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatUpdatedDate(isoStr) {
    try {
      const d = new Date(isoStr);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${y}.${m}.${day} ${hh}:${mm} KST 기준`;
    } catch {
      return '오늘 오전 09:00 KST 기준';
    }
  }

  // Countdown until next 09:00 KST daily refresh
  function updateDailyCountdown() {
    if (!countdownEl) return;
    const now = new Date();
    const next = new Date(now);
    next.setHours(9, 0, 0, 0);
    if (now >= next) {
      next.setDate(next.getDate() + 1);
    }
    const diffSec = Math.max(0, Math.floor((next - now) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    const s = String(diffSec % 60).padStart(2, '0');
    countdownEl.textContent = `다음 일일 랭킹 갱신까지 ${h}:${m}:${s}`;
  }

  function renderSpotlights() {
    if (!spotlightsEl || !trendItems.length) return;

    const ytShorts = trendItems
      .filter((i) => i.platform === 'youtube_shorts')
      .sort((a, b) => b.views - a.views);
    const allShorts = trendItems
      .filter((i) => i.format === 'short')
      .sort((a, b) => b.views - a.views);

    // 1) Prioritize real live YouTube Shorts #1 if available, otherwise overall short #1
    const topShort = ytShorts[0] || allShorts[0];
    const usedIds = new Set(topShort ? [topShort.id] : []);

    // 2) Top recently uploaded (<= 48h), excluding #1 to avoid duplicates
    const recentHot =
      [...trendItems]
        .filter((i) => i.uploaded_hours_ago <= 48 && !usedIds.has(i.id))
        .sort((a, b) => b.views - a.views)[0] ||
      allShorts.find((i) => !usedIds.has(i.id));
    if (recentHot) usedIds.add(recentHot.id);

    // 3) Top YouTube Long-form #1
    const topLong =
      [...trendItems]
        .filter((i) => i.platform === 'youtube_long' && !usedIds.has(i.id))
        .sort((a, b) => b.views - a.views)[0] ||
      trendItems.find((i) => !usedIds.has(i.id));

    const cards = [
      {
        item: topShort,
        crownClass: '',
        cardClass: 'spotlight-card--crown',
        label: ytShorts[0] ? '🥇 유튜브 쇼츠 조회수 1등' : '🥇 오늘의 숏폼 조회수 1등',
      },
      {
        item: recentHot,
        crownClass: 'spotlight-card__crown--hot',
        cardClass: '',
        label: '🔥 최근 업로드 조회수 1등',
      },
      {
        item: topLong,
        crownClass: 'spotlight-card__crown--long',
        cardClass: '',
        label: '🎬 유튜브 롱폼 조회수 1등',
      },
    ].filter((c) => Boolean(c.item));

    spotlightsEl.innerHTML = cards
      .map(({ item, crownClass, cardClass, label }) => `
        <button type="button" class="spotlight-card ${cardClass}" data-open-trend="${escapeHtml(item.id)}">
          <div class="spotlight-card__media">
            <img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <span class="spotlight-card__crown ${crownClass}">${label}</span>
            <span class="spotlight-card__duration">${escapeHtml(item.duration)}</span>
          </div>
          <div class="spotlight-card__body">
            <div class="spotlight-card__meta">
              <span class="platform-chip platform-chip--${escapeHtml(item.platform)}">
                <span class="platform-chip__dot"></span>
                ${escapeHtml(item.platform_label)} · ${escapeHtml(item.specialty)}
              </span>
              <span class="spotlight-card__views">조회수 ${escapeHtml(item.views_display)}</span>
            </div>
            <h3 class="spotlight-card__title">${escapeHtml(item.title)}</h3>
            <div class="spotlight-card__channel">${escapeHtml(item.channel)} · ${escapeHtml(item.uploaded_label)} · 좋아요 ${escapeHtml(item.likes_display)}</div>
            <p class="spotlight-card__insight">
              <strong>터진 포인트:</strong> ${escapeHtml(item.hook_point)}
            </p>
          </div>
        </button>
      `)
      .join('');
  }

  function renderRankingList() {
    if (!trendListEl) return;

    let filtered = trendItems.filter((item) => {
      if (selectedPlatform !== 'all' && item.platform !== selectedPlatform) return false;
      if (selectedSpecialty !== 'all' && item.specialty !== selectedSpecialty) return false;
      return true;
    });

    if (selectedSort === 'recent') {
      // Recent uploads (<= 48h) prioritized by highest views first
      filtered = [...filtered].sort((a, b) => {
        const aRecent = a.uploaded_hours_ago <= 48 ? 1 : 0;
        const bRecent = b.uploaded_hours_ago <= 48 ? 1 : 0;
        if (bRecent !== aRecent) return bRecent - aRecent;
        return b.views - a.views;
      });
    } else {
      filtered = [...filtered].sort((a, b) => b.views - a.views);
    }

    if (!filtered.length) {
      trendListEl.innerHTML = `
        <div class="trend-row" style="grid-template-columns:1fr;text-align:center;padding:34px;">
          <p style="color:rgba(255,255,255,0.68);">선택하신 조건에 해당하는 오늘의 병원 영상이 없습니다. 다른 플랫폼이나 진료과를 선택해 보세요.</p>
        </div>
      `;
      return;
    }

    trendListEl.innerHTML = filtered
      .map((item, idx) => {
        const rank = idx + 1;
        const rankClass = rank <= 3 ? `is-top-${rank}` : '';
        const newBadge =
          item.uploaded_hours_ago <= 48
            ? `<span class="trend-new-pill">NEW · ${escapeHtml(item.uploaded_label)}</span>`
            : '';

        return `
          <article class="trend-row">
            <div class="trend-row__rank ${rankClass}">${String(rank).padStart(2, '0')}</div>
            <div class="trend-row__thumb">
              <img src="${escapeHtml(item.thumbnail)}" alt="${escapeHtml(item.title)}" loading="lazy" />
              <span class="trend-row__dur">${escapeHtml(item.duration)}</span>
            </div>
            <div class="trend-row__info">
              <div class="trend-row__tags">
                <span class="platform-chip platform-chip--${escapeHtml(item.platform)}">
                  <span class="platform-chip__dot"></span>
                  ${escapeHtml(item.platform_label)}
                </span>
                <span class="trend-specialty">${escapeHtml(item.specialty)}</span>
                ${newBadge}
              </div>
              <h4 class="trend-row__title">${escapeHtml(item.title)}</h4>
              <p class="trend-row__sub">${escapeHtml(item.channel)} · ${escapeHtml(item.uploaded_label)} · 참여율 ${escapeHtml(item.engagement_rate)}</p>
            </div>
            <div class="trend-row__right">
              <div class="trend-row__stats">
                <span class="trend-row__views">${escapeHtml(item.views_display)}회</span>
                <span class="trend-row__likes">좋아요 ${escapeHtml(item.likes_display)}</span>
              </div>
              <button type="button" class="btn btn--glass btn--sm" data-open-trend="${escapeHtml(item.id)}">
                터진 비밀 분석
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function openTrendModal(id) {
    const item = trendItems.find((x) => x.id === id);
    if (!item || !trendModal) return;

    trendModalImg.src = item.thumbnail;
    trendModalImg.alt = item.title;
    trendModalPlatform.textContent = `${item.platform_label} · ${item.specialty} · ${item.uploaded_label}`;
    trendModalTitle.textContent = item.title;
    trendModalChannel.textContent = `${item.channel} (${item.duration})`;
    trendModalViews.textContent = `${item.views_display}회`;
    trendModalLikes.textContent = item.likes_display;
    trendModalEng.textContent = item.engagement_rate;
    trendModalHook.textContent = item.hook_point;
    trendModalCompliance.textContent = item.compliance_point;
    trendModalTip.textContent = item.apply_tip;

    if (trendModalWatch) {
      if (item.url && /^https?:\/\//i.test(item.url)) {
        trendModalWatch.href = item.url;
        trendModalWatch.classList.remove('is-hidden');
      } else {
        trendModalWatch.href = '#';
        trendModalWatch.classList.add('is-hidden');
      }
    }

    trendModal.classList.add('is-open');
    trendModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeTrendModal() {
    if (!trendModal) return;
    trendModal.classList.remove('is-open');
    trendModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  // Event bindings for Trends UI
  if (platformTabsEl) {
    platformTabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-platform]');
      if (!btn) return;
      selectedPlatform = btn.getAttribute('data-platform');
      platformTabsEl.querySelectorAll('.platform-tab').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderRankingList();
    });
  }

  if (sortToggleEl) {
    sortToggleEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sort]');
      if (!btn) return;
      selectedSort = btn.getAttribute('data-sort');
      sortToggleEl.querySelectorAll('.sort-toggle__btn').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderRankingList();
    });
  }

  if (specialtyChipsEl) {
    specialtyChipsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-specialty]');
      if (!btn) return;
      selectedSpecialty = btn.getAttribute('data-specialty');
      specialtyChipsEl.querySelectorAll('.specialty-chip').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      renderRankingList();
    });
  }

  document.addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-trend]');
    if (openBtn) {
      openTrendModal(openBtn.getAttribute('data-open-trend'));
      return;
    }
    if (trendModal && trendModal.classList.contains('is-open')) {
      const closeTarget = e.target.closest('[data-close-trend-modal]');
      if (closeTarget) closeTrendModal();
    }
  });

  if (trendModalCta) {
    trendModalCta.addEventListener('click', () => {
      closeTrendModal();
      const pricing = document.getElementById('pricing');
      if (pricing) pricing.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && trendModal && trendModal.classList.contains('is-open')) {
      closeTrendModal();
    }
  });

  async function loadTrends() {
    let payload = FALLBACK_TRENDS;
    try {
      const res = await fetch('data/trends.json', { cache: 'no-store' });
      if (res.ok) {
        payload = await res.json();
      }
    } catch {
      // Fallback already assigned
    }

    trendItems = Array.isArray(payload.items) ? payload.items : [];
    if (liveLabelEl) {
      liveLabelEl.textContent =
        payload.data_mode === 'live_youtube_plus_social'
          ? 'LIVE · YouTube API 매일 09:00 자동 연동'
          : '매일 오전 09:00 자동 업데이트';
    }
    if (updatedAtEl) updatedAtEl.textContent = formatUpdatedDate(payload.updated_at);
    if (noticeEl && payload.data_notice) noticeEl.textContent = payload.data_notice;

    renderSpotlights();
    renderRankingList();
    updateDailyCountdown();
    setInterval(updateDailyCountdown, 1000);
  }

  /* =========================================================
     Initialize
     ========================================================= */
  setChapter(0, false);
  startChapterRotation();
  loadTrends();
})();
