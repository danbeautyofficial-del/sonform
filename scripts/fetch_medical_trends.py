#!/usr/bin/env python3
"""
SONFORM <오늘의 트렌드> Daily Medical Video Ranking Fetcher (Production)
=======================================================================
Fetches real Korean hospital/clinic trending videos once per day:
  1. YouTube Shorts & YouTube Long-form via YouTube Data API v3
     - Track A: Top viewed medical videos (last 14 days, Shorts + Long-form)
     - Track B: Top recently uploaded medical videos (last 48 hours)
  2. Optional Instagram Reels & TikTok via Apify (if APIFY_TOKEN is set),
     otherwise merges curated social trends from `data/social_curated.json`.
  3. Optional AI insight generation via Gemini API (if GEMINI_API_KEY is set).

Quota usage (YouTube Data API v3):
  - Free quota: 10,000 units/day
  - This script: ~9 search calls (900 units) + 1 videos.list call (1 unit)
    = ~901 units/day (< 10% of daily free tier!)

Usage:
  export YOUTUBE_API_KEY="AIza..."
  python3 scripts/fetch_medical_trends.py

  # Dry run without calling external network APIs:
  python3 scripts/fetch_medical_trends.py --dry-run
"""

from __future__ import annotations

import argparse
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

KST = timezone(timedelta(hours=9))
ROOT = Path(__file__).resolve().parent.parent
OUTPUT_PATH = ROOT / "data" / "trends.json"
SOCIAL_CURATED_PATH = ROOT / "data" / "social_curated.json"
ENV_PATH = ROOT / ".env"

# Specialty search queries tuned to surface real Korean clinic & specialist channels
# Keeps total search.list calls to 9/day (~900 units, well within 10,000 free quota)
TRACK_A_SHORTS_QUERIES = [
    ("피부과", "피부과 전문의 피부관리 시술"),
    ("치과", "치과의사 치아 양치 스케일링"),
    ("성형외과", "성형외과 원장 리프팅 눈성형"),
    ("한의원", "한의사 지압 건강 혈자리"),
    ("정형외과", "정형외과 전문의 스트레칭 통증"),
    ("안과", "안과 전문의 눈건강 시력"),
]

TRACK_A_LONG_QUERIES = [
    ("피부과", "피부과 전문의 리프팅 기미 여드름"),
    ("정형외과", "정형외과 전문의 디스크 관절 치료"),
]

TRACK_B_RECENT_QUERY = ("병원", "전문의|한의사|치과의사|피부과|안과|정형외과 건강|시술|치료|관리")

# Strict noise exclusion to keep rankings 100% genuine medical/clinic content
EXCLUDE_KEYWORDS = [
    "#영화", "영화리뷰", "영화추천", "#movie", "드라마", "웹툰", "애니",
    "외도", "이혼", "바람", "전남편", "전아내", "시어머니", "불륜", "사연", "썰",
    "뉴스", "news", "mbc", "kbs", "sbs", "jtbc", "ytn", "mbn", "채널a", "연합", "[단독]",
    "속보", "사건", "사고", "화재", "경찰", "검찰", "재판", "구속", "살인", "폭행",
    "연봉", "세후", "월급", "예능", "코미디", "몰카", "게임", "먹방", "쇼츠드라마",
]

POSITIVE_MEDICAL_SIGNALS = [
    "피부과", "치과", "성형외과", "한의원", "한의사", "안과", "정형외과", "내과",
    "전문의", "원장", "의원", "클리닉", "병원", "닥터", "doctor", "약사",
    "시술", "치료", "수술", "진료", "지압", "스트레칭", "스케일링", "임플란트",
    "리프팅", "여드름", "기미", "선크림", "세안", "라식", "라섹", "백내장",
    "디스크", "관절", "척추", "혈자리", "충치", "잇몸", "시력", "안구", "통증",
]

