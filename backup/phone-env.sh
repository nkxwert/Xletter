#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
downloads="$HOME/storage/downloads"
if [[ ! -d "$downloads" ]]; then
 echo '다운로드 폴더를 연결하려면 termux-setup-storage 를 한 번 실행하고 권한을 허용한 뒤 다시 시도하세요.'
 exit 1
fi
shopt -s nullglob
files=("$downloads"/*.json)
if (( ${#files[@]} == 0 )); then echo '다운로드 폴더에서 백업 읽기용 JSON 파일을 찾지 못했어요.'; exit 1; fi
for i in "${!files[@]}"; do printf '%d) %s\n' "$((i+1))" "${files[$i]##*/}"; done
pick(){
 [[ "$1" =~ ^[1-9][0-9]{0,4}$ ]] && (( $1 <= ${#files[@]} )) || { echo '목록에 있는 번호를 입력하세요.' >&2; return 1; }
 printf '%s' "${files[$1-1]}"
}
read -r -p '백업 뷰어 서비스 계정 JSON 번호: ' n
READER_FILE=$(pick "$n")
read -r -p 'Drive 백업 OAuth JSON 번호 (없으면 Enter): ' n
OAUTH_FILE=''
if [[ -n "$n" ]]; then
 OAUTH_FILE=$(pick "$n")
else
 if [[ -z "${DRIVE_CLIENT_ID:-}" || -z "${DRIVE_CLIENT_SECRET:-}" ]]; then
  read -r -p 'Drive 백업 Client ID: ' DRIVE_CLIENT_ID
  read -rs -p 'Drive 백업 Client secret (표시 안 됨): ' DRIVE_CLIENT_SECRET
  echo
 fi
fi
read -r -p 'Xletter 스프레드시트 주소 또는 BOOK_ID: ' BOOK_ID
echo '셀 내용 없이 탭 이름과 번호만 조회해요.'
read -r -p '이용자에게 백업 보관·파기 정책을 고지했고 백업을 승인하면 yes, 아직이면 Enter: ' APPROVE_POLICY
export READER_FILE OAUTH_FILE DRIVE_CLIENT_ID DRIVE_CLIENT_SECRET BOOK_ID APPROVE_POLICY
until node backup/phone-env.cjs; do
 read -r -p '설정 수정 후 Enter로 재시도, 새 BOOK_ID 입력 또는 q로 종료: ' retry || exit 1
 [[ "$retry" != q ]] || exit 1
 if [[ -n "$retry" ]]; then export BOOK_ID="$retry"; fi
done
