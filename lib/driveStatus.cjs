// Only these fixed codes may leave the Drive adapter. Never return provider payloads.
module.exports={
 DRIVE_CONFIG:'Drive 폴더 ID는 주소 전체가 아닌 ID만 입력하세요. 연결에 사용한 OAuth 값도 확인하세요.',
 DRIVE_CLIENT:'Drive 연결에 사용한 OAuth 클라이언트 ID와 보안 비밀번호가 한 쌍인지 확인하세요.',
 DRIVE_TOKEN:'Google이 갱신 토큰을 거절했어요. Drive 연결 당시 클라이언트와 토큰이 맞는지 확인하세요. 테스트 앱 토큰은 만료될 수 있어요.',
 DRIVE_AUTH:'Google 인증에 실패했어요. Drive 계정 연결을 확인하세요.',
 DRIVE_API:'백업 OAuth 클라이언트를 만든 프로젝트에서 Google Drive API를 사용 설정하세요.',
 DRIVE_ACCESS:'Google이 접근을 거부했어요. Drive 앱의 파일 권한과 계정 설정을 확인하세요.',
 DRIVE_FOLDER:'앱에서 백업 폴더를 볼 수 없어요. 연결 당시의 폴더 ID와 계정이 맞는지, 폴더가 휴지통에 있는지 확인하세요.',
 DRIVE_TYPE:'입력한 ID가 Google Drive 폴더가 아니에요.',
 DRIVE_SPACE:'Google Drive 사용량을 조회할 수 없어요. 계정의 저장용량을 확인하세요.',
 DRIVE_LIMIT:'Google Drive 요청 한도에 도달했어요. 잠시 뒤 다시 시도하세요.',
 DRIVE_NETWORK:'Drive에 연결하지 못했어요. 잠시 뒤 다시 시도하세요.',
 DRIVE_FILE:'Drive에서 백업 파일을 처리하지 못했어요.',
 DRIVE_DUPLICATE:'같은 이름의 백업 파일이 둘 이상 있어요. 원본을 보존하고 이력을 확인하세요.',
 PRIVATE:'본인 소유의 공유되지 않은 폴더와 파일만 사용할 수 있어요. 휴지통 상태도 확인하세요.',
 FULL:'저장 공간이 부족해요. 기존 백업은 유지됩니다.',
 QUOTA:'Drive에 표시된 저장용량과 사용량을 확인하세요.'
}
