# Xletter 저장소 연결

먼저 Google Sheets를 연결하면 글자와 기본 배경으로 만든 편지를 공유할 수 있습니다. 손글씨와 사진에는 Firebase도 필요합니다. 비밀 키는 채팅이나 GitHub에 넣지 마세요.

## 1. Google Sheets와 Apps Script

1. [새 스프레드시트](https://sheets.new)를 만들고 공유 설정을 제한됨으로 유지합니다.
2. **확장 프로그램 → Apps Script**에서 기존 예제 코드를 [Code.gs](Code.gs) 내용으로 교체하고 저장합니다.
3. 상단 함수 메뉴에서 **setupCommunity**을 선택해 실행하고 스프레드시트 접근을 승인합니다. Xletter 탭과 임의의 비밀값이 생성됩니다.
4. **프로젝트 설정 → 스크립트 속성**에서 `APPS_SCRIPT_SECRET`을 확인합니다. 저장소에 올리지 않고 Vercel에만 입력합니다.
5. **배포 → 새 배포 → 웹 앱**에서 실행 주체를 본인, 액세스 권한을 모든 사용자로 지정합니다. 웹 앱은 POST 요청의 비밀값을 검사합니다. 스프레드시트 자체는 비공개로 유지합니다. 조직 정책이 외부 호출을 막는 계정에서는 이 방식이 작동하지 않습니다.
6. 웹 앱 주소 중 `/exec`로 끝나는 URL을 복사합니다. 코드 변경 시 배포 관리에서 새 버전을 반영합니다.

## 2. Firebase

1. [Firebase 콘솔](https://console.firebase.google.com/)에서 Xletter 전용 프로젝트를 선택하거나 만듭니다.
2. Firestore Database에서 기본 데이터베이스를 프로덕션 모드로 생성합니다. 클라이언트는 데이터베이스에 직접 연결하지 않으므로 공개 읽기와 쓰기 권한은 필요 없습니다.
3. Google Cloud IAM에서 전용 서비스 계정을 만들고 Cloud Datastore User 역할을 부여합니다. 서비스 계정의 JSON 키를 생성해 안전하게 보관합니다. 이 파일을 프로젝트에 복사하지 마세요.
4. Vercel Production의 Sensitive 변수 `FIREBASE_SERVICE_ACCOUNT_JSON` 하나에 서비스 계정 JSON 전체를 넣을 수 있습니다. 이 값이 있으면 아래 세 변수보다 우선합니다. 기존 설정이 작동하면 변경할 필요가 없습니다. 세 변수로 설정할 경우 JSON의 project_id, client_email, private_key를 아래 변수에 각각 넣습니다. private_key의 BEGIN과 END 줄을 포함하고 바깥쪽 따옴표는 제외합니다. 줄바꿈과 문자 그대로의 `\n`을 모두 지원합니다.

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
3. 새 편지는 작성자 관리 링크로 삭제하고 만료 시 정기 작업으로 정리합니다. 이전 버전 편지는 삭제 요청을 검토한 뒤 직접 처리합니다. 운영자가 삭제할 때는 해당 행과 같은 ID의 문서를 모두 삭제합니다. Sheets 저장 도중 통신이 끊기면 연결되지 않은 Firestore 문서가 남을 수 있습니다.
4. 편지는 종단 간 암호화되지 않습니다. 운영자는 내용을 볼 수 있습니다. 공개 서비스 전 개인정보 처리 및 보관 정책을 안내하세요.
5. 한 장의 한도는 본문 6,000자, 5,000획, 좌표 12만 개, 요청 본문 3.4MB, 압축한 필기와 사진 합계 950,000바이트입니다. 서버의 요청 제한은 인스턴스 단위입니다. 공개 전 Vercel 방화벽에 /api/letters 요청 제한을 설정하고 Firebase 사용량 및 과금 알림을 확인하세요.

## 5. Cloudflare Turnstile

1. Cloudflare 대시보드의 Turnstile에서 위젯을 추가합니다. 호스트 이름은 `xletter.kro.kr`과 `xletter-irl.vercel.app`, 모드는 Managed입니다.
2. Vercel Production 환경에 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`를 함께 등록합니다. 비밀 키는 Sensitive로 지정합니다. 서버는 domains.json의 두 호스트를 허용합니다. TURNSTILE_HOSTNAME은 추가 호스트 한 개가 필요한 경우에만 지정합니다.
3. 재배포한 뒤 `/api/letters?config=turnstile`에서 enabled가 true인지 확인합니다. 사이트 키는 공개되며 비밀 키는 서버에서만 사용합니다.
4. 새 링크 생성, 랜덤 글 접수, 신고와 문의에 인증을 사용합니다. 서버는 Siteverify 성공 여부, 호스트 이름과 요청별 동작을 확인합니다. 인증을 취소하거나 실패하면 저장하지 않습니다.

Vercel Production에서는 두 키가 모두 있어야 새 편지를 저장합니다. 로컬 개발 환경에서는 두 키가 모두 없으면 인증을 생략합니다. 기존 링크 열람에는 인증이 필요 없습니다.

## 6. 기존 서비스 업데이트 및 운영

### Apps Script

1. 기존 Xletter 스프레드시트 → 확장 프로그램 → Apps Script에서 [Code.gs](Code.gs) 전체를 교체하고 저장합니다.
2. **setupCommunity** 함수를 한 번 실행합니다. 기존 BOOK_ID, XLETTER_SHEET_ID, APPS_SCRIPT_SECRET을 유지하며 RandomLetters와 Reports 두 탭을 만들고 ID를 고정합니다. 이 두 이름으로 기존 개인 자료가 있다면 먼저 분리하세요. 일반 요청에서는 탭을 만들거나 선택할 수 없습니다.
3. **배포 → 배포 관리 → 기존 웹 앱 수정 → 새 버전 → 배포**를 누릅니다. 기존 배포를 수정하면 /exec 주소가 유지됩니다. 웹 앱을 새로 만들었다면 APPS_SCRIPT_URL을 갱신합니다.
4. 스프레드시트를 비공개로 유지합니다. 편집 권한은 편지 열람 및 검토 권한을 포함합니다. 공개 전 반드시 테스트 편지로 신고, 답변, 관리 링크 삭제를 확인하세요.

### Vercel 정기 삭제

Production 환경 변수에 **CRON_SECRET**을 임의의 긴 비밀값으로 등록합니다. 로컬 터미널에서 `openssl rand -hex 32`로 생성할 수 있습니다. 채팅·저장소에 올리지 마세요. Sensitive로 설정하고 재배포합니다.

Vercel → Cron Jobs에서 /api/cleanup 등록과 실행 결과를 확인합니다. 매일 UTC 18:15(한국 시간 다음 날 03:15, 요금제별 지연 가능)에 실행합니다. 새 일반 편지는 생성 90일 후 읽기를 즉시 중단하며, 랜덤 글과 문의는 30일 후 차단합니다. **Apps Script 업데이트 및 CRON_SECRET 설정 전에는 실제 정기 삭제가 동작하지 않습니다.** 기간 만료와 정기 실행 사이에는 저장소에 기록이 남습니다. 만료된 사진·필기는 먼저 Sheets 본문을 제거하고 Firestore 문서를 삭제한 뒤 행을 정리합니다. 중간 오류 시 다음 작업에서 다시 시도합니다. 건수가 많으면 실행 제한에 걸릴 수 있으므로 로그를 확인하세요. 이전 버전의 만료값 없는 행은 자동 삭제하지 않습니다.

### 랜덤 글 검토

- RandomLetters 탭의 E열에서 글을 검토합니다. D열이 pending인 글만 검토 대상으로 삼습니다. 연락처, 이름·학교, 외부 링크, 괴롭힘, 성적 내용, 광고, 개인정보가 포함된 글은 승인하지 않습니다. 자동 필터는 보조 수단입니다.
- D열에 **approved**(승인) 또는 **rejected**(거절)를 정확히 입력합니다. 그 외 열은 수정하지 마세요. 우체통 새로고침 시 승인된 서로 다른 브라우저끼리 두 통을 무작위로 짝짓습니다. 운영자가 검토할 때까지 전달되지 않습니다.
- **reported** 글은 검토 후 승인 또는 거절합니다. **withdrawn**은 본문을 지운 글입니다. 남은 식별값은 한도 관리를 위해 만료일까지 유지합니다. 같은 브라우저 키 기준으로 하루 세 통을 제한하므로 새 기기나 데이터 초기화까지 구별할 수는 없습니다.

### 신고와 답변

Reports 탭의 C열은 유형, D열은 내용, E열은 대상 ID입니다. F열에 개인정보가 없는 일반 텍스트로 답변을 작성합니다. 문의자는 접수할 때 받은 비공개 주소로 확인합니다. 문의가 등록돼도 운영자에게 이메일이 자동 발송되지는 않습니다. 주기적으로 확인하세요.

일반 편지 신고는 Xletter 탭의 해당 JSON에 hidden을 설정해 열람을 중지합니다. 잘못된 신고라면 해당 JSON의 hidden 값만 false로 되돌리세요. 삭제 요청의 경우 요청자의 권한을 확인한 뒤 같은 해시의 Firestore 문서와 시트 행을 삭제합니다. 신고나 삭제 시 이미 내려받은 사본, 제공자 백업·이력을 직접 회수할 수는 없습니다.

### 공개 전 검토

사이트의 약관·개인정보 안내는 운영 초안입니다. 실제 운영자·연락처, 개인정보 처리 근거, 수탁사 및 처리 국가·이전 조건, 제공자 보관 기간, 이용자 연령과 법정대리인 절차를 확인하세요. 일반 편지는 보내기 버튼을 통한 약관 동의 방식을 사용하며 별도 본인 인증이나 보호자 동의 절차는 없습니다. 법적 적합성을 보증하지 않습니다.

선택 동의 시 공개 홈에 Vercel Web Analytics와 Speed Insights를 사용합니다. 광고·결제·마케팅 이메일은 사용하지 않습니다. 선택적 펜 설정 저장을 거부해도 필기할 수 있습니다. 손글씨는 이미지로 표시되므로 중요한 내용은 텍스트로도 적어 주세요. 글꼴 라이선스는 web/gowunbatang.txt와 web/nanumpenscript.txt, 필기 도구 출처는 web/NOTICE.txt에 포함했습니다. 배경 night.png는 이 프로젝트에서 생성한 일러스트입니다. 업로드 파일의 이용 허락은 작성자가 확인해야 합니다.
