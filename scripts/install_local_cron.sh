#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PYTHON_BIN="$(command -v python3)"
LOG_FILE="$PROJECT_DIR/data/trends_cron.log"
CRON_JOB="0 9 * * * cd \"$PROJECT_DIR\" && \"$PYTHON_BIN\" \"$PROJECT_DIR/scripts/fetch_medical_trends.py\" >> \"$LOG_FILE\" 2>&1"

if [[ ! -f "$PROJECT_DIR/.env" ]]; then
  echo "[안내] $PROJECT_DIR/.env 파일이 없습니다."
  echo "       .env.example을 복사해 .env를 만들고 YOUTUBE_API_KEY를 입력한 뒤 다시 실행해 주세요."
  exit 1
fi

# Test run once immediately
echo "[1/2] 지금 1회 즉시 수집 테스트를 실행합니다..."
"$PYTHON_BIN" "$PROJECT_DIR/scripts/fetch_medical_trends.py"

# Install/replace daily 09:00 cron entry cleanly
echo "[2/2] 매일 오전 09:00 자동 갱신 크론잡을 등록합니다..."
(crontab -l 2>/dev/null | grep -v "fetch_medical_trends.py" || true; echo "$CRON_JOB") | crontab -

echo "✅ 완료! 매일 오전 09:00에 data/trends.json이 자동 갱신됩니다."
echo "   로그 확인: tail -f \"$LOG_FILE\""
