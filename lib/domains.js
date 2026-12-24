import {primary,legacy} from '../domains.json'

const canonical='https://'+primary
export const production=[canonical,'https://'+legacy].includes(location.origin)
// Keep previews and local tests isolated from production letter keys.
export const linkOrigin=production?canonical:location.origin
export function isLetterOrigin(origin){
 return origin===location.origin||(production&&(origin===canonical||origin==='https://'+legacy))
}