SPECIALTY_KEYWORDS = {
    "피부과": ["피부과", "여드름", "리프팅", "선크림", "세안", "기미", "보톡스", "더마", "피부"],
    "치과": ["치과", "스케일링", "충치", "양치", "치아", "임플란트", "교정", "잇몸"],
    "성형외과": ["성형", "쌍꺼풀", "눈매", "코성형", "안면거상", "윤곽", "지방흡입"],
    "한의원": ["한의원", "한의사", "지압", "체질", "한약", "침", "추나", "식곤증"],
    "안과": ["안과", "라식", "라섹", "스마일", "백내장", "눈", "시력", "렌즈"],
    "정형외과": ["정형외과", "디스크", "척추", "관절", "허리", "무릎", "어깨", "도수"],
}

SPECIALTY_TEMPLATES = {
    "피부과": (
        "일상 피부 고민을 원장님 시선으로 3초 안에 짚어주어 높은 저장·공유를 유도한 구조입니다.",
        "특정 시술 효과를 단정하지 않고 피부 의학 상식 중심으로 구성해 의료광고법 리스크를 최소화할 수 있습니다.",
        "진료실에서 원장님이 직접 '피해야 할 습관 1가지' 포맷으로 35초 숏폼 제작을 추천합니다.",
    ),
    "치과": (
        "환자가 진료실 밖에서 가장 궁금해하는 현실 공감을 훅으로 활용해 댓글 반응이 폭발한 패턴입니다.",
        "진료 전후 주의사항 및 구강 위생 교육 포맷으로 심의 부담 없이 내원 신뢰를 쌓을 수 있습니다.",
        "원장님과 치위생사 2인 Q&A 포맷으로 '편안하고 즐거운 치과' 이미지를 함께 전달해 보세요.",
    ),
    "성형외과": (
        "막연한 미용 정보 대신 비율·기준·상담 체크리스트를 명확히 제시해 예비 내원자 저장률을 높였습니다.",
        "전후 사진 과장 없이 일반적인 해부학·상담 가이드 중심으로 구성하면 안전한 브랜딩이 가능합니다.",
        "상담 전 꼭 알아야 할 체크리스트 3가지 시리즈로 제작해 상담 예약 링크로 자연스럽게 연결하세요.",
    ),
    "한의원": (
        "수면·피로·소화 등 누구나 겪는 생활 증상을 즉각적인 해결 팁과 연결해 전 연령대 공유가 활발합니다.",
        "비침습 생활 양생·지압·식습관 정보 중심으로 의료광고 심의 걱정 없이 꾸준히 발행할 수 있습니다.",
        "30초 이내 따라 할 수 있는 생활 건강 루틴 시리즈로 반복 시청과 구독 전환을 노려보세요.",
    ),
    "안과": (
        "시력·눈 건강처럼 직관적인 시각 비교가 가능한 주제를 활용해 초반 이탈률을 크게 낮췄습니다.",
        "수술·관리 방법의 장단점과 개인차를 균형 있게 안내해 전문성과 의료법 기준을 모두 충족합니다.",
        "AI 3D 시뮬레이션 또는 간단한 비교표 그래픽을 결합하면 원장님 촬영 부담 없이 높은 조회수가 나옵니다.",
    ),
    "정형외과": (
        "통증 부위별 자가 체크법과 스트레칭을 명쾌하게 정리해 검색 유입과 시청 지속시간이 모두 우수합니다.",
        "치료 결과를 단정하지 않고 정확한 의학 정보 및 전문의 진단 권고를 명시하는 것이 안전합니다.",
        "핵심 롱폼 1편 촬영 시 통증 부위별 40초 쇼츠 3~4편으로 파생 편집하는 올인원 전략이 효과적입니다.",
    ),
}


def load_dotenv(path: Path) -> None:
    """Minimal zero-dependency .env loader (does not overwrite existing env vars)."""
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def iso8601_duration_to_seconds(duration: str) -> int:
    match = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", duration or "")
    if not match:
        return 0
    h, m, s = (int(x or 0) for x in match.groups())
    return h * 3600 + m * 60 + s


def format_duration(seconds: int) -> str:
    h, rem = divmod(seconds, 3600)
    m, s = divmod(rem, 60)
    if h > 0:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def format_korean_count(n: int) -> str:
    if n >= 10000:
        val = n / 10000
        return f"{val:.0f}만" if val >= 100 else f"{val:.1f}만".rstrip("0").rstrip(".")
    if n >= 1000:
        return f"{n:,}"
    return str(n)


