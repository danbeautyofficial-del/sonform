# 손폼 (SONFORM) 보안 서버 · 결제연동 세팅 가이드

해킹·금액 위변조·비회원 가격 탈취·관리자 탈취를 원천 차단하는 **Supabase (PostgreSQL RLS + Auth + Edge Functions) + 토스페이먼츠 v2 + Vercel HTTPS** 기준 세팅 가이드입니다.

---

## 적용된 보안 아키텍처 요약

1. **비밀번호 안전 관리 (Supabase Auth)**: 브라우저 저장소에 비밀번호를 저장하지 않으며, 업계 표준 bcrypt 해싱과 JWT 세션으로 인증합니다.
2. **가격표 DB 레벨 격리 (PostgreSQL RLS)**: HTML/JS에 실제 가격이 전혀 없습니다. `products` 테이블은 로그인된 정식 회원(`authenticated`)만 조회할 수 있어 비회원이 API를 직접 호출해도 가격이 노출되지 않습니다.
3. **결제 금액 위변조 원천 차단**:
   - 클라이언트는 `productCode`만 서버 Edge Function(`create-order`)으로 보냅니다.
   - 서버가 DB에서 진짜 가격을 읽어 `orders` 테이블에 저장하고 주문번호를 발급합니다.
   - 결제 완료 후 `confirm-payment` Edge Function이 **DB 주문 금액 vs 결제 금액을 1원 단위 대조**하고, 서버 전용 비밀키(`TOSS_SECRET_KEY`)로 토스페이먼츠 최종 승인을 호출합니다.
   - 카드 정보는 토스페이먼츠 PCI-DSS 결제창으로만 처리되어 손폼 서버를 거치지 않습니다.
4. **관리자 권한 분리**: 소스코드에 관리자 비밀번호가 없습니다. DB `profiles.role = 'admin'` 계정의 JWT만 상담문의·결제내역·회원 목록에 접근할 수 있으며, 일반 회원의 `role` 변경은 DB 트리거로 원천 차단됩니다.
5. **웹 보안 헤더 (`vercel.json`)**: Strict CSP(`unsafe-inline` 스크립트 차단), HSTS(HTTPS 강제), 클릭재킹 차단(`X-Frame-Options: DENY`)이 적용되어 있습니다.

---

## 대표님이 직접 진행하셔야 할 5단계

