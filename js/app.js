/* =========================================================
   SONFORM (손폼) — Secure Production Frontend Logic
   - Authentication: Supabase Auth (bcrypt + JWT, zero local passwords)
   - Pricing Gate: Loaded strictly from Supabase `products` via RLS
   - Payments: Toss Payments v2 SDK + Server-Verified Edge Functions
   - Inquiries: Saved to Supabase `inquiries` table
   ========================================================= */

(() => {
  'use strict';

  const cfg = window.SONFORM_CONFIG || {};
  const isBackendConfigured = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    window.supabase
  );
  const sb = isBackendConfigured
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY)
    : null;

  // Authoritative product map populated ONLY from Supabase DB after login
  let productMap = {};
  let currentUser = null;
  let currentProfile = null;
  let selectedProductCode = null;
  let isPaymentBusy = false;

  // Hero 9:16 Preview Slides
  const PREVIEW_SLIDES = [
    {
      themeClass: '',
      image: 'assets/images/hero-main.jpg',
      alt: '손폼 숏폼 제작 스튜디오 프리뷰',
      platform: 'YOUTUBE SHORTS',
      badge: '올인원 패키지 2 · 3개월차',
      title: '초반 3초에 멈추는<br />알고리즘 숏폼 설계',
      sub: '기획 · 촬영/AI · 편집 · 채널 운영까지 한 번에',
      likes: '48.2K',
      comments: '1,240',
      meta: '누적 조회수 210만+ 달성',
    },
    {
      themeClass: 'theme-reels',
      image: 'assets/images/hero-beauty.jpg',
      alt: '손폼 브랜드 릴스 연출 프리뷰',
      platform: 'INSTAGRAM REELS',
      badge: '트렌디 감각 · 브랜드 릴스',
      title: '저장하고 공유하게 만드는<br />감각적인 릴스 연출',
      sub: '트렌드 사운드 · 키네틱 자막 · 전환 유도 구조',
      likes: '63.9K',
      comments: '2,180',
      meta: '팔로워 3개월 +18,400 증가',
    },
    {
      themeClass: 'theme-ai',
      image: 'assets/images/ai-abstract.jpg',
      alt: '손폼 AI 숏폼 아트워크 프리뷰',
      platform: 'AI MOBILE VIDEO',
      badge: 'AI 제작 · 고효율 숏폼',
      title: '촬영 부담은 줄이고<br />시각적 임팩트는 극대화',
      sub: 'AI 비주얼 생성 + 전문 컷편집으로 빠른 제작',
      likes: '31.5K',
      comments: '890',
      meta: '단품 기획+제작 & 패키지 모두 지원',
    },
  ];

  // DOM References
  const header = document.getElementById('header');
  const headerActions = document.getElementById('headerActions');
  const mobileAuthActions = document.getElementById('mobileAuthActions');
  const menuToggle = document.getElementById('menuToggle');
  const mobileNav = document.getElementById('mobileNav');

  const authModal = document.getElementById('authModal');
  const inquiryModal = document.getElementById('inquiryModal');
  const authModalTitle = document.getElementById('authModalTitle');
  const authModalSubtitle = document.getElementById('authModalSubtitle');
  const tabSignup = document.getElementById('tabSignup');
  const tabLogin = document.getElementById('tabLogin');
  const signupForm = document.getElementById('signupForm');
  const loginForm = document.getElementById('loginForm');
  const signupError = document.getElementById('signupError');
  const loginError = document.getElementById('loginError');
  const signupPhone = document.getElementById('signupPhone');

  const inquiryForm = document.getElementById('inquiryForm');
  const inquiryProduct = document.getElementById('inquiryProduct');
  const inquiryBrand = document.getElementById('inquiryBrand');
  const inquiryMessage = document.getElementById('inquiryMessage');

  const gateBannerIcon = document.getElementById('gateBannerIcon');
  const gateBannerTitle = document.getElementById('gateBannerTitle');
  const gateBannerDesc = document.getElementById('gateBannerDesc');
  const gateBannerAction = document.getElementById('gateBannerAction');
  const heroPriceBtn = document.getElementById('heroPriceBtn');
  const finalCtaBtn = document.getElementById('finalCtaBtn');

  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  let previewIndex = 0;
  let previewTimer = null;

  /* =========================================================
     Helpers
     ========================================================= */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 3600);
  }

  function formatDisplayPriceHtml(prod) {
    const safePrice = escapeHtml(prod.display_price);
    const safeUnit = escapeHtml(prod.unit_label || '');
    if (prod.category === 'package' && prod.display_price.endsWith('만원')) {
      const numPart = escapeHtml(prod.display_price.replace('만원', ''));
      return `${numPart}<span>만원</span>`;
    }
    return safeUnit ? `${safePrice}<span> ${safeUnit}</span>` : safePrice;
  }

  function getUserDisplayName() {
    if (currentProfile?.name) return currentProfile.name;
    if (currentUser?.user_metadata?.name) return currentUser.user_metadata.name;
    if (currentUser?.email) return currentUser.email.split('@')[0];
    return '회원';
  }

  /* =========================================================
     Fetch Member-Only Prices & Profile from Supabase (RLS)
     ========================================================= */
  async function loadMemberData(user) {
    if (!sb || !user) {
      productMap = {};
      currentProfile = null;
      return;
    }

    const [profileRes, productsRes] = await Promise.all([
      sb.from('profiles').select('name, email, phone, role').eq('id', user.id).maybeSingle(),
      sb.from('products').select('*').eq('is_active', true).order('sort_order', { ascending: true }),
    ]);

    currentProfile = profileRes.data || null;
    productMap = {};
    if (Array.isArray(productsRes.data)) {
      productsRes.data.forEach((p) => {
        productMap[p.code] = p;
      });
    }
  }

  function syncAuthUI() {
    const isAuth = Boolean(currentUser);
    document.body.classList.toggle('is-authenticated', isAuth);

    // Hydrate prices ONLY from DB response (never hardcoded in client JS)
    document.querySelectorAll('[data-price-key]').forEach((el) => {
      const code = el.getAttribute('data-price-key');
      const prod = productMap[code];
      if (isAuth && prod) {
        el.innerHTML = formatDisplayPriceHtml(prod);
      } else {
        el.textContent = '';
      }
    });

    if (isAuth) {
      const safeName = escapeHtml(getUserDisplayName());
      const adminBtn =
        currentProfile?.role === 'admin'
          ? '<a href="admin.html" class="btn btn--outline btn--sm">관리자</a>'
          : '';

      headerActions.innerHTML = `
        <div class="user-pill">
          <span class="user-pill__dot" aria-hidden="true"></span>
          <span>${safeName}님</span>
          <span class="user-pill__badge">가격 공개됨</span>
        </div>
        ${adminBtn}
        <button type="button" class="btn btn--ghost btn--sm" data-logout>로그아웃</button>
      `;

      mobileAuthActions.innerHTML = `
        <div class="user-pill" style="justify-content:center;">
          <span class="user-pill__dot" aria-hidden="true"></span>
          <span>${safeName}님 (가격 열람 가능)</span>
        </div>
        ${currentProfile?.role === 'admin' ? '<a href="admin.html" class="btn btn--outline btn--full">관리자 페이지</a>' : ''}
        <button type="button" class="btn btn--outline btn--full" data-logout>로그아웃</button>
      `;

      gateBannerIcon.textContent = '✓';
      gateBannerTitle.textContent = `${getUserDisplayName()}님, 손폼 전체 가격표가 공개되었습니다.`;
      gateBannerDesc.textContent = '원하시는 서비스를 바로 결제하시거나, 먼저 1:1 상담을 신청하실 수 있습니다.';
      gateBannerAction.innerHTML = `
        <button type="button" class="btn btn--dark btn--md" data-inquire-key="pkg2">
          맞춤 상담 신청하기
        </button>
      `;

      heroPriceBtn.querySelector('span').textContent = '공개된 가격표 보기';
      finalCtaBtn.textContent = '공개된 가격표 확인하기';
    } else {
      headerActions.innerHTML = `
        <button type="button" class="btn btn--ghost btn--sm" data-open-auth="login">로그인</button>
        <button type="button" class="btn btn--primary btn--sm" data-open-auth="signup">
          <svg class="icon-sm" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" stroke-width="1.7"/>
            <path d="M7 9V6.5a3 3 0 0 1 6 0V9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
          </svg>
          가격 보기
        </button>
      `;

      mobileAuthActions.innerHTML = `
        <button type="button" class="btn btn--outline btn--full" data-open-auth="login">로그인</button>
        <button type="button" class="btn btn--primary btn--full" data-open-auth="signup">무료가입하고 가격 보기</button>
      `;

      gateBannerIcon.textContent = '🔒';
      if (!isBackendConfigured) {
        gateBannerTitle.textContent = '서버 연결 설정(js/config.js)을 완료하면 보안 가격표가 활성화됩니다.';
        gateBannerDesc.textContent = 'SETUP_SECURITY_GUIDE.md 안내에 따라 Supabase 공개 키와 토스페이먼츠 클라이언트 키를 입력해 주세요.';
      } else {
        gateBannerTitle.textContent = '회원가입 후 모든 가격표를 바로 확인하실 수 있습니다.';
        gateBannerDesc.textContent = '10초 무료 가입만으로 단품 및 올인원 패키지 전체 금액과 혜택을 투명하게 공개합니다.';
      }
      gateBannerAction.innerHTML = `
        <button type="button" class="btn btn--primary btn--md" data-open-auth="signup">
          무료가입하고 가격 보기
        </button>
      `;

      heroPriceBtn.querySelector('span').textContent = '가격 보기';
      finalCtaBtn.textContent = '회원가입하고 가격 보기';
    }
  }

  /* =========================================================
     Modal Controls
     ========================================================= */
  function openModal(modal) {
    closeMobileNav();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal(modal) {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (!authModal.classList.contains('is-open') && !inquiryModal.classList.contains('is-open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function switchAuthTab(mode) {
    const isSignup = mode === 'signup';
    tabSignup.classList.toggle('is-active', isSignup);
    tabSignup.setAttribute('aria-selected', String(isSignup));
    tabLogin.classList.toggle('is-active', !isSignup);
    tabLogin.setAttribute('aria-selected', String(!isSignup));

    signupForm.classList.toggle('is-hidden', !isSignup);
    loginForm.classList.toggle('is-hidden', isSignup);
    signupError.textContent = '';
    loginError.textContent = '';

    if (isSignup) {
      authModalTitle.innerHTML = '10초 무료 가입하고<br />전체 가격표를 확인하세요';
      authModalSubtitle.textContent = '가입 즉시 단품 및 올인원 패키지 가격표가 모두 공개됩니다.';
    } else {
      authModalTitle.innerHTML = '손폼 회원 로그인';
      authModalSubtitle.textContent = '가입하신 이메일로 로그인하고 전체 가격표를 확인하세요.';
    }
  }

  function openAuthModal(mode = 'signup') {
    switchAuthTab(mode);
    openModal(authModal);
    setTimeout(() => {
      const firstInput =
        mode === 'signup'
          ? document.getElementById('signupName')
          : document.getElementById('loginEmail');
      if (firstInput) firstInput.focus();
    }, 120);
  }

  function openInquiryModal(productCode) {
    if (!currentUser) {
      openAuthModal('signup');
      return;
    }
    selectedProductCode = productCode;
    const prod = productMap[productCode];
    inquiryProduct.value = prod
      ? `${prod.name} (${prod.display_price}${prod.unit_label ? ' ' + prod.unit_label : ''})`
      : '맞춤 상담';
    inquiryBrand.value = '';
    inquiryMessage.value = '';
    openModal(inquiryModal);
    setTimeout(() => inquiryBrand.focus(), 120);
  }

  /* =========================================================
     Phone Input Formatter
     ========================================================= */
  signupPhone.addEventListener('input', (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
    if (digits.length < 4) {
      e.target.value = digits;
    } else if (digits.length < 8) {
      e.target.value = `${digits.slice(0, 3)}-${digits.slice(3)}`;
    } else {
      e.target.value = `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
    }
  });

  /* =========================================================
     Supabase Auth: Signup & Login
     ========================================================= */
  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    signupError.textContent = '';

    if (!sb) {
      signupError.textContent = '서버(Supabase)가 아직 연결되지 않았습니다. js/config.js를 설정해 주세요.';
      return;
    }

    const name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim().toLowerCase();
    const phone = signupPhone.value.trim();
    const password = document.getElementById('signupPassword').value;
    const interest = document.getElementById('signupInterest').value;

    if (!name || !email || !phone || password.length < 6) {
      signupError.textContent = '필수 항목을 모두 입력해 주세요. (비밀번호 6자 이상)';
      return;
    }

    const submitBtn = signupForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = '안전하게 가입 처리 중...';

    try {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: {
          data: { name, phone, interest },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          signupError.textContent = '이미 가입된 이메일입니다. 로그인 탭에서 로그인해 주세요.';
        } else {
          signupError.textContent = error.message || '회원가입 중 오류가 발생했습니다.';
        }
        return;
      }

      if (data.session && data.user) {
        currentUser = data.user;
        await loadMemberData(data.user);
        syncAuthUI();
        signupForm.reset();
        closeModal(authModal);
        showToast(`환영합니다, ${name}님! 전체 가격표가 공개되었습니다.`);
        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        // Email confirmation enabled in Supabase Auth settings
        signupForm.reset();
        closeModal(authModal);
        showToast('인증 메일을 발송했습니다! 이메일 인증 후 로그인하면 가격표가 열립니다.');
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '가입 완료하고 가격 바로 보기';
    }
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.textContent = '';

    if (!sb) {
      loginError.textContent = '서버(Supabase)가 아직 연결되지 않았습니다. js/config.js를 설정해 주세요.';
      return;
    }

    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;

    const submitBtn = loginForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = '로그인 확인 중...';

    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });

      if (error || !data.user) {
        loginError.textContent = '이메일 또는 비밀번호가 올바르지 않거나 이메일 인증이 완료되지 않았습니다.';
        return;
      }

      currentUser = data.user;
      await loadMemberData(data.user);
      syncAuthUI();
      loginForm.reset();
      closeModal(authModal);
      showToast(`${getUserDisplayName()}님, 환영합니다! 전체 가격표가 열렸습니다.`);
      document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '로그인하고 가격 보기';
    }
  });

  /* =========================================================
     Consultation Inquiry Submission (Supabase DB)
     ========================================================= */
  inquiryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!sb || !currentUser) {
      openAuthModal('login');
      return;
    }

    const submitBtn = inquiryForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = '안전하게 접수 중...';

    try {
      const { error } = await sb.from('inquiries').insert({
        user_id: currentUser.id,
        customer_name: getUserDisplayName(),
        customer_email: currentProfile?.email || currentUser.email || '',
        customer_phone: currentProfile?.phone || currentUser.user_metadata?.phone || '',
        product_code: productMap[selectedProductCode] ? selectedProductCode : null,
        product_label: inquiryProduct.value,
        brand: inquiryBrand.value.trim(),
        message: inquiryMessage.value.trim(),
        status: 'new',
        memo: '',
      });

      if (error) {
        console.error('Inquiry insert error:', error);
        showToast('상담 접수 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      closeModal(inquiryModal);
      showToast('상담 신청이 안전하게 접수되었습니다! 영업일 24시간 내에 연락드리겠습니다.');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '상담 신청 접수하기';
    }
  });

  /* =========================================================
     Secure Checkout Flow (Server create-order -> Toss v2 SDK)
     ========================================================= */
  async function startCheckout(productCode) {
    if (isPaymentBusy) return;

    if (!sb || !currentUser) {
      openAuthModal('signup');
      return;
    }

    if (!cfg.TOSS_CLIENT_KEY) {
      showToast('토스페이먼츠 클라이언트 키가 설정되지 않았습니다. js/config.js를 확인해 주세요.');
      return;
    }

    if (typeof window.TossPayments !== 'function') {
      showToast('결제 SDK를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
      return;
    }

    isPaymentBusy = true;
    showToast('보안 주문을 생성하고 결제창을 여는 중입니다...');

    try {
      // 1. Create order strictly on server (client NEVER sends amount!)
      const { data: order, error } = await sb.functions.invoke('create-order', {
        body: { productCode },
      });

      if (error || !order || order.error) {
        const msg = order?.error || error?.message || '주문 생성에 실패했습니다.';
        showToast(msg);
        return;
      }

      // 2. Open Toss Payments v2 Standard Checkout Window
      const tossPayments = window.TossPayments(cfg.TOSS_CLIENT_KEY);
      const payment = tossPayments.payment({ customerKey: order.customerKey });

      const baseUrl = window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '');

      await payment.requestPayment({
        method: 'CARD',
        amount: {
          currency: 'KRW',
          value: Number(order.amount),
        },
        orderId: order.orderId,
        orderName: order.orderName,
        successUrl: `${baseUrl}/pay-success.html`,
        failUrl: `${baseUrl}/pay-fail.html`,
        customerEmail: order.customerEmail,
        customerName: order.customerName,
        customerMobilePhone: order.customerMobilePhone || undefined,
      });
    } catch (err) {
      // User closed the payment popup or error occurred
      if (err?.code !== 'USER_CANCEL') {
        console.error('Checkout error:', err);
        showToast(err?.message || '결제창 호출 중 오류가 발생했습니다.');
      }
    } finally {
      isPaymentBusy = false;
    }
  }

  /* =========================================================
     Global Event Delegation
     ========================================================= */
  document.addEventListener('click', async (e) => {
    const openAuthBtn = e.target.closest('[data-open-auth]');
    if (openAuthBtn) {
      e.preventDefault();
      openAuthModal(openAuthBtn.getAttribute('data-open-auth') || 'signup');
      return;
    }

    const viewPricingBtn = e.target.closest('[data-action="view-pricing"]');
    if (viewPricingBtn) {
      e.preventDefault();
      if (currentUser) {
        document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        openAuthModal('signup');
      }
      return;
    }

    const tabBtn = e.target.closest('[data-auth-tab]');
    if (tabBtn) {
      switchAuthTab(tabBtn.getAttribute('data-auth-tab'));
      return;
    }

    const logoutBtn = e.target.closest('[data-logout]');
    if (logoutBtn) {
      if (sb) await sb.auth.signOut();
      currentUser = null;
      currentProfile = null;
      productMap = {};
      syncAuthUI();
      closeMobileNav();
      showToast('로그아웃되었습니다. 가격표가 다시 비공개로 전환됩니다.');
      return;
    }

    const payBtn = e.target.closest('[data-pay-key]');
    if (payBtn) {
      startCheckout(payBtn.getAttribute('data-pay-key'));
      return;
    }

    const inquireBtn = e.target.closest('[data-inquire-key]');
    if (inquireBtn) {
      openInquiryModal(inquireBtn.getAttribute('data-inquire-key'));
      return;
    }

    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      const modal = closeBtn.closest('.modal');
      if (modal) closeModal(modal);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (authModal.classList.contains('is-open')) closeModal(authModal);
      if (inquiryModal.classList.contains('is-open')) closeModal(inquiryModal);
    }
  });

  /* =========================================================
     Hero 9:16 Preview Switcher
     ========================================================= */
  const phoneScreen = document.getElementById('heroPhoneScreen');
  const previewBg = document.getElementById('previewBg');
  const previewPlatform = document.getElementById('previewPlatform');
  const previewBadge = document.getElementById('previewBadge');
  const previewTitle = document.getElementById('previewTitle');
  const previewSub = document.getElementById('previewSub');
  const previewLikes = document.getElementById('previewLikes');
  const previewComments = document.getElementById('previewComments');
  const previewMeta = document.getElementById('previewMeta');
  const switcherBtns = document.querySelectorAll('.reel-switcher__btn');

  function renderPreviewSlide(idx) {
    const slide = PREVIEW_SLIDES[idx];
    if (!slide || !phoneScreen) return;
    previewIndex = idx;

    phoneScreen.classList.remove('theme-reels', 'theme-ai');
    if (slide.themeClass) phoneScreen.classList.add(slide.themeClass);

    if (previewBg && slide.image) {
      previewBg.classList.remove('is-animating');
      previewBg.src = slide.image;
      previewBg.alt = slide.alt || '손폼 숏폼 제작 프리뷰';
      void previewBg.offsetWidth;
      previewBg.classList.add('is-animating');
    }

    previewPlatform.textContent = slide.platform;
    previewBadge.textContent = slide.badge;
    previewTitle.innerHTML = slide.title;
    previewSub.textContent = slide.sub;
    previewLikes.textContent = slide.likes;
    previewComments.textContent = slide.comments;
    previewMeta.textContent = slide.meta;

    const bar = phoneScreen.querySelector('.reel-phone__progress-bar');
    if (bar) {
      bar.style.animation = 'none';
      void bar.offsetWidth;
      bar.style.animation = '';
    }

    switcherBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
    });
  }

  function startPreviewAutoRotate() {
    clearInterval(previewTimer);
    previewTimer = setInterval(() => {
      renderPreviewSlide((previewIndex + 1) % PREVIEW_SLIDES.length);
    }, 5000);
  }

  switcherBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-preview'));
      renderPreviewSlide(idx);
      startPreviewAutoRotate();
    });
  });

  /* =========================================================
     FAQ Accordion
     ========================================================= */
  document.querySelectorAll('.faq-q').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('.faq-item');
      const willOpen = !item.classList.contains('is-open');

      document.querySelectorAll('.faq-item').forEach((other) => {
        other.classList.remove('is-open');
        const q = other.querySelector('.faq-q');
        if (q) q.setAttribute('aria-expanded', 'false');
      });

      if (willOpen) {
        item.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* =========================================================
     Mobile Navigation & Sticky Header
     ========================================================= */
  function closeMobileNav() {
    menuToggle.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    mobileNav.classList.remove('is-open');
    mobileNav.setAttribute('aria-hidden', 'true');
  }

  menuToggle.addEventListener('click', () => {
    const isOpen = menuToggle.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    mobileNav.classList.toggle('is-open', isOpen);
    mobileNav.setAttribute('aria-hidden', String(!isOpen));
  });

  document.querySelectorAll('.mobile-nav__link').forEach((link) => {
    link.addEventListener('click', closeMobileNav);
  });

  window.addEventListener(
    'scroll',
    () => {
      header.classList.toggle('is-scrolled', window.scrollY > 20);
    },
    { passive: true }
  );

  /* =========================================================
     Scroll Reveal Observer
     ========================================================= */
  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  /* =========================================================
     Initialize Session
     ========================================================= */
  async function initAuth() {
    if (!sb) {
      syncAuthUI();
      return;
    }

    const {
      data: { session },
    } = await sb.auth.getSession();

    if (session?.user) {
      currentUser = session.user;
      await loadMemberData(session.user);
    }
    syncAuthUI();

    sb.auth.onAuthStateChange(async (_event, nextSession) => {
      currentUser = nextSession?.user || null;
      if (currentUser) {
        await loadMemberData(currentUser);
      } else {
        currentProfile = null;
        productMap = {};
      }
      syncAuthUI();
    });
  }

  renderPreviewSlide(0);
  startPreviewAutoRotate();
  initAuth();
})();
