import {cp} from 'node:fs/promises';
for (const directory of ['assets','css','js']) {
  await cp(directory,'out/'+directory,{recursive:true});
}
