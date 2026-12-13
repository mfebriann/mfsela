import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { handle } from './app.mjs';

export function localApi() {
  let initialized;
  async function bindings() {
    const root=resolve(process.env.MFSELA_DATA_DIR??'.mfsela');
    const files=join(root,'photos');
    await mkdir(files,{recursive:true,mode:0o700});
    const db=new DatabaseSync(join(root,'admin.sqlite'));
    db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    db.exec(await readFile(resolve('drizzle/0000_admin.sql'),'utf8'));
    return {
      DB:{prepare(sql){
        const statement=db.prepare(sql);
        const bind=(...args)=>({
          first:()=>statement.get(...args),
          run:()=>({meta:{changes:Number(statement.run(...args).changes)}}),
        });
        return {...bind(),bind};
      }},
      BUCKET:{
        put:async(key,body)=>await writeFile(join(files,key),body,{mode:0o600}),
        async get(key){
          try {
            const ext=key.split('.').at(-1);
            const contentType=ext==='jpg'?'image/jpeg':'image/'+ext;
            return {body:await readFile(join(files,key)),httpMetadata:{contentType}};
          } catch (error) { if(error.code==='ENOENT') return null; throw error; }
        },
      },
    };
  }
  return async (req,res,next)=>{
    if(!/^\/(api|media)\//.test(req.url??'')) return next();
    try {
      const address=req.socket.remoteAddress;
      const loopback=address==='127.0.0.1'||address==='::1'||address==='::ffff:127.0.0.1';
      if(req.url.startsWith('/api/admin/')&&!loopback) {
        res.writeHead(403,{'Content-Type':'application/json'}).end(JSON.stringify({message:'Akses admin lokal hanya tersedia melalui loopback.'}));
        return;
      }
      const origin='http://'+req.headers.host;
      const method=req.method;
      const request=new Request(new URL(req.url,origin),{
        method,headers:req.headers,
        ...(method!=='GET'&&method!=='HEAD'?{body:Readable.toWeb(req),duplex:'half'}:{}),
      });
      initialized??=bindings();
      const result=await handle(request,await initialized,{recoveryKey:process.env.MFSELA_LOCAL_RECOVERY_KEY});
      if(!result) return next();
      res.writeHead(result.status,Object.fromEntries(result.headers));
      if(result.body) Readable.fromWeb(result.body).pipe(res);
      else res.end();
    } catch(error) {
      console.error(error);
      res.writeHead(500,{'Content-Type':'application/json'}).end(JSON.stringify({message:'Layanan lokal gagal dimulai.'}));
    }
  };
}
