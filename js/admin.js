/* =========================================================
   SONFORM Secure Admin Console Logic
   - Authenticated strictly via Supabase Auth + DB `profiles.role = 'admin'`
   - Zero hardcoded passwords
   - Manages Inquiries, Verified Orders/Payments, and Registered Members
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

  const INQUIRY_STATUS_LABELS = {
    new: '신규 접수',
    in_progress: '상담 진행중',
    done: '완료',
  };

  const ORDER_STATUS_LABELS = {
    paid: '결제 완료',
    pending: '결제 대기',
    failed: '결제 실패',
    canceled: '취소됨',
  };

  // DOM
  const adminGate = document.getElementById('adminGate');
  const adminApp = document.getElementById('adminApp');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminEmailInput = document.getElementById('adminEmail');
  const adminPasswordInput = document.getElementById('adminPassword');
  const adminLoginError = document.getElementById('adminLoginError');
  const adminLoginBtn = document.getElementById('adminLoginBtn');
  const adminLogoutBtn = document.getElementById('adminLogoutBtn');
  const adminIdentityPill = document.getElementById('adminIdentityPill');

  const kpiTotalInquiries = document.getElementById('kpiTotalInquiries');
  const kpiNewInquiries = document.getElementById('kpiNewInquiries');
  const kpiPaidRevenue = document.getElementById('kpiPaidRevenue');
  const kpiPaidCount = document.getElementById('kpiPaidCount');
  const kpiTotalUsers = document.getElementById('kpiTotalUsers');

  const tabCountInquiries = document.getElementById('tabCountInquiries');
  const tabCountPayments = document.getElementById('tabCountPayments');
  const tabCountUsers = document.getElementById('tabCountUsers');

  const panelInquiries = document.getElementById('panelInquiries');
  const panelPayments = document.getElementById('panelPayments');
  const panelUsers = document.getElementById('panelUsers');

  const inquiryList = document.getElementById('inquiryList');
  const paymentTableBody = document.getElementById('paymentTableBody');
  const userTableBody = document.getElementById('userTableBody');

  const inquirySearch = document.getElementById('inquirySearch');
  const paymentSearch = document.getElementById('paymentSearch');
  const userSearch = document.getElementById('userSearch');
  const refreshBtn = document.getElementById('refreshBtn');
  const exportCsvBtn = document.getElementById('exportCsvBtn');
  const toastEl = document.getElementById('adminToast');

  let activeTab = 'inquiries';
  let statusFilter = 'all';
  let toastTimer = null;

  let cachedInquiries = [];
  let cachedOrders = [];
  let cachedPaymentsByOrderId = {};
  let cachedUsers = [];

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

  function formatDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatKrw(amount) {
    return `${Number(amount || 0).toLocaleString('ko-KR')}원`;
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3200);
  }

  /* =========================================================
     Verify Admin Role from DB (RLS-enforced)
     ========================================================= */
  async function verifyAdminSession() {
    if (!sb) {
      adminLoginError.textContent = 'js/config.js에 Supabase URL과 Anon Key를 먼저 설정해 주세요.';
      adminGate.classList.remove('is-hidden');
      adminApp.classList.add('is-hidden');
      return false;
    }

    const {
      data: { session },
    } = await sb.auth.getSession();

    if (!session?.user) {
      adminGate.classList.remove('is-hidden');
      adminApp.classList.add('is-hidden');
      return false;
    }

    const { data: profile, error } = await sb
      .from('profiles')
      .select('name, email, role')
      .eq('id', session.user.id)
      .single();

    if (error || !profile || profile.role !== 'admin') {
      await sb.auth.signOut();
      adminGate.classList.remove('is-hidden');
      adminApp.classList.add('is-hidden');
      adminLoginError.textContent = '관리자(admin) 권한이 없는 계정입니다.';
      return false;
    }

    adminIdentityPill.textContent = `${profile.name} (관리자)`;
    adminGate.classList.add('is-hidden');
    adminApp.classList.remove('is-hidden');
    await fetchAllData();
    return true;
  }

  adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    adminLoginError.textContent = '';

    if (!sb) {
      adminLoginError.textContent = 'js/config.js에 Supabase URL과 Anon Key를 먼저 설정해 주세요.';
      return;
    }

    const email = adminEmailInput.value.trim().toLowerCase();
    const password = adminPasswordInput.value;

    adminLoginBtn.disabled = true;
    adminLoginBtn.textContent = '권한 확인 중...';

    try {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) {
        adminLoginError.textContent = '이메일 또는 비밀번호가 올바르지 않습니다.';
        return;
      }

      const ok = await verifyAdminSession();
      if (ok) {
        adminLoginForm.reset();
        showToast('관리자 권한으로 안전하게 로그인했습니다.');
      }
    } finally {
      adminLoginBtn.disabled = false;
      adminLoginBtn.textContent = '관리자 로그인';
    }
  });

  adminLogoutBtn.addEventListener('click', async () => {
    if (sb) await sb.auth.signOut();
    cachedInquiries = [];
    cachedOrders = [];
    cachedPaymentsByOrderId = {};
    cachedUsers = [];
    adminGate.classList.remove('is-hidden');
    adminApp.classList.add('is-hidden');
    showToast('관리자 로그아웃되었습니다.');
  });

  /* =========================================================
     Fetch Data from Supabase (Admin RLS)
     ========================================================= */
  async function fetchAllData() {
    if (!sb) return;

    const [inqRes, ordRes, payRes, usrRes] = await Promise.all([
      sb.from('inquiries').select('*').order('created_at', { ascending: false }),
      sb.from('orders').select('*').order('created_at', { ascending: false }),
      sb.from('payments').select('*').order('created_at', { ascending: false }),
      sb.from('profiles').select('id, name, email, phone, interest, role, created_at').order('created_at', { ascending: false }),
    ]);

    if (inqRes.error || ordRes.error || usrRes.error) {
      console.error('Admin fetch error:', { inqRes, ordRes, payRes, usrRes });
      showToast('데이터를 불러오는 중 오류가 발생했습니다.');
      return;
    }

    cachedInquiries = inqRes.data || [];
    cachedOrders = ordRes.data || [];
    cachedUsers = usrRes.data || [];
    cachedPaymentsByOrderId = {};
    (payRes.data || []).forEach((p) => {
      cachedPaymentsByOrderId[p.order_id] = p;
    });

    renderAll();
  }

  function renderAll() {
    // KPIs
    kpiTotalInquiries.textContent = cachedInquiries.length;
    kpiNewInquiries.textContent = cachedInquiries.filter((i) => i.status === 'new').length;

    const paidOrders = cachedOrders.filter((o) => o.status === 'paid');
    const paidSum = paidOrders.reduce((acc, o) => acc + Number(o.amount_krw || 0), 0);
    kpiPaidRevenue.textContent = formatKrw(paidSum);
    kpiPaidCount.textContent = `결제 완료 ${paidOrders.length}건`;

    kpiTotalUsers.textContent = cachedUsers.length;

    tabCountInquiries.textContent = cachedInquiries.length;
    tabCountPayments.textContent = cachedOrders.length;
    tabCountUsers.textContent = cachedUsers.length;

    renderInquiries();
    renderPayments();
    renderUsers();
  }

  function renderInquiries() {
    const q = inquirySearch.value.trim().toLowerCase();
    const filtered = cachedInquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.customer_name,
        item.customer_phone,
        item.customer_email,
        item.product_label,
        item.brand,
        item.message,
        item.memo,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (filtered.length === 0) {
      inquiryList.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">${cachedInquiries.length ? '🔍' : '📭'}</div>
          <h3>${cachedInquiries.length ? '조건에 맞는 상담문의가 없습니다.' : '아직 접수된 상담문의가 없습니다.'}</h3>
          <p>고객이 홈페이지에서 상담 신청을 접수하면 이곳에 실시간으로 표시됩니다.</p>
        </div>
      `;
      return;
    }

    inquiryList.innerHTML = filtered
      .map((item) => {
        const statusClass =
          item.status === 'done'
            ? 'is-done'
            : item.status === 'in_progress'
              ? 'is-progress'
              : 'is-new';
        const safeId = escapeHtml(item.id);
        return `
          <article class="inquiry-card ${statusClass}" data-id="${safeId}">
            <div class="inquiry-card__top">
              <div>
                <div class="inquiry-card__meta">
                  <span class="status-badge status-badge--${escapeHtml(item.status)}">
                    ${INQUIRY_STATUS_LABELS[item.status] || escapeHtml(item.status)}
                  </span>
                  <span class="inquiry-card__date">${escapeHtml(formatDate(item.created_at))}</span>
                </div>
                <h3 class="inquiry-card__product">${escapeHtml(item.product_label)}</h3>
              </div>

              <div class="inquiry-card__controls">
                <select class="status-select" data-status-select="${safeId}" aria-label="진행 상태 변경">
                  <option value="new" ${item.status === 'new' ? 'selected' : ''}>신규 접수</option>
                  <option value="in_progress" ${item.status === 'in_progress' ? 'selected' : ''}>상담 진행중</option>
                  <option value="done" ${item.status === 'done' ? 'selected' : ''}>완료</option>
                </select>
                <button type="button" class="btn-danger-ghost" data-delete-inquiry="${safeId}">삭제</button>
              </div>
            </div>

            <div class="inquiry-card__customer">
              <div class="customer-item"><span>담당자</span><strong>${escapeHtml(item.customer_name)}</strong></div>
              <div class="customer-item">
                <span>연락처</span><strong>${escapeHtml(item.customer_phone)}</strong>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(item.customer_phone)}">복사</button>
              </div>
              <div class="customer-item">
                <span>이메일</span><strong>${escapeHtml(item.customer_email)}</strong>
                <button type="button" class="copy-btn" data-copy="${escapeHtml(item.customer_email)}">복사</button>
              </div>
              <div class="customer-item"><span>브랜드/채널</span><strong>${escapeHtml(item.brand || '-')}</strong></div>
            </div>

            <div class="inquiry-card__message">${escapeHtml(item.message)}</div>

            <div class="inquiry-card__memo">
              <input
                type="text"
                placeholder="내부 상담 메모를 입력하고 저장하세요"
                value="${escapeHtml(item.memo || '')}"
                data-memo-input="${safeId}"
              />
              <button type="button" class="btn btn--outline btn--sm" data-save-memo="${safeId}">메모 저장</button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderPayments() {
    const q = paymentSearch.value.trim().toLowerCase();
    const filtered = cachedOrders.filter((o) => {
      if (!q) return true;
      return [o.order_id, o.order_name, o.customer_name, o.customer_phone, o.customer_email, o.status]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (filtered.length === 0) {
      paymentTableBody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding:42px; color:var(--text-muted);">
            ${cachedOrders.length === 0 ? '아직 결제 주문 내역이 없습니다.' : '검색 결과가 없습니다.'}
          </td>
        </tr>
      `;
      return;
    }

    paymentTableBody.innerHTML = filtered
      .map((o) => {
        const pay = cachedPaymentsByOrderId[o.order_id];
        const badgeType =
          o.status === 'paid' ? 'done' : o.status === 'pending' ? 'in_progress' : 'new';
        const receiptLink =
          pay?.receipt_url && /^https:\/\//i.test(pay.receipt_url)
            ? `<a href="${escapeHtml(pay.receipt_url)}" target="_blank" rel="noopener noreferrer" class="copy-btn">영수증 ↗</a>`
            : '-';

        return `
          <tr>
            <td>${escapeHtml(formatDate(o.paid_at || o.created_at))}</td>
            <td><span class="status-badge status-badge--${badgeType}">${ORDER_STATUS_LABELS[o.status] || escapeHtml(o.status)}</span></td>
            <td><code>${escapeHtml(o.order_id)}</code></td>
            <td><strong>${escapeHtml(o.order_name)}</strong></td>
            <td><strong>${escapeHtml(formatKrw(o.amount_krw))}</strong></td>
            <td>${escapeHtml(o.customer_name)}</td>
            <td>${escapeHtml(o.customer_phone)}</td>
            <td>${receiptLink}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderUsers() {
    const q = userSearch.value.trim().toLowerCase();
    const filtered = cachedUsers.filter((u) => {
      if (!q) return true;
      return [u.name, u.email, u.phone, u.interest, u.role].join(' ').toLowerCase().includes(q);
    });

    if (filtered.length === 0) {
      userTableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:42px; color:var(--text-muted);">
            ${cachedUsers.length === 0 ? '가입 회원이 없습니다.' : '검색 결과가 없습니다.'}
          </td>
        </tr>
      `;
      return;
    }

    userTableBody.innerHTML = filtered
      .map(
        (u) => `
          <tr>
            <td>${escapeHtml(formatDate(u.created_at))}</td>
            <td><strong>${escapeHtml(u.name)}</strong></td>
            <td><span class="status-badge status-badge--${u.role === 'admin' ? 'done' : 'in_progress'}">${escapeHtml(u.role)}</span></td>
            <td>
              ${escapeHtml(u.phone || '-')}
              ${u.phone ? `<button type="button" class="copy-btn" data-copy="${escapeHtml(u.phone)}">복사</button>` : ''}
            </td>
            <td>${escapeHtml(u.email)}</td>
            <td>${escapeHtml(u.interest || '-')}</td>
          </tr>
        `
      )
      .join('');
  }

  /* =========================================================
     CSV Export
     ========================================================= */
  function downloadCsv() {
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    let rows = [];
    let filename = '';
    const dateStr = new Date().toISOString().slice(0, 10);

    if (activeTab === 'inquiries') {
      if (!cachedInquiries.length) return showToast('다운로드할 상담문의가 없습니다.');
      rows.push(['접수일시', '상태', '담당자', '연락처', '이메일', '선택 상품', '브랜드/채널', '문의 내용', '내부 메모']);
      cachedInquiries.forEach((i) =>
        rows.push([
          formatDate(i.created_at),
          INQUIRY_STATUS_LABELS[i.status] || i.status,
          i.customer_name,
          i.customer_phone,
          i.customer_email,
          i.product_label,
          i.brand,
          i.message,
          i.memo,
        ])
      );
      filename = `sonform_inquiries_${dateStr}.csv`;
    } else if (activeTab === 'payments') {
      if (!cachedOrders.length) return showToast('다운로드할 결제 내역이 없습니다.');
      rows.push(['주문일시', '상태', '주문번호', '상품명', '결제금액', '고객명', '연락처', '이메일']);
      cachedOrders.forEach((o) =>
        rows.push([
          formatDate(o.paid_at || o.created_at),
          ORDER_STATUS_LABELS[o.status] || o.status,
          o.order_id,
          o.order_name,
          o.amount_krw,
          o.customer_name,
          o.customer_phone,
          o.customer_email,
        ])
      );
      filename = `sonform_payments_${dateStr}.csv`;
    } else {
      if (!cachedUsers.length) return showToast('다운로드할 회원이 없습니다.');
      rows.push(['가입일시', '이름', '권한', '연락처', '이메일', '관심 서비스']);
      cachedUsers.forEach((u) =>
        rows.push([formatDate(u.created_at), u.name, u.role, u.phone, u.email, u.interest])
      );
      filename = `sonform_users_${dateStr}.csv`;
    }

    const csvContent = '\uFEFF' + rows.map((r) => r.map(csvEscape).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`${filename} 파일이 다운로드되었습니다.`);
  }

  /* =========================================================
     Event Handlers
     ========================================================= */
  document.addEventListener('click', async (e) => {
    const tabBtn = e.target.closest('[data-admin-tab]');
    if (tabBtn) {
      activeTab = tabBtn.getAttribute('data-admin-tab');
      document.querySelectorAll('[data-admin-tab]').forEach((b) => {
        const isAct = b.getAttribute('data-admin-tab') === activeTab;
        b.classList.toggle('is-active', isAct);
        b.setAttribute('aria-selected', String(isAct));
      });
      panelInquiries.classList.toggle('is-hidden', activeTab !== 'inquiries');
      panelPayments.classList.toggle('is-hidden', activeTab !== 'payments');
      panelUsers.classList.toggle('is-hidden', activeTab !== 'users');
      return;
    }

    const filterBtn = e.target.closest('[data-status-filter]');
    if (filterBtn) {
      statusFilter = filterBtn.getAttribute('data-status-filter');
      document.querySelectorAll('[data-status-filter]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-status-filter') === statusFilter);
      });
      renderInquiries();
      return;
    }

    const copyBtn = e.target.closest('[data-copy]');
    if (copyBtn) {
      const val = copyBtn.getAttribute('data-copy');
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(val).then(() => showToast(`복사되었습니다: ${val}`));
      }
      return;
    }

    const memoBtn = e.target.closest('[data-save-memo]');
    if (memoBtn && sb) {
      const id = memoBtn.getAttribute('data-save-memo');
      const input = document.querySelector(`[data-memo-input="${CSS.escape(id)}"]`);
      const memo = input ? input.value.trim() : '';
      const { error } = await sb
        .from('inquiries')
        .update({ memo, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) {
        showToast('메모 저장에 실패했습니다.');
      } else {
        const target = cachedInquiries.find((i) => i.id === id);
        if (target) target.memo = memo;
        showToast('내부 메모가 DB에 저장되었습니다.');
      }
      return;
    }

    const delInqBtn = e.target.closest('[data-delete-inquiry]');
    if (delInqBtn && sb) {
      const id = delInqBtn.getAttribute('data-delete-inquiry');
      if (!window.confirm('이 상담문의를 영구 삭제하시겠습니까?')) return;
      const { error } = await sb.from('inquiries').delete().eq('id', id);
      if (error) {
        showToast('삭제 중 오류가 발생했습니다.');
      } else {
        cachedInquiries = cachedInquiries.filter((i) => i.id !== id);
        renderAll();
        showToast('상담문의가 삭제되었습니다.');
      }
    }
  });

  document.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-status-select]');
    if (!sel || !sb) return;
    const id = sel.getAttribute('data-status-select');
    const nextStatus = sel.value;

    const { error } = await sb
      .from('inquiries')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      showToast('상태 변경에 실패했습니다.');
      await fetchAllData();
    } else {
      const target = cachedInquiries.find((i) => i.id === id);
      if (target) target.status = nextStatus;
      renderAll();
      showToast(`상태가 '${INQUIRY_STATUS_LABELS[nextStatus]}'(으)로 변경되었습니다.`);
    }
  });

  inquirySearch.addEventListener('input', renderInquiries);
  paymentSearch.addEventListener('input', renderPayments);
  userSearch.addEventListener('input', renderUsers);
  refreshBtn.addEventListener('click', async () => {
    await fetchAllData();
    showToast('최신 DB 데이터를 불러왔습니다.');
  });
  exportCsvBtn.addEventListener('click', downloadCsv);

  // Init
  verifyAdminSession();
})();
