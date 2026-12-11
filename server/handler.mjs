import { readFile,stat } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import {database,root} from './database.mjs';
import {projectState,canReadFile} from './policy.mjs';
import {mutate} from './mutations.mjs';
import {token,digest,requireThat as check,fail,passwordHash,verify,audit,validateTree} from './security.mjs';

const prod=process.env.NODE_ENV==='production';
const originURL = process.env.PUBLIC_ORIGIN || (process.env.VERCEL_PROJECT_PRODUCTION_URL && 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL);
const origin = originURL && new URL(originURL);
if(prod && origin?.protocol!=='https:') throw Error('Set PUBLIC_ORIGIN to the public HTTPS origin');
const secure=origin?.protocol==='https:';
const port=Number(process.env.PORT||4317);
const host=process.env.HOST||'127.0.0.1';
if(!prod&&!['127.0.0.1','::1','localhost'].includes(host)) throw Error('Use production HTTPS configuration for a network interface');
const store=await database();
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.ico':'image/x-icon'};
const rates=new Map();
function limit(id,max,windowMs) {
  const now=Date.now();let r=rates.get(id);
  if(!r||r.end<=now) {r={n:0,end:now+windowMs};rates.set(id,r);}
  check(++r.n<=max,429,'RATE_LIMIT');
}
setInterval(()=>{for(const [k,v] of rates)if(v.end<=Date.now())rates.delete(k);},60000).unref();
async function body(req,max) {
  const chunks=[];let size=0;
  for await (const b of req){size+=b.length;check(size<=max,413,'FILE_TOO_LARGE');chunks.push(b);}
  return Buffer.concat(chunks);
}
function state(db,u){const data=projectState(db,u);return {data,user:data.users.find(x=>x.id===u?.id)||null};}
function detectType(b,name) {
  const head=b.subarray(0,12);
  if(head[0]===255&&head[1]===216&&head[2]===255)return 'image/jpeg';
  if(head.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'image/png';
  if(head.toString('ascii',0,3)==='GIF')return 'image/gif';
  if(head.toString('ascii',8,12)==='WEBP')return 'image/webp';
  if(head.toString('ascii',4,8)==='ftyp')return 'video/mp4';
  if(head.subarray(0,4).toString('hex')==='1a45dfa3')return 'video/webm';
  if(head.toString('ascii',0,5)==='%PDF-')return 'application/pdf';
  if(/\.(docx|xlsx|pptx)$/i.test(name)&&head[0]===80&&head[1]===75)return 'application/octet-stream';
  if(/\.(doc|xls|ppt)$/i.test(name)&&head.subarray(0,8).toString('hex')==='d0cf11e0a1b11ae1')return 'application/octet-stream';
  if(/\.txt$/i.test(name))return 'text/plain';
  fail(415,'FILE_TYPE');
}
function json(res,data){res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data));}
export async function handle(req,res){
  try {
    const expected=origin?.host;
    check(expected?req.headers.host===expected:['127.0.0.1','localhost','[::1]'].some(h=>req.headers.host===h+':'+port||req.headers.host===h),403,'HOST');
    res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' blob: https:; frame-src https://www.google.com https://maps.google.com https://www.youtube.com https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
    if(secure) res.setHeader('Strict-Transport-Security','max-age=31536000');
    const path=new URL(req.url,'http://local').pathname;
    if(!path.startsWith('/api/')){
      check(['GET','HEAD'].includes(req.method),405);
      const filename=path==='/'||path==='/index.html' ? await stat(resolve(root,'out/index.html')).then(()=>resolve(root,'out/index.html'),()=>resolve(root,'index.html')) :
        /^\/(?:assets|js|css|_next\/static)\/[\w./-]+$/.test(path)&&!path.includes('..')?resolve(root,path.startsWith('/_next')?'out':'',path.slice(1)):null;
      check(filename,404,'NOT_FOUND');
      let file;try{file=await readFile(filename);}catch{fail(404,'NOT_FOUND');}
      res.setHeader('Content-Type',types[extname(filename)]||'application/octet-stream');res.end(req.method==='HEAD'?null:file);return;
    }
    res.setHeader('Cache-Control','no-store');
    const post=req.method==='POST', ip=req.socket.remoteAddress;
    check(post||req.method==='GET',405);
    const sid=req.headers.cookie?.match(/(?:^|;\s*)bk_sid=([0-9a-f]{64})(?:;|$)/)?.[1];
    const sessionId=sid?digest(sid):'';
    const cookie=(v,ttl)=>res.setHeader('Set-Cookie','bk_sid='+v+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+ttl+(secure?'; Secure':''));
    let v={},bytes;
    if(post){
      check(!req.headers.origin || req.headers.origin===(origin?.origin||'http://'+req.headers.host),403,'ORIGIN');
      check(req.headers['sec-fetch-site']!=='cross-site',403);
      if(path==='/api/files'){
        check(sessionId,403);limit('upload:'+sessionId,100,3600000);bytes=await body(req,25*1024*1024);
      }else{
        check(req.headers['content-type']?.split(';')[0]==='application/json',415);
        try{v=JSON.parse((await body(req,2*1024*1024)).toString('utf8'));}catch(e){if(e.status)throw e;fail(400,'INVALID_JSON');}
        validateTree(v);check(v&&typeof v==='object'&&!Array.isArray(v));
      }
    }
    const result=await store.transaction(async(db,q)=>{
      const now=Date.now(),sessions=db.sessions;
      const session=sessions.find(s=>s.id===sessionId&&s.exp>now);
      const user=session&&db.users.find(u=>u.id===session.uid&&u.active&&u.role!=='parent');
      if(!post && path==='/api/state') return state(db,user);
      if(!post && /^\/api\/files\/f_[a-f0-9-]{36}$/.test(path)){
        const id=path.split('/').pop(),meta=(await q('SELECT owner_id,filename,mime FROM portal_files WHERE id=$1',[id]))[0];
        check(meta&&(canReadFile(db,user,id)||(user&&!user.mustChange&&(user.role==='admin'||meta.owner_id===user.id))),404,'NOT_FOUND');
        const row=(await q('SELECT bytes FROM portal_files WHERE id=$1',[id]))[0];
        return {download:{...meta,bytes:Buffer.from(row.bytes)}};
      }
      check(post,404);
      if(path==='/api/login'){
        limit('login:'+ip,30,300000);
        const login=String(v.login||'').trim().toLowerCase();
        const u=db.users.find(x=>x.active&&x.role!=='parent'&&x.login===login);
        check(await verify(v.password,u?.pass)&&u,401,'BAD_CREDENTIALS');
        const raw=token();db.sessions=sessions.filter(s=>s.exp>now&&s.id!==sessionId);
        db.sessions.push({id:digest(raw),uid:u.id,exp:now+1800000});
        cookie(raw,1800);u.lastLogin=new Date().toISOString();audit(db,u,'login','users',u.id);return state(db,u);
      }
      if(path==='/api/logout'){db.sessions=sessions.filter(s=>s.id!==sessionId);cookie('',0);if(user)audit(db,user,'logout','users');return state(db,null);}
      if(path==='/api/password'){
        check(user,401,'LOGIN_REQUIRED');limit('password:'+user.id,10,300000);
        check(await verify(v.current,user.pass),403,'BAD_CREDENTIALS');check(v.current!==v.password);
        user.pass=await passwordHash(v.password);user.mustChange=false;db.sessions=sessions.filter(s=>s.uid!==user.id||s.id===sessionId);
        audit(db,user,'change_password','users',user.id);return state(db,user);
      }
      if(path==='/api/track'){
        limit('track:'+ip,80,60000);
        const r=db.requests.find(r=>r.num===String(v.num).trim().toUpperCase()&&/^\d{4}$/.test(v.phone)&&r.phone.replace(/\D/g,'').endsWith(v.phone));
        return {record:r?{num:r.num,type:r.type,status:r.status,date:r.date,history:r.history.map(({date,status})=>({date,status})),appointment:r.appointment,response:r.response}:null};
      }
      if(path==='/api/view'){
        limit('views:'+ip,600,60000);
        const route=String(v.route||'/').split('?')[0].slice(0,100);
        check(/^\/?[a-z0-9/_-]*$/i.test(route)&&!['__proto__','constructor','prototype'].includes(route));
        const date=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Aqtobe'});
        const views=db.views[date]||={};views[route]=(Object.hasOwn(views,route)?Number(views[route]):0)+1;return {ok:true};
      }
      if(path==='/api/vote'){
        limit('vote:'+ip,15,60000);
        const survey=db.surveys.find(s=>s.id===v.id&&s.active);check(survey,404);
        const answers={};for(const field of survey.questions){
          const a=v.answers?.[field.id];
          check(field.type==='text'?typeof a==='string'&&a.length<=1000:Number.isInteger(a)&&a>=0&&a<field.options.length);
          answers[field.id]=a;
        }
        survey.responses.push({date:new Date().toISOString(),answers});return {ok:true};
      }
      if(path==='/api/files'){
        check(user&&!user.mustChange&&['admin','teacher','head'].includes(user.role),403);
        const name=decodeURIComponent(req.headers['x-filename']||'file').replace(/[\x00-\x1f/\\]/g,'_').slice(0,180);
        check(bytes.length>0);const mime=detectType(bytes,name),id='f_'+randomUUID();
        await q('INSERT INTO portal_files(id,owner_id,filename,mime,bytes) VALUES($1,$2,$3,$4,$5)',[id,user.id,name,mime,bytes]);
        audit(db,user,'upload','files',id);return {id};
      }
      if(path==='/api/mutate'||path==='/api/batch'){
        const changes=path==='/api/batch'?v.changes:[v];check(Array.isArray(changes)&&changes.length>0&&changes.length<=500);
        let record;for(const change of changes){
          if(change.entity==='requests'&&change.op==='add')limit('request:'+ip,12,60000);
          record=await mutate(db,user,change,q);
        }
        return {...state(db,user),record};
      }
      fail(404,'NOT_FOUND');
    },post);
    if(result.download){
      const f=result.download,inline=/^(image|video)\//.test(f.mime);
      res.setHeader('Content-Type',f.mime);res.setHeader('Content-Disposition',(inline?'inline':'attachment')+"; filename*=UTF-8''"+encodeURIComponent(f.filename));res.end(f.bytes);
    }else json(res,result);
  }catch(e){
    if(!res.headersSent){res.removeHeader('Set-Cookie');res.statusCode=e.status||500;if(!e.status)console.error(e.name,e.message);json(res,{error:e.status?e.message:'SERVER_ERROR'});}
  }
}
