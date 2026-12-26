# Xletter 관리실과 비공개 백업

[관리실](https://xletter.kro.kr/admin)

관리실은 Google 로그인과 인증 앱 확인 후 열립니다. 관리자가 버튼을 누를 때만 Vercel에서 실행합니다. 예약 백업과 자동 삭제는 꺼져 있습니다. 기존 GitHub Actions 백업 워크플로는 꺼 둡니다.

## 처음 연결할 때

Node 24와 npm ci로 의존성을 준비합니다. 아래 명령은 **최초 설정 때만** 신뢰하는 개인 PC에서 실행하세요. 기존 운영 키가 있다면 재사용합니다.

```sh
node backup/setup.cjs init "$HOME/xletter-private"
```

새 비공개 폴더에 admin.credentials와 worker.credentials가 생성됩니다. 기존 폴더에는 기록하지 않습니다. 관리자 파일은 ADMIN_TOTP와 ADMIN_SCRIPT_SECRET, 실행기 파일은 BACKUP_KEY를 담고 있습니다. 인증 앱에는 ADMIN_TOTP만 입력하고 백업 키는 별도 안전한 장소에도 보관하세요. 두 파일 모두 채팅이나 저장소에 올리지 마세요. 명령은 계정 등록이나 운영 설정 변경을 수행하지 않습니다.

아래 1~3단계에 따라 각 환경에 필요한 값을 구성한 뒤 해당 환경에서 검사합니다. 온라인 옵션 없이 실행하면 형식과 누락된 항목을 확인합니다. 값은 출력하지 않습니다.

```sh
node backup/setup.cjs admin
node backup/setup.cjs worker
node backup/setup.cjs admin --online
node backup/setup.cjs worker --online
```

온라인 검사는 읽기 전용입니다. 관리 DB 접속, Apps Script 관리자 인증, 시트 세 탭의 ID와 헤더, Firestore 테스트 문서 경로의 읽기 권한, Drive 폴더 공개 범위와 남은 용량을 확인합니다. 편지 본문과 문의 목록을 요청하거나 알림을 발송하지 않습니다. Google 로그인 및 파일 쓰기는 실제 로그인과 승인된 최초 백업에서 따로 확인하세요. 온라인 검사에는 최신 Code.gs 배포가 필요합니다.

## 1. 관리자 설정

1. 별도 관리용 Firebase 프로젝트에서 Firestore 기본 DB를 만드세요. 클라이언트 규칙은 모든 읽기와 쓰기를 거부합니다. 관리 프로젝트에만 Cloud Datastore User 권한을 가진 서비스 계정 JSON을 Vercel Production의 `CONTROL_SERVICE_ACCOUNT_JSON`에 등록합니다. 관리 상태와 작업, 감사 기록 및 세션은 `xletterAdmin/state` 아래에 있습니다. sessions 컬렉션 그룹의 expires 필드에 TTL을 설정하면 만료 세션도 정리됩니다. TTL 설정과 관계없이 만료된 인증은 거절합니다.
2. Google Cloud에서 웹 애플리케이션용 OAuth 클라이언트를 만드세요. 리디렉션 URI는 `https://xletter.kro.kr/api/admin?action=callback`입니다. Vercel에 `ADMIN_GOOGLE_ID`, `ADMIN_GOOGLE_SECRET`, 관리자 Google 이메일 `ADMIN_EMAIL`, 해당 계정의 OpenID Connect 식별자 `ADMIN_SUB`를 등록합니다. SUB는 이메일이나 프로젝트 번호와 다릅니다. 아래 로컬 연결 도구의 admin 모드로 확인할 수 있습니다.
3. 위에서 만든 ADMIN_TOTP 또는 비밀 관리 도구에서 생성한 20바이트 이상의 Base32 키를 인증 앱에 등록하세요. SHA-1, 6자리, 30초 TOTP입니다. 같은 키를 `ADMIN_TOTP`에 넣습니다. Google 계정에도 별도 2단계 인증을 켜세요. Vercel 재배포 후 관리자 로그인을 시험합니다. 세션은 30분, 변경 작업 인증은 5분간 유효합니다. 인증 만료 후에는 새 코드로 로그인하고 작업을 다시 선택하세요. 5분 동안 실패 5회 시 남은 시간 동안 차단합니다.
4. [Apps Script 안내](../google/SETUP.md)에 따라 최신 [Code.gs](../google/Code.gs)로 교체하고 setupCommunity를 실행합니다. 기존 속성을 유지하고 위에서 준비한 별도 값 `ADMIN_SCRIPT_SECRET`을 스크립트 속성과 Vercel 양쪽에 등록합니다. 기존 웹 앱 배포를 새 버전으로 갱신합니다. 기존 편지의 생성일, 접수함과 답변 기능에 필요합니다.
5. 신고 숨김 해제 전 같은 편지에 대한 다른 신고를 확인하세요. 삭제는 요청자 권한 확인 후 승인합니다. 접수 후 10일이 지나면 기존 정리 작업이 삭제합니다. 점검 모드는 새 편지 생성만 중단합니다. 관리 프로젝트가 연결된 뒤에는 새 편지를 만들 때 관리 DB 읽기가 필요합니다.

계정과 키는 코드, 채팅, 공개 저장소, 미리보기 환경에 넣지 마세요. 백업 전용 자격 증명은 신뢰하는 운영 프로젝트의 서버에서만 사용하세요.

## 2. Google Drive 연결

신뢰하는 로컬 PC에서 Node 24로 npm ci를 실행합니다. 별도 Google Cloud 웹 OAuth 클라이언트에 리디렉션 URI `http://127.0.0.1:49577/oauth`를 등록하고 Drive API를 사용 설정합니다. Drive 연결에는 drive.file 범위만 씁니다. 외부 OAuth 앱이 테스트 상태면 갱신 토큰이 일주일 만에 만료될 수 있습니다.

로컬 셸에 `DRIVE_CLIENT_ID`, `DRIVE_CLIENT_SECRET`을 안전하게 주입한 뒤 필요한 명령만 실행하세요. 브라우저에서 출력된 Google 인증 주소를 열고 계정을 확인합니다. 기존 파일을 덮어쓰지 않습니다.

```sh
node backup/connect.cjs admin "$HOME/xletter-admin.credentials"
node backup/connect.cjs A "$HOME/xletter-a.credentials"
node backup/connect.cjs B "$HOME/xletter-b.credentials"
```

admin은 허용 계정 이메일과 SUB를 기록합니다. A와 B는 각 계정에 앱 전용 비공개 폴더를 만들고 폴더 ID와 토큰을 로컬 파일에 기록합니다. A를 현재 Google One 계정으로 사용하세요. B는 이전할 때 추가해도 됩니다. 설정을 비밀 저장소에 옮긴 뒤 기기 사본을 안전하게 관리하세요. 같은 이름으로 반복 연결하면 별도 폴더가 생깁니다. 이전 폴더 ID를 보관하세요.

## 3. 관리자 수동 백업

**안드로이드 일괄 등록** · 기존 Termux에서 아래 명령을 실행합니다.

```sh
cd ~/Xletter && git pull --ff-only && bash backup/phone-env.sh
```

처음 다운로드 폴더 권한이 필요하면 termux-setup-storage를 실행하고 위 명령을 다시 실행합니다. 기존 xletter-backup-reader 계정 JSON과 백업용 OAuth 웹 클라이언트 JSON을 번호로 선택하세요. OAuth 파일이 없으면 Enter를 누르고 기존 클라이언트 정보를 사용합니다. 스프레드시트 주소를 입력하면 지정한 세 탭의 이름과 ID만 조회합니다. BACKUP_KEY와 Drive A 연결 정보는 Termux의 기존 파일에서 가져옵니다.

Vercel 프로젝트의 Settings → Environment Variables에서 Production만 선택하고 Import .env로 Termux → xletter-private의 새 backup-….env를 가져옵니다. 적용 범위와 항목을 검토한 뒤 저장하고 Redeploy합니다. 기존 관리자 설정은 그대로 유지됩니다. SOURCE_ACCOUNT_BASE64는 읽기 계정 JSON을 한 줄로 옮기기 위한 값이며 비밀 키를 포함합니다. 가져온 뒤 임시 .env만 안전하게 삭제하고 기존 키 원본은 보관하세요. Discord와 Drive B는 선택 사항입니다.

일반 편지 본문과 신고 내용까지 백업 대상입니다. 실제 백업에 앞서 이용자 고지, 보관 기한, 삭제 요청 시 이전 백업의 파기 방식과 기한, 접근 권한, 국외 처리, 복구 키 보관 책임자를 확정하세요. 개별 편지 삭제는 과거 암호화 파일에서 즉시 지워지지 않습니다. 이 정책과 고지를 적용하기 전에는 아래 승인 변수를 설정하지 마세요.

Vercel → Xletter → Settings → Environment Variables에서 아래 값을 **Production에만** 등록하고 다시 배포하세요. 관리실의 백업 설정 필요 항목에서 누락된 이름을 확인할 수 있습니다. 기존 GitHub Secrets의 값은 읽어 올 수 없으므로 원래 보관한 값을 사용하세요. Google Drive 폴더나 기존 백업 키를 새로 만들 필요가 없습니다.

| Vercel 환경변수 | 용도 |
|---|---|
| CONTROL_SERVICE_ACCOUNT_JSON | 관리 DB 작업 큐와 기록 |
| SOURCE_ACCOUNT_JSON, ASSET_PROJECT | 원본 시트 뷰어 및 원본 Firestore Cloud Datastore Viewer 권한 전용 서비스 계정과 원본 프로젝트 ID. Google Sheets API 활성화 |
| BOOK_ID, XLETTER_SHEET_ID, REPORTS_ID, RANDOMLETTERS_ID | Apps Script 속성 BOOK_ID, XLETTER_SHEET_ID, Reports_ID, RandomLetters_ID 순서대로 사용 |
| SHEET_OFFSET_MINUTES | 원본 스프레드시트의 시간대. 서울 기본 540. 고정 오프셋을 사용하므로 서울로 맞추는 것을 권장 |
| DRIVE_CLIENT_ID, DRIVE_CLIENT_SECRET, DRIVE_A_FOLDER, DRIVE_A_TOKEN | Drive 연결 앱과 A 계정. B도 사용하면 DRIVE_B_FOLDER, DRIVE_B_TOKEN 추가 |
| BACKUP_KEY | 안전하게 생성한 무작위 32바이트의 Base64 값. 복구용 사본은 별도 비밀 보관소에 보관. 기존 파일을 검증하기 전에 교체 금지 |
| BACKUP_DISCORD | 선택 사항. 전용 비공개 Discord 웹후크. 작업 종류, 성공 여부, 건수 또는 경고만 전송 |
| BACKUP_POLICY_APPROVED | 사전 정책 및 고지 완료 시에만 yes |

**저장소 확인**은 DRIVE_CLIENT_ID, DRIVE_CLIENT_SECRET, DRIVE_A_FOLDER, DRIVE_A_TOKEN 네 가지로 먼저 실행할 수 있습니다. Drive B를 기본으로 선택했다면 B의 정보가 필요합니다. 이 단계는 폴더와 용량만 조회하고 편지를 가져오지 않습니다.

이전 작업이 대기 중이면 **대기 취소**를 먼저 누릅니다. 저장소 확인 → 지금 백업하기 → 백업 이력 → 검증 → 복구 연습 순으로 확인합니다. 매번 전체 백업을 만들며 기존 증분 백업도 읽을 수 있습니다. 복구 연습은 최신 원본과 대조 후 메모리에서 수행합니다.

버튼을 누른 뒤 완료될 때까지 화면을 열어 두세요. 서버 실행 한도는 최대 300초입니다. 연결이 끊기면 관리실에 다시 들어가 백업 이력과 Drive를 확인하세요. 종료되지 않은 요청은 마지막 진행 기록에서 약 5분 10초 뒤 잠금을 해제할 수 있습니다. 자동 재시도는 없습니다.

## 4. 안전 기준과 복구

- 세 탭과 연결된 첨부물을 읽고 시트 변경 여부를 대조합니다. 기기 임시저장과 보관함은 제외합니다. gzip 압축 및 AES-256-GCM 암호화 후 재다운로드하여 복호화, 건수와 첨부물 해시를 검증합니다.
- 전체 시트를 메모리에 읽으며 한 파일의 압축 해제 한도는 256 MiB입니다. 큰 DB는 Vercel의 시간이나 메모리 한도에 먼저 도달할 수 있습니다.
- 용량 및 구독 만료 알림은 해당 날짜에 관리자가 작업을 실행하고 Discord가 연결된 경우에만 전송됩니다.
- 계정 이전은 B 연결 → 저장소 확인 → 전체 또는 선택 복사 → 복사 결과와 남은 용량 확인 → 관리자가 기본 저장소 변경 순입니다. 복사 중 설정은 유지됩니다. 향후 백업만 B에 남기려면 복사 없이 확인 후 변경합니다. 이중 저장은 양쪽 모두에 기록합니다. 복사나 설정 변경으로 A 파일은 지워지지 않습니다.
- 보호본, 증분에 필요한 기준본, 각 계정에 더 최신의 검증된 전체본이 없는 파일은 휴지통으로 보낼 수 없습니다. 휴지통으로 옮긴 파일은 Google 정책에 따라 영구 삭제될 수 있습니다.
- 실행기에서 아래 명령으로 암호화 파일을 내려받거나 새 비공개 폴더에 격리 복구할 수 있습니다. ID는 관리실의 전체 백업 ID입니다. 특정 계정에서 읽으려면 READ_DRIVE=A 또는 B를 지정합니다. 오프라인 검증은 파일과 BACKUP_KEY만 필요합니다.

```sh
node backup/worker.cjs export "$ID" "$HOME/xletter-export"
node backup/offline.cjs "$HOME/xletter-export" "$ID"
node backup/worker.cjs restore "$ID" "$HOME/xletter-quarantine"
node backup/worker.cjs restore "$ID" "$HOME/xletter-single" "$LETTER_ROW_ID"
```

격리 결과는 평문을 포함할 수 있습니다. 암호화된 로컬 디스크를 사용하세요. 최신 원본에서 확인할 수 없는 편지, 만료·삭제된 편지, 승인 후 보류 기간이 지난 편지는 복구하지 않습니다. 신고 숨김, 예약 삭제 및 링크 식별값은 최신 상태를 유지합니다. 전체 원본이 소실됐다면 오프라인 검증만 하고 권한과 삭제 이력이 별도로 확인될 때까지 공개를 보류하세요. 실제 운영 반영은 자동화하지 않습니다. 현재 DB 안전 백업, 별도 격리 검증, 관리자 승인 후에만 진행하세요.
