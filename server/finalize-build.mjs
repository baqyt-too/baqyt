import {readFileSync,writeFileSync} from 'node:fs';
// The portal's hash router attaches its own event handlers. Only its external
// scripts need to run on the exported React shell.
const file=new URL('../out/index.html',import.meta.url);
const html=readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,tag=>/src="\/js\//.test(tag)?tag:'').replace(/<link\b[^>]*as="script"[^>]*>/gi,'');
writeFileSync(file,html);
