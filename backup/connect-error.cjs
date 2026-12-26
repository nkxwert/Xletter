// Do not print exceptions, URLs, authorization codes or Google response bodies.
module.exports=function message(stage,e){
 const code=e?.response?.data?.error
 if(code==='invalid_client'||code==='unauthorized_client')return 'CLIENT · 같은 웹 클라이언트의 ID와 활성 상태인 Client secret 원문을 다시 입력하세요.'
 if(code==='invalid_grant')return 'GRANT · 이전 탭을 닫고 명령을 다시 실행해서 새 링크를 한 번만 열어 주세요.'
 if(code==='redirect_uri_mismatch')return 'REDIRECT · 승인된 리디렉션 URI에 http://127.0.0.1:49577/oauth 를 등록하세요.'
 if(['ENOTFOUND','ETIMEDOUT','ECONNRESET','EAI_AGAIN','ENETUNREACH'].includes(e?.cause?.code||e?.code))return 'NETWORK · 네트워크를 확인하고 다시 실행하세요.'
 if(stage==='VERIFY')return 'VERIFY · 휴대폰의 날짜 및 시간 자동 설정과 Google 계정 이메일 인증을 확인하세요.'
 if(stage==='SAVE')return 'SAVE · 파일이 이미 있는지, 저장 공간과 쓰기 권한이 있는지 확인하세요.'
 if(stage==='DRIVE')return 'DRIVE · Google Drive API와 앱의 Drive 권한을 확인하세요.'
 return 'TOKEN · Google 토큰 발급 실패. 같은 클라이언트의 ID와 보안 비밀번호를 확인하세요.'
}
