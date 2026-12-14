import { handle } from './app.mjs';
import { assets } from 'mfsela:assets';

export default {
  async fetch(request, env) {
    const response=await handle(request,env);
    if(response) return response;
    const url=new URL(request.url);
    if(MFSELA_ADMIN_PREVIEW && url.pathname==='/' && (request.method==='GET'||request.method==='HEAD')) {
      return Response.redirect(new URL('/admin'+url.search,url),302);
    }
    if(request.method!=='GET'&&request.method!=='HEAD') return new Response('Method not allowed',{status:405});
    const asset=assets[url.pathname]??(!url.pathname.split('/').pop().includes('.')?assets['/index.html']:null);
    if(!asset) return new Response('Not found',{status:404});
    const [contentType,payload,cache]=asset;
    const headers={'Content-Type':contentType,'Cache-Control':cache,'X-Content-Type-Options':'nosniff'};
    if(url.pathname==='/admin'||url.pathname.startsWith('/admin/')) headers['X-Robots-Tag']='noindex';
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(payload),byte=>byte.charCodeAt(0)),{headers});
  },
};
