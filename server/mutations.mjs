import {randomUUID,randomBytes} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {authorizeMutation, canReadFile, projectState} from './policy.mjs';
import {requireThat as check, passwordHash, audit} from './security.mjs';

const idPattern=/^[a-zA-Z0-9_-]{1,100}$/;
const roles=['admin','teacher','head'];
const types=['application','question','complaint','suggestion','food','appointment','admission','message'];
export function register(db,user,v) {
  check(types.includes(v.type));
  const now=new Date().toISOString();
  const str=(k,max)=>{const s=v[k]??'';check(typeof s==='string'&&s.length<=max);return s.trim();};
  const row={id:randomUUID(),num:'BK-'+now.slice(0,4)+'-'+randomBytes(9).toString('hex').toUpperCase(),
    userId:user?.id||'',date:now,createdAt:now,type:v.type,name:str('name',180),phone:str('phone',35),email:str('email',254),
    text:str('text',12000),childAge:str('childAge',80),egovNum:str('egovNum',120),slotId:str('slotId',100),
    appointment:str('appointment',150),status:'new',history:[{date:now,status:'new',note:''}],response:'',readByAdmin:false};
  check(row.name.length>=2 && /^[+()\d .-]{7,35}$/.test(row.phone) && row.phone.replace(/\D/g,'').length>=7 && row.text.length>=10);
  if (row.slotId) {
    const slot=db.slots.find(s=>s.id===row.slotId);
    check(row.type==='appointment'&&slot&&!slot.takenBy&&new Date(slot.date+'T'+slot.time+':00+05:00')>new Date(),409,'SLOT_UNAVAILABLE');
    slot.takenBy=row.id; row.appointment=slot.date+' '+slot.time;
  }
  db.requests.push(row);audit(db,user,'create','requests',row.num);return {id:row.id,num:row.num};
}
function fileRefs(value,out=new Set()) {
  if(typeof value==='string' && /^f_[0-9a-f-]{36}$/.test(value)) out.add(value);
  if(value&&typeof value==='object') for(const x of Object.values(value)) fileRefs(x,out);
  return out;
}
export async function mutate(db,user,change,q) {
  const {entity,op,id,before}=change, val=change.value??{};
  check(val && typeof val==='object'&&!Array.isArray(val));
  if(entity==='requests'&&op==='add') return register(db,user,val);
  check(user&&!user.mustChange,403,'FORBIDDEN');
  check(entity!=='sessions' && Object.hasOwn(db,entity));
  const setting=entity==='settings'&&op==='set';
  check(setting||Array.isArray(db[entity]));
  const action={add:'create',update:'update',remove:'delete',set:'set'}[op];
  check(action&&(op!=='set'||setting));
  const key=id||val.id||randomUUID();
  check(idPattern.test(key)&&typeof key==='string');
  const list=db[entity],old=setting?list:list.find(x=>x.id===key);
  check(op==='add'?!old:!!old,409,'CONFLICT');
  const patch={...val}; delete patch.id;
  const visible=setting?projectState(db,user).settings:projectState(db,user)[entity]?.find?.(x=>x.id===key);
  if(before && old) for(const k of Object.keys(before)) {
    if(k==='updatedAt'&&op!=='remove') continue;
    check(same(visible?.[k],before[k]),409,'CONFLICT');
  }
  const pass=patch.password;delete patch.password;
  check(!('pass' in patch)&&!('passwordHash' in patch));
  if (entity==='messages'&&old&&Array.isArray(patch.readBy)&&patch.readBy.includes(user.id)&&user.role!=='admin')
    patch.readBy=[...new Set([...(old.readBy||[]),user.id])];
  const next=op==='remove'?null:setting?{...old,...patch}:{...old,...patch,id:key};
  check(authorizeMutation(db,user,action,entity,old||null,next),403,'FORBIDDEN');
  if(entity==='users') {
    if(next) {
      next.login=String(next.login||'').trim().toLowerCase();
      check(/^[\p{L}\d_.@+-]{2,100}$/u.test(next.login)&&roles.includes(next.role)&&typeof next.name==='string'&&next.name.trim().length>0);
      check(!list.some(x=>x.id!==key&&x.login.toLowerCase()===next.login),409,'LOGIN_IN_USE');
      check(Array.isArray(next.groupIds)&&next.groupIds.every(g=>db.groups.some(x=>x.id===g)));
      check(Array.isArray(next.childIds)&&next.childIds.every(g=>db.children.some(x=>x.id===g)));
      if(pass||!old) {next.pass=await passwordHash(pass);next.mustChange=true;}
    }
    check(list.some(x=>x.id!==key&&x.active&&x.role==='admin')||(next?.active&&next.role==='admin'),409,'LAST_ADMIN');
    if(old) db.sessions=db.sessions.filter(s=>s.uid!==key);
  }
  if(next) {
    const prior=fileRefs(old);
    for(const ref of fileRefs(next)) if(!prior.has(ref)) {
      const file=(await q('SELECT owner_id FROM portal_files WHERE id=$1',[ref]))[0];
      check(file&&(file.owner_id===user.id||user.role==='admin'||canReadFile(db,user,ref)),403,'FILE_ACCESS');
    }
    if(!setting) next.updatedAt=new Date().toISOString();
  }
  if(entity==='menus'&&next) check(!list.some(x=>x.id!==key&&x.date===next.date),409,'DUPLICATE_DATE');
  if(entity==='attendance'&&next) check(!list.some(x=>x.id!==key&&x.date===next.date&&x.childId===next.childId),409,'DUPLICATE_DATE');
  if(entity==='slots'&&old?.takenBy&&op==='remove') check(false,409,'SLOT_BOOKED');
  if(setting) db.settings=next;
  else if(op==='add') list.push(next);
  else if(next) list[list.indexOf(old)]=next;
  else list.splice(list.indexOf(old),1);
  audit(db,user,action,entity,key);
  return {id:key};
}
