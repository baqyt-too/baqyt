import http from 'node:http';
import {handle} from './handler.mjs';
const port = Number(process.env.PORT || 4317);
const host = process.env.HOST || '127.0.0.1';
const server = http.createServer(handle);
server.requestTimeout = 60000;
server.listen(port,host,()=>console.log('Bakyt portal listening on '+host+':'+port));