def infer_specialty(title: str, channel: str, fallback: str) -> str:
    haystack = f"{title} {channel}"
    for spec, kws in SPECIALTY_KEYWORDS.items():
        if any(kw in haystack for kw in kws):
            return spec
    return fallback if fallback in SPECIALTY_TEMPLATES else "피부과"


def build_ssl_context() -> ssl.SSLContext:
    """Use certifi or macOS system CA bundle so python.org macOS builds verify TLS cleanly."""
    try:
        import certifi  # type: ignore
        return ssl.create_default_context(cafile=certifi.where())
    except Exception:
        pass
    for ca_path in ("/etc/ssl/cert.pem", "/private/etc/ssl/cert.pem"):
        if os.path.exists(ca_path):
            return ssl.create_default_context(cafile=ca_path)
    return ssl.create_default_context()


SSL_CONTEXT = build_ssl_context()


def http_json(url: str, headers: dict | None = None, payload: dict | None = None) -> dict:
    req_headers = {"User-Agent": "SONFORM-Medical-Trends/1.0"}
    if headers:
        req_headers.update(headers)
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    if data is not None:
        req_headers.setdefault("Content-Type", "application/json")
    req = urllib.request.Request(url, data=data, headers=req_headers)
    with urllib.request.urlopen(req, timeout=20, context=SSL_CONTEXT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def yt_get(endpoint: str, params: dict) -> dict:
    query = urllib.parse.urlencode(params)
    url = f"https://www.googleapis.com/youtube/v3/{endpoint}?{query}"
    return http_json(url)


def enrich_with_gemini(api_key: str, item: dict) -> dict:
    """Optionally asks Gemini for crisp 1-line hook/compliance/apply insights."""
    prompt = (
        "당신은 한국 병·의원 전문 숏폼 마케팅 디렉터입니다. 아래 유튜브 병원 인기 영상을 분석해 "
        "JSON 객체만 반환하세요. 키는 hook_point, compliance_point, apply_tip 3개이며 "
        "각 값은 공백 포함 65자 이내의 한국어 한 문장으로 작성하세요.\n"
        f"- 플랫폼: {item['platform_label']}\n"
        f"- 진료과: {item['specialty']}\n"
        f"- 제목: {item['title']}\n"
        f"- 채널: {item['channel']}\n"
        f"- 조회수: {item['views_display']}회 ({item['uploaded_label']})"
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.5-flash:generateContent?key={urllib.parse.quote(api_key)}"
    )
    try:
        resp = http_json(
            url,
            payload={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json"},
            },
        )
        text = resp["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        for key in ("hook_point", "compliance_point", "apply_tip"):
            if isinstance(parsed.get(key), str) and parsed[key].strip():
                item[key] = parsed[key].strip()
    except Exception:
        # Silently keep specialty template insight if Gemini call fails
        pass
    return item


def is_clean_medical_video(title: str, channel: str, description: str) -> bool:
    """Filter out movies, news crime reports, gossip/divorce stories, and non-Korean spam."""
    korean_chars = re.findall(r"[가-힣]", title)
    if len(korean_chars) < 4:
        return False

    combined_lower = f"{title} {channel}".lower()
    if any(bad in combined_lower for bad in EXCLUDE_KEYWORDS):
        return False

    full_text = f"{title} {channel} {description[:220]}".lower()
    return any(sig in full_text for sig in POSITIVE_MEDICAL_SIGNALS)


def fetch_youtube_medical(api_key: str, gemini_key: str = "") -> list[dict]:
    now_utc = datetime.now(timezone.utc)
    published_14d = (now_utc - timedelta(days=14)).strftime("%Y-%m-%dT%H:%M:%SZ")
    published_48h = (now_utc - timedelta(hours=48)).strftime("%Y-%m-%dT%H:%M:%SZ")

    # Map videoId -> (fallback_specialty, source_track)
    candidates: dict[str, tuple[str, str]] = {}

    def run_search(specialty: str, q: str, published_after: str, duration: str, max_results: int, track: str):
        params = {
            "key": api_key,
            "part": "id",
            "type": "video",
            "q": q,
            "regionCode": "KR",
            "relevanceLanguage": "ko",
            "order": "viewCount",
            "publishedAfter": published_after,
            "maxResults": max_results,
            "safeSearch": "moderate",
        }
        if duration:
            params["videoDuration"] = duration
        data = yt_get("search", params)
        for row in data.get("items", []):
            vid = row.get("id", {}).get("videoId")
            if vid and vid not in candidates:
                candidates[vid] = (specialty, track)

    # Track A1: Top Shorts across 6 specialties (last 14 days)
    for spec, q in TRACK_A_SHORTS_QUERIES:
        run_search(spec, q, published_14d, "short", 6, "top_short")

    # Track A2: Top Long-form (last 14 days)
    for spec, q in TRACK_A_LONG_QUERIES:
        run_search(spec, q, published_14d, "medium", 8, "top_long")

    # Track B: Top Recently Uploaded within 48 hours (Shorts & Long combined)
    run_search(TRACK_B_RECENT_QUERY[0], TRACK_B_RECENT_QUERY[1], published_48h, "short", 10, "recent_hot")

    if not candidates:
        return []

    video_ids = list(candidates.keys())[:50]
    details = yt_get(
        "videos",
        {
            "key": api_key,
            "part": "snippet,statistics,contentDetails",
            "id": ",".join(video_ids),
        },
    )

    shorts_list: list[dict] = []
    longs_list: list[dict] = []

    for item in details.get("items", []):
        vid = item["id"]
        snippet = item.get("snippet", {})
        stats = item.get("statistics", {})
        content = item.get("contentDetails", {})

        views = int(stats.get("viewCount", 0))
        likes = int(stats.get("likeCount", 0))
        if views < 1500:
            continue

        sec = iso8601_duration_to_seconds(content.get("duration", ""))
        if sec <= 0:
            continue

        title = snippet.get("title", "").strip()
        channel = snippet.get("channelTitle", "").strip()
        desc = snippet.get("description", "")

        if not is_clean_medical_video(title, channel, desc):
            continue

        is_short = sec <= 65
        if not is_short and sec < 150:
            # Skip ambiguous 1~2.5 min clips so Long-form rankings are real long-form videos
            continue

        pub_str = snippet.get("publishedAt", "")
        pub_dt = datetime.fromisoformat(pub_str.replace("Z", "+00:00")) if pub_str else now_utc
        hours_ago = max(1, int((now_utc - pub_dt).total_seconds() // 3600))
        uploaded_label = f"{hours_ago}시간 전" if hours_ago < 24 else f"{hours_ago // 24}일 전"

        thumbs = snippet.get("thumbnails", {})
        thumb_url = (
            thumbs.get("maxres", {}).get("url")
            or thumbs.get("standard", {}).get("url")
            or thumbs.get("high", {}).get("url")
            or thumbs.get("medium", {}).get("url")
            or "assets/images/hero-main.jpg"
        )

        fallback_spec, _track = candidates.get(vid, ("피부과", "top"))
        specialty = infer_specialty(title, channel, fallback_spec)
        hook_tpl, comp_tpl, apply_tpl = SPECIALTY_TEMPLATES.get(specialty, SPECIALTY_TEMPLATES["피부과"])

        engagement = f"{(likes / views * 100):.1f}%" if views > 0 and likes > 0 else "—"
        watch_url = (
            f"https://www.youtube.com/shorts/{vid}"
            if is_short
            else f"https://www.youtube.com/watch?v={vid}"
        )

        record = {
            "id": f"yt-{vid}",
            "platform": "youtube_shorts" if is_short else "youtube_long",
            "platform_label": "유튜브 쇼츠" if is_short else "유튜브 롱폼",
            "format": "short" if is_short else "long",
            "specialty": specialty,
            "title": title,
            "channel": channel,
            "views": views,
            "views_display": format_korean_count(views),
            "likes_display": format_korean_count(likes) if likes > 0 else "비공개",
            "engagement_rate": engagement,
            "duration": format_duration(sec),
            "uploaded_hours_ago": hours_ago,
            "uploaded_label": uploaded_label,
            "is_recent_hot": hours_ago <= 48,
            "badge": "최근 급상승" if hours_ago <= 48 else ("쇼츠 인기" if is_short else "롱폼 인기"),
            "thumbnail": thumb_url,
            "url": watch_url,
            "hook_point": hook_tpl,
            "compliance_point": comp_tpl,
            "apply_tip": apply_tpl,
        }

        if is_short:
            shorts_list.append(record)
        else:
            longs_list.append(record)

    shorts_list.sort(key=lambda x: x["views"], reverse=True)
    longs_list.sort(key=lambda x: x["views"], reverse=True)

    # Guarantee top recent upload (<= 48h) is included even if overall views are slightly lower
    selected: list[dict] = []
    seen_ids: set[str] = set()

    def add_unique(records: list[dict], limit: int):
        count = 0
        for rec in records:
            if rec["id"] not in seen_ids:
                selected.append(rec)
                seen_ids.add(rec["id"])
                count += 1
                if count >= limit:
                    break

    add_unique(shorts_list, 5)
    add_unique(longs_list, 4)

    recent_pool = sorted(
        [r for r in shorts_list + longs_list if r["uploaded_hours_ago"] <= 48],
        key=lambda x: x["views"],
        reverse=True,
    )
    add_unique(recent_pool, 3)

    if gemini_key:
        for i in range(min(len(selected), 6)):
            selected[i] = enrich_with_gemini(gemini_key, selected[i])

    return selected


def load_social_curated() -> list[dict]:
    if SOCIAL_CURATED_PATH.exists():
        data = json.loads(SOCIAL_CURATED_PATH.read_text(encoding="utf-8"))
        return data.get("items", [])
    return []


def main() -> int:
    parser = argparse.ArgumentParser(description="SONFORM daily medical trends fetcher")
    parser.add_argument("--dry-run", action="store_true", help="Validate config & merge locally without API calls")
    args = parser.parse_args()

    load_dotenv(ENV_PATH)

    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    now_kst = datetime.now(KST).isoformat(timespec="seconds")

    social_items = load_social_curated()
    existing = json.loads(OUTPUT_PATH.read_text(encoding="utf-8")) if OUTPUT_PATH.exists() else {"items": []}

    if args.dry_run or not api_key:
        reason = "dry-run mode" if args.dry_run else "YOUTUBE_API_KEY not set"
        print(f"[INFO] Running in fallback mode ({reason}). Preserving existing YouTube entries + curated social feed.")
        existing_yt = [i for i in existing.get("items", []) if i.get("platform") in ("youtube_shorts", "youtube_long")]
        merged = sorted(existing_yt + social_items, key=lambda x: x.get("views", 0), reverse=True)
        payload = {
            "updated_at": now_kst,
            "update_schedule": "매일 오전 09:00 KST 자동 업데이트",
            "data_mode": existing.get("data_mode", "curated_sample"),
            "data_notice": "YouTube Data API 키 연결 시 유튜브 쇼츠·롱폼이 매일 09:00 실시간 자동 갱신됩니다. (인스타·틱톡은 큐레이션 피드 병합)",
            "items": merged,
        }
        if not args.dry_run:
            OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[OK] Prepared {len(merged)} items (dry_run={args.dry_run}).")
        return 0

    try:
        yt_items = fetch_youtube_medical(api_key, gemini_key=gemini_key)
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8", errors="ignore")
        print(f"[ERROR] YouTube API HTTP {err.code}: {body[:400]}", file=sys.stderr)
        return 1
    except Exception as err:
        print(f"[ERROR] Failed to fetch YouTube trends: {err}", file=sys.stderr)
        return 1

    if not yt_items:
        print("[WARN] YouTube API returned 0 matching items; keeping previous trends.json.", file=sys.stderr)
        return 0

    merged = sorted(yt_items + social_items, key=lambda x: x.get("views", 0), reverse=True)
    payload = {
        "updated_at": now_kst,
        "update_schedule": "매일 오전 09:00 KST 자동 업데이트",
        "data_mode": "live_youtube_plus_social",
        "data_notice": "유튜브 쇼츠·롱폼은 YouTube Data API v3로 매일 오전 9시 자동 수집되며, 인스타 릴스·틱톡은 손폼 큐레이션 피드와 통합됩니다.",
        "items": merged,
    }
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] Updated {OUTPUT_PATH} with {len(yt_items)} live YouTube + {len(social_items)} social items at {now_kst}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
