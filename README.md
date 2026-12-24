# Xletter

Vercel에서 프로젝트 루트를 가져오면 vercel.json의 빌드 설정을 사용합니다.
빌드 명령은 `npm run build`이며 출력 폴더는 `web`입니다.

로컬에서는 Node.js 22 이상에서 `npm ci`, `npm run build`, `python -m http.server 3000 --directory web` 순으로 실행하세요.

- / 메인
- /#write 편지 쓰기
- /#sample 로딩과 개봉 예시

상단 디자인 메뉴에서 편지지와 규격, 배경을 설정합니다. 직접 입력은 각 변 80~400mm 범위입니다.
펜 모드에서는 두 손가락으로 이동 및 확대할 수 있습니다. 하단 배율을 누르면 화면에 맞춥니다.

현재는 메모리 기반 목업입니다. 사진과 편지 데이터를 서버로 보내지 않습니다. 새로고침 시 작성 내용이 사라집니다.
app.jsx의 fetchSample은 예시 전용입니다. Apps Script와 Firebase를 연결하기 전에는 사용자별 링크나 영구 저장이 제공되지 않습니다.
