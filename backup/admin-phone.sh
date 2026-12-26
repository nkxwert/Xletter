#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
out="$HOME/xletter-admin.credentials"
if [[ -e "$out" ]]; then
  echo '기존 xletter-admin.credentials 파일이 있어요. 덮어쓰지 않았습니다.'
  exit 1
fi
echo 'Google Auth Platform → Clients → 관리자 로그인용 웹 클라이언트의 두 값을 입력하세요.'
echo '승인된 리디렉션 URI는 http://127.0.0.1:49577/oauth 입니다.'
read -r -p 'Client ID: ' ADMIN_GOOGLE_ID
read -rs -p 'Client secret (입력 숨김): ' ADMIN_GOOGLE_SECRET
echo
export ADMIN_GOOGLE_ID ADMIN_GOOGLE_SECRET
exec node backup/connect.cjs admin "$out"
