import { readFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const root = dirname(dirname(fileURLToPath(import.meta.url)));
const privateKeys = new Set(['users','children','plans','devnotes','messages','attendance','requests','consents','slots','surveys','audit','counters','views','sessions']);
export function seed() {
  const context = vm.createContext({ pair:(kk,ru)=>({kk,ru}), todayISO:()=>new Date().toISOString().slice(0,10), hashPassword:()=>'' });
  vm.runInContext(readFileSync(resolve(root,'js/seed.js'),'utf8'),context);
  const data = JSON.parse(JSON.stringify(context.buildSeed()));
  data.users = []; data.news = []; data.announcements = []; data.sessions = [];
  // Publish institution-specific schedules only after the kindergarten supplies them.
  for (const group of data.groups) { group.daily=[]; group.weekly=[]; }
  data.settings.mealTimes = Object.fromEntries(Object.keys(data.settings.mealTimes).map(k=>[k,'']));
  return data;
}
function split(state) {
  const pub={},priv={};
  for (const [key,val] of Object.entries(state)) (privateKeys.has(key)?priv:pub)[key]=val;
  return [JSON.stringify(pub),JSON.stringify(priv)];
}

// Both stores serialize writes. The public and restricted collections are kept in separate tables.
export async function database() {
  let pool,sqlite;
  if (process.env.DATABASE_URL) {
    const {Pool}=await import('pg');
    pool=new Pool({connectionString:process.env.DATABASE_URL,max:8});
  } else {
    if (process.env.NODE_ENV==='production') throw Error('DATABASE_URL is required in production');
    const {DatabaseSync}=await import('node:sqlite');
    const dir=resolve(process.env.BAKYT_DATA_DIR || resolve(root,'private-data'));
    mkdirSync(dir,{recursive:true,mode:0o700});
    sqlite=new DatabaseSync(resolve(dir,'portal.sqlite'));
    sqlite.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  }
  const query=async(sql,args=[],client=pool)=>{
    if (sqlite) {
      const st=sqlite.prepare(sql.replace(/\$\d+/g,'?'));
      return /^SELECT /.test(sql)?st.all(...args):st.run(...args);
    }
    return (await client.query(sql,args)).rows;
  };
  for (const table of ['public_content','private_records']) await query('CREATE TABLE IF NOT EXISTS '+table+' (id integer primary key, payload text not null)');
  await query('CREATE TABLE IF NOT EXISTS portal_files (id text primary key, owner_id text not null, filename text not null, mime text not null, bytes '+(sqlite?'BLOB':'BYTEA')+' not null)');
  let queue=Promise.resolve();
  function transaction(work,write=true) {
    const run=async()=>{
      const client=pool?await pool.connect():null;
      try {
        await query(sqlite?'BEGIN IMMEDIATE':'BEGIN',[],client);
        if (!sqlite) await query('SELECT pg_advisory_xact_lock(9471322)',[],client);
        const read=async table=>(await query('SELECT payload FROM '+table+' WHERE id=1',[],client))[0];
        const pub=await read('public_content'), priv=await read('private_records');
        const db=pub&&priv?{...JSON.parse(pub.payload),...JSON.parse(priv.payload)}:seed();
        const result=await work(db,(sql,args)=>query(sql,args,client));
        if (write || !pub) {
          const parts=split(db);
          for (const [i,t] of ['public_content','private_records'].entries()) await query('INSERT INTO '+t+' (id,payload) VALUES (1,$1) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload',[parts[i]],client);
        }
        await query('COMMIT',[],client);
        return result;
      } catch(e) { await query('ROLLBACK',[],client).catch(()=>{}); throw e; }
      finally { client?.release(); }
    };
    if (pool) return run();
    const result=queue.then(run); queue=result.catch(()=>{}); return result;
  }
  const close=async()=>{await queue;sqlite?.close();await pool?.end();};
  return {transaction,close};
}
