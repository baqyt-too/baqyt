import {database} from './database.mjs';
import {randomUUID} from 'node:crypto';
import {passwordHash,audit,requireThat} from './security.mjs';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
const store=await database();
try {
  let silent=false;
  const output=new Writable({write(chunk,enc,done){if(!silent)process.stdout.write(chunk,enc);done();}});
  const io=createInterface({input:process.stdin,output,terminal:!!process.stdin.isTTY});
  let password;
  try {
    if(await store.transaction(db=>db.users.some(u=>u.active&&u.role==='admin'),false)) {
      console.log('Әкімші тіркелген. / Кабинет администратора уже создан.');
    } else {
      process.stdout.write('Әкімші / admin — жаңа құпиясөз (кемінде 10 таңба) / новый пароль (от 10 символов): ');
      silent=true; password=await io.question('');process.stdout.write('\n');
      const hash=await passwordHash(password);password='';
      await store.transaction(db=>{
        requireThat(!db.users.some(u=>u.active&&u.role==='admin'),409,'ADMIN_EXISTS');
        const admin={id:randomUUID(),login:'admin',name:'Әкімші',pass:hash,role:'admin',active:true,mustChange:false,childIds:[],groupIds:[],createdAt:new Date().toISOString()};
        db.users.push(admin);audit(db,admin,'create','users',admin.id);
      });console.log('Әкімші тіркелді. / Администратор создан.');
    }
  } finally {io.close();}
} catch(e) {console.error(e.message);process.exitCode=1;} finally {await store.close();}

