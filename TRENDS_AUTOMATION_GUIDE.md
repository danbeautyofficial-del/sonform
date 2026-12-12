# 손폼 `<오늘의 트렌드>` YouTube API 키 연동 & 일일 자동화 가이드

매일 오전 **09:00 KST**에 한국 병·의원 관련 인기 영상(**유튜브 쇼츠 1등 · 유튜브 롱폼 1등 · 최근 48시간 급상승 1등**)을 자동으로 수집해 `data/trends.json`을 갱신하는 방법입니다.

---

## 1. YouTube Data API v3 무료 키 발급 (3분)
1. [Google Cloud Console](https://console.cloud.google.com/)에 로그인 후 새 프로젝트 생성 (예: `sonform-trends`)
2. 좌측 메뉴 **API 및 서비스 > 라이브러리**에서 **`YouTube Data API v3`** 검색 후 **사용(Enable)** 클릭
3. **API 및 서비스 > 사용자 인증 정보 > + 사용자 인증 정보 만들기 > API 키** 클릭
4. 발급된 `AIza...` 키 복사
   - **요금**: 무료 할당량 하루 `10,000 units` 제공 (본 스크립트는 하루 약 `901 units`만 사용하므로 **완전 무료**로 안정 운영 가능)
   - **보안 권장**: API 키 설정 > API 제한사항에서 `YouTube Data API v3`만 허용하도록 제한

---

## 2. 자동화 연결 (2가지 중 선택)

### 방법 A. 클라우드 무인 자동화 (GitHub Actions + Vercel 배포 — 가장 추천)
1. 본 프로젝트를 GitHub 저장소에 푸시합니다.
2. GitHub 저장소 **Settings > Secrets and variables > Actions > New repository secret**에서 아래 키를 등록합니다.
   - `YOUTUBE_API_KEY`: 발급받은 YouTube Data API v3 키 *(필수)*
   - `GEMINI_API_KEY`: Gemini API 키 *(선택 — 등록 시 상위 영상 6개의 "터진 이유·의료광고법 안전 포인트·적용 전략"을 AI가 매일 자동 작성)*
3. 이미 포함된 `.github/workflows/daily-medical-trends.yml`이 **매일 오전 09:00 KST**에 자동 실행되어 `data/trends.json`을 커밋·푸시하고, Vercel과 연결된 홈페이지에 자동 반영됩니다.
   - 즉시 테스트하려면 GitHub **Actions > Daily Medical Trends Update > Run workflow** 버튼을 클릭하세요.

### 방법 B. 로컬 Mac에서 바로 실행 & 매일 09:00 자동화
```bash
cd /Volumes/Untitled/Antigravity/sonform
cp .env.example .env
# .env 파일을 열어 YOUTUBE_API_KEY=AIza... 입력

# 1회 즉시 수집 테스트
python3 scripts/fetch_medical_trends.py

# 매일 오전 09:00 자동 실행 크론잡 등록
chmod +x scripts/install_local_cron.sh
./scripts/install_local_cron.sh
```

---

## 3. 인스타그램 릴스 · 틱톡은 어떻게 연동하나요?

| 플랫폼 | 공식 API로 타 병원 인기 랭킹 수집 가능 여부 | 실무 추천 운영 방식 |
| --- | --- | --- |
| **유튜브 쇼츠 / 롱폼** | ✅ **완전 가능 (무료)** — YouTube Data API v3 공식 지원 | 본 스크립트로 매일 09:00 완전 자동 수집 |
| **인스타그램 릴스** | ❌ **공식 API 불가** — 본인 비즈니스 계정만 조회 가능, 타 계정 릴스 조회수 검색 미지원 | **방안 1**: `data/social_curated.json`에 주 1~2회 인기 릴스 큐레이션 등록(무료)<br>**방안 2**: Apify / RapidAPI 서드파티 트렌드 API 연동(월 소액) |
| **틱톡 (TikTok)** | ❌ **공식 상업용 API 불가** — Research API는 학술 연구자 전용, Display API는 본인 영상만 조회 | **방안 1**: `data/social_curated.json` 큐레이션 병합(무료)<br>**방안 2**: Apify / EnsembleData API 연동 |

> `scripts/fetch_medical_trends.py`는 매일 실행 시 **YouTube API 실시간 결과 + `data/social_curated.json`(인스타·틱톡)**을 자동으로 병합해 `data/trends.json`을 생성합니다.
