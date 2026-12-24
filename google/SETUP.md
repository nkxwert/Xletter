# Xletter 저장소 연결

먼저 Google Sheets를 연결하면 글자와 기본 배경으로 만든 편지를 공유할 수 있습니다. 손글씨와 사진에는 Firebase도 필요합니다. 비밀 키는 채팅이나 GitHub에 넣지 마세요.

## 1. Google Sheets와 Apps Script

1. [새 스프레드시트](https://sheets.new)를 만들고 공유 설정을 제한됨으로 유지합니다.
2. **확장 프로그램 → Apps Script**에서 기존 예제 코드를 [Code.gs](Code.gs) 내용으로 교체하고 저장합니다.
3. 상단 함수 메뉴에서 **setup**을 선택해 실행하고 스프레드시트 접근을 승인합니다. Xletter 탭과 임의의 비밀값이 생성됩니다.
4. **프로젝트 설정 → 스크립트 속성**에서 `APPS_SCRIPT_SECRET`을 확인합니다. 저장소에 올리지 않고 Vercel에만 입력합니다.
5. **배포 → 새 배포 → 웹 앱**에서 실행 주체를 본인, 액세스 권한을 모든 사용자로 지정합니다. 웹 앱은 POST 요청의 비밀값을 검사합니다. 스프레드시트 자체는 비공개로 유지합니다. 조직 정책이 외부 호출을 막는 계정에서는 이 방식이 작동하지 않습니다.
6. 웹 앱 주소 중 `/exec`로 끝나는 URL을 복사합니다. 코드 변경 시 배포 관리에서 새 버전을 반영합니다.

## 2. Firebase

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 Xletter 전용 프로젝트를 선택하거나 만듭니다.
2. Firestore Database에서 기본 데이터베이스를 프로덕션 모드로 생성합니다. 클라이언트는 데이터베이스에 직접 연결하지 않으므로 공개 읽기와 쓰기 권한은 필요 없습니다.
3. Google Cloud IAM에서 전용 서비스 계정을 만들고 Cloud Datastore User 역할을 부여합니다. 서비스 계정의 JSON 키를 생성해 안전하게 보관합니다. 이 파일을 프로젝트에 복사하지 마세요.
4. JSON의 project_id, client_email, private_key를 아래 변수에 각각 넣습니다. private_key의 BEGIN과 END 줄을 포함하고 바깥쪽 따옴표는 제외합니다. 줄바꿈과 문자 그대로의 `\n`을 모두 지원합니다.

## 3. Vercel

Xletter 프로젝트 → Settings → Environment Variables에서 Production에 아래 값을 넣고 다시 배포합니다. 비밀값과 비공개 키는 Sensitive로 설정합니다. 브라우저에 노출되는 접두사를 붙이지 마세요.

| 변수 | 값 |
|---|---|
| APPS_SCRIPT_URL | 웹 앱 /exec 주소 |
| APPS_SCRIPT_SECRET | setup이 생성한 스크립트 속성 |
| FIREBASE_PROJECT_ID | project_id |
| FIREBASE_CLIENT_EMAIL | client_email |
| FIREBASE_PRIVATE_KEY | private_key |

## 4. 연결 확인 및 운영

1. 편지를 쓰고 보내기를 누릅니다. 새 시크릿 창에서 링크를 열어 확인합니다.
2. Sheets의 Xletter 탭에는 링크 식별자의 해시와 날짜, 글과 서식이 기록됩니다. 손글씨와 사진이 있으면 Firestore의 xletterAssets 컬렉션에 같은 해시를 문서 ID로 사용합니다.
3. 사용자 삭제 UI와 자동 만료는 없습니다. 운영자가 삭제할 때는 해당 행과 같은 ID의 문서를 모두 삭제합니다. Sheets 저장 도중 통신이 끊기면 연결되지 않은 Firestore 문서가 남을 수 있습니다.
4. 편지는 종단 간 암호화되지 않습니다. 운영자는 내용을 볼 수 있습니다. 공개 서비스 전 개인정보 처리 및 보관 정책을 안내하세요.
5. 한 장의 한도는 본문 6,000자, 5,000획, 좌표 12만 개, 요청 본문 3.4MB, 압축한 필기와 사진 합계 950,000바이트입니다. 서버의 요청 제한은 인스턴스 단위입니다. 공개 전 Vercel 방화벽에 /api/letters 요청 제한을 설정하고 Firebase 사용량 및 과금 알림을 확인하세요.

## 5. Cloudflare Turnstile

1. Cloudflare 대시보드의 Turnstile에서 위젯을 추가합니다. 호스트 이름은 `xletter-irl.vercel.app`, 모드는 Managed입니다.
2. Vercel Production 환경에 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`를 함께 등록합니다. 비밀 키는 Sensitive로 지정합니다. 다른 도메인으로 옮길 때는 위젯의 허용 목록과 `TURNSTILE_HOSTNAME`도 새 호스트 이름으로 변경합니다.
3. 재배포한 뒤 `/api/letters?config=turnstile`에서 enabled가 true인지 확인합니다. 사이트 키는 공개되며 비밀 키는 서버에서만 사용합니다.
4. 보내기로 새 링크를 만들 때만 인증합니다. 서버는 Siteverify의 성공 여부, 호스트 이름, create_letter 동작을 확인합니다. 인증을 취소하거나 실패하면 저장하지 않습니다.

Vercel Production에서는 두 키가 모두 있어야 새 편지를 저장합니다. 로컬 개발 환경에서는 두 키가 모두 없으면 인증을 생략합니다. 기존 링크 열람에는 인증이 필요 없습니다.
