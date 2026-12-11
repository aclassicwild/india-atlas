import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const args=process.argv.slice(2),arg=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..',arg('--dir','.'));
const port=Number(arg('--port','4173'));
const base='/'+arg('--base','').split('/').filter(Boolean).join('/');
const prefix=base==='/'?'':base;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'};
const server=http.createServer(async(req,res)=>{
 try{
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
  let pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(prefix&&pathname===prefix){res.writeHead(302,{Location:prefix+'/'});res.end();return;}
  if(prefix&&!pathname.startsWith(prefix+'/')){res.writeHead(404);res.end('Not found');return;}
  pathname=pathname.slice(prefix.length);
  if(pathname==='/')pathname='/index.html';
  const parts=pathname.split('/').filter(Boolean);
  if(parts.some(p=>p.startsWith('.')||p.includes('\\'))||!['index.html','src','data','assets','licenses'].includes(parts[0])){res.writeHead(404);res.end('Not found');return;}
  const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)||!(await stat(file)).isFile()){res.writeHead(404);res.end('Not found');return;}
  const body=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':body.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});res.end(req.method==='HEAD'?undefined:body);
 }catch(e){res.writeHead(e.code==='ENOENT'?404:400);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`India Atlas: http://127.0.0.1:${port}${prefix}/`));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
