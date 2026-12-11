import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export function fail(status,message) { throw Object.assign(new Error(message),{status}); }
export function requireThat(ok,status=400,message='INVALID_INPUT') { if(!ok) fail(status,message); }
export const token=()=>randomBytes(32).toString('hex');
export const digest=s=>createHash('sha256').update(s).digest('hex');
export async function passwordHash(password) {
  requireThat(typeof password==='string'&&password.length>=10&&password.length<=256,400,'PASSWORD_LENGTH');
  const salt=randomBytes(16).toString('hex');
  return salt+':'+(await derive(password,salt,64)).toString('hex');
}
export async function verify(password,hash) {
  if(typeof password!=='string'||password.length>256) return false;
  const [salt,key]=(hash||'0:').split(':');
  const computed=await derive(password,salt,64), saved=Buffer.from(key||'','hex');
  return saved.length===64 && timingSafeEqual(saved,computed);
}
export function audit(db,u,action,entity,details='') {
  db.audit.unshift({id:token().slice(0,24),date:new Date().toISOString(),userId:u?.id||'',userName:u?.name||'',role:u?.role||'guest',action,entity,details});
}
export function validateTree(v,depth=0) {
  requireThat(depth<24);
  if(v===null||typeof v!=='object') return;
  for(const [k,child] of Object.entries(v)) {
    requireThat(!['__proto__','prototype','constructor'].includes(k) && k.length<=128);
    validateTree(child,depth+1);
  }
}
