/* SONFORM Payment Confirmation Handler (Strict CSP compliant) */
(async () => {
  'use strict';

  const cfg = window.SONFORM_CONFIG || {};
  const statusIcon = document.getElementById('statusIcon');
  const statusTitle = document.getElementById('statusTitle');
  const statusDesc = document.getElementById('statusDesc');
  const receiptBox = document.getElementById('receiptBox');
  const resultActions = document.getElementById('resultActions');

  function showError(title, desc) {
    statusIcon.textContent = '⚠️';
    statusTitle.textContent = title;
    statusDesc.textContent = desc;
    resultActions.innerHTML = `
      <a href="index.html#pricing" class="btn btn--primary btn--md">가격표로 돌아가기</a>
      <a href="index.html" class="btn btn--outline btn--md">홈으로</a>
    `;
  }

  const params = new URLSearchParams(window.location.search);
  const paymentKey = params.get('paymentKey');
  const orderId = params.get('orderId');
  const amount = Number(params.get('amount'));

  if (!paymentKey || !orderId || !Number.isInteger(amount) || amount <= 0) {
    showError('잘못된 결제 접근입니다.', '필수 결제 검증 정보가 누락되었습니다.');
    return;
  }

  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || !window.supabase) {
    showError('서버 설정이 필요합니다.', 'js/config.js에 Supabase URL과 Anon Key를 설정해 주세요.');
    return;
  }

  try {
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const {
      data: { session },
    } = await sb.auth.getSession();

    if (!session) {
      showError('로그인이 필요합니다.', '결제 승인을 완료하려면 먼저 손폼 계정으로 로그인해 주세요.');
      return;
    }

    const { data, error } = await sb.functions.invoke('confirm-payment', {
      body: { paymentKey, orderId, amount },
    });

    if (error || !data || data.error) {
      const msg = data?.error || error?.message || '결제 승인 검증 중 오류가 발생했습니다.';
      showError('결제 승인에 실패했습니다.', msg);
      return;
    }

    statusIcon.textContent = '✅';
    statusTitle.textContent = '결제가 안전하게 완료되었습니다!';
    statusDesc.textContent = '담당자가 확인 후 영업일 24시간 내에 킥오프 일정을 안내해 드리겠습니다.';

    document.getElementById('rcptOrderId').textContent = data.orderId || orderId;
    document.getElementById('rcptOrderName').textContent = data.orderName || '-';
    document.getElementById('rcptAmount').textContent = `${Number(data.amount).toLocaleString('ko-KR')}원`;
    document.getElementById('rcptMethod').textContent = data.method || '온라인 결제';

    const d = data.approvedAt ? new Date(data.approvedAt) : new Date();
    document.getElementById('rcptApprovedAt').textContent = Number.isNaN(d.getTime())
      ? '-'
      : d.toLocaleString('ko-KR');

    receiptBox.classList.remove('is-hidden');

    resultActions.textContent = '';
    if (data.receiptUrl && /^https:\/\//i.test(data.receiptUrl)) {
      const rcptLink = document.createElement('a');
      rcptLink.href = data.receiptUrl;
      rcptLink.target = '_blank';
      rcptLink.rel = 'noopener noreferrer';
      rcptLink.className = 'btn btn--outline btn--md';
      rcptLink.textContent = '매출전표(영수증) 보기 ↗';
      resultActions.appendChild(rcptLink);
    }

    const homeLink = document.createElement('a');
    homeLink.href = 'index.html';
    homeLink.className = 'btn btn--primary btn--md';
    homeLink.textContent = '손폼 홈으로 돌아가기';
    resultActions.appendChild(homeLink);
  } catch (err) {
    console.error(err);
    showError('결제 확인 중 오류가 발생했습니다.', '네트워크 상태를 확인하시거나 고객센터로 문의해 주세요.');
  }
})();
