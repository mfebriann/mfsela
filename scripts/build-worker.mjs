import { readdir, readFile, mkdir } from 'node:fs/promises';
import { relative, join } from 'node:path';
import { build } from 'esbuild';
import sharp from 'sharp';

const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4'};
const assets={};
async function walk(path) {
  for(const entry of await readdir(path,{withFileTypes:true})) {
    const next=join(path,entry.name);
    if(entry.isDirectory()) { await walk(next); continue; }
    const key='/'+relative('dist',next).replaceAll('\\','/');
    let data=await readFile(next);
    let type=types[key.slice(key.lastIndexOf('.'))]??'application/octet-stream';
    if(key.startsWith('/Aset/')&&type==='image/png') {
      data=await sharp(data).webp({quality:91}).toBuffer();
      type='image/webp';
    }
    assets[key]=[type,data.toString('base64'),key.startsWith('/assets/')?'public,max-age=31536000,immutable':'public,max-age=300'];
  }
}
await walk('dist');
await mkdir('dist/server',{recursive:true});
await build({
  entryPoints:['server/worker.mjs'],outfile:'dist/server/index.js',bundle:true,format:'esm',target:'es2022',minify:true,
  define:{MFSELA_ADMIN_PREVIEW:JSON.stringify(process.env.VITE_MFSELA_ADMIN_PREVIEW==='true')},
  plugins:[{name:'mfsela-assets',setup(build){
    build.onResolve({filter:/^mfsela:assets$/},()=>({path:'assets',namespace:'mfsela'}));
    build.onLoad({filter:/.*/,namespace:'mfsela'},()=>({contents:'export const assets='+JSON.stringify(assets),loader:'js'}));
  }}],
});
