import themes from '../themes.json'
export function homeCopy(id,open){
 if(open&&id!=='christmas')return {title:'한 통씩, 서로에게',intro:'익명 편지 한 통을 쓰고, 낯선 누군가의 편지 한 통을 받아 보세요.'}
 return themes[id]
}