### 1단계: Supabase 프로젝트 생성 및 DB 보안 스키마 적용
1. [Supabase](https://supabase.com/) 회원가입 후 새 프로젝트 생성 (Region: **Seoul / Northeast Asia (ap-northeast-2)** 권장).
2. Supabase 대시보드 좌측 메뉴 **SQL Editor** → **New query** 클릭.
3. 이 프로젝트의 `supabase/migrations/001_init_schema.sql` 파일 전체 내용을 복사해 붙여넣고 **Run** 실행.
4. 좌측 **Authentication > Providers > Email**에서 이메일 인증 설정 확인:
   - 가입 즉시 가격표를 보게 하려면 `Confirm email`을 끄고, 스팸 가입을 막고 싶다면 켜두세요(켜두면 인증 메일 클릭 후 로그인 시 가격표 공개).
5. 좌측 **Project Settings > API**에서 아래 2개 공개 값을 복사해 둡니다:
   - `Project URL` (`https://xxxxx.supabase.co`)
   - `anon public` key

### 2단계: 토스페이먼츠 가입 및 API 키 발급
1. [토스페이먼츠 개발자센터](https://developers.tosspayments.com/) 로그인 → **API 키** 메뉴에서 테스트 키 확인:
   - **클라이언트 키** (`test_ck_...`) — 프론트엔드용 (공개 가능)
   - **시크릿 키** (`test_sk_...`) — **절대 공개 금지! 서버 비밀키 전용**
2. 실결제(라이브) 오픈 시에는 토스페이먼츠에 **사업자등록증·통신판매업신고증**으로 가맹점 심사 신청 후 발급되는 `live_ck_...` / `live_sk_...`로 교체합니다.

### 3단계: 결제 검증 서버(Edge Functions) 배포 & 비밀키 등록
터미널에서 Supabase CLI로 로그인 후 배포합니다. (CLI 미설치 시 `brew install supabase/tap/supabase`)

```bash
cd /Users/kimhyunseung/.gemini/antigravity/scratch/sonform

# 1) Supabase 로그인 및 프로젝트 연결 (<PROJECT_REF>는 Supabase URL 앞부분 ID)
supabase login
supabase link --project-ref <PROJECT_REF>

# 2) 서버 비밀키 등록 (코드에 넣지 않고 서버 금고에 보관!)
supabase secrets set \
  TOSS_SECRET_KEY="test_sk_여기에_토스_시크릿키" \
  ALLOWED_ORIGINS="https://내도메인.com,http://127.0.0.1:8081"

# 3) 결제 검증 Edge Functions 3개 배포
supabase functions deploy create-order
supabase functions deploy confirm-payment
supabase functions deploy toss-webhook --no-verify-jwt
```

> **웹훅 등록 (선택·권장)**: 토스페이먼츠 개발자센터 > 웹훅 메뉴에서 `PAYMENT_STATUS_CHANGED` 이벤트 수신 URL로  
> `https://<PROJECT_REF>.supabase.co/functions/v1/toss-webhook` 을 등록해 두면 환불/취소 내역이 자동 동기화됩니다.

### 4단계: 프론트엔드 공개 키 입력 (`js/config.js`)
`js/config.js` 파일을 열어 **공개 키 3개만** 입력합니다.

```js
window.SONFORM_CONFIG = {
  SUPABASE_URL: 'https://<PROJECT_REF>.supabase.co',
  SUPABASE_ANON_KEY: '여기에_supabase_anon_public_key',
  TOSS_CLIENT_KEY: 'test_ck_여기에_토스_클라이언트키',
};
```

> ⚠️ **절대 주의**: `TOSS_SECRET_KEY`나 `SUPABASE_SERVICE_ROLE_KEY`는 어떤 경우에도 `js/config.js`에 넣지 마세요!

### 5단계: 대표님 관리자(admin) 계정 지정 & HTTPS 배포 (Vercel)
1. **관리자 계정 지정**:
   - 먼저 손폼 홈페이지(`index.html`)에서 대표님 본인 이메일로 일반 회원가입을 1회 진행합니다.
   - 그다음 Supabase 대시보드 **SQL Editor**에서 아래 쿼리를 1회 실행해 `admin` 권한을 부여합니다:
     ```sql
     update public.profiles
     set role = 'admin'
     where email = '대표님@이메일.com';
     ```
   - 이제 `admin.html`에서 해당 이메일·비밀번호로 로그인하면 상담문의·결제내역·가입 회원을 모두 관리할 수 있습니다.
2. **HTTPS 프로덕션 배포 (Vercel 추천)**:
   - 이 폴더를 GitHub 비공개 저장소에 올린 뒤 [Vercel](https://vercel.com/)에 연결하면 `vercel.json`의 보안 헤더(HSTS, Strict CSP 등)와 무료 SSL(HTTPS)이 자동 적용됩니다.
   - 배포된 도메인(예: `https://sonform.kr`)을 Supabase **Authentication > URL Configuration (Site URL & Redirect URLs)** 및 3단계의 `ALLOWED_ORIGINS`에 등록하면 완료!

---

## 실서비스 오픈 전 최종 보안 체크리스트
- [ ] `js/config.js`에 `sk_` (시크릿 키)나 `service_role` 키가 없는지 확인
- [ ] 비로그인 상태에서 `index.html` 소스 및 네트워크 탭에 가격이 노출되지 않는지 확인
- [ ] 테스트 카드로 결제 1회 진행 → `pay-success.html` 영수증 확인 → `admin.html` 결제 내역 탭에 정상 기록되는지 확인
- [ ] 일반 회원 계정으로 `admin.html` 로그인 시도 시 차단되는지 확인
- [ ] 실결제 전환 시 `test_ck_` / `test_sk_` → `live_ck_` / `live_sk_`로 교체
- [ ] Supabase 계정에 **2단계 인증(MFA/OTP)** 활성화
