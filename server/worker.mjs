import { handle } from './app.mjs';
import { assets } from 'mfsela:assets';

function videoResponse(request, payload, headers) {
  const length = payload.length / 4 * 3 - (payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0);
  headers['Accept-Ranges']='bytes';
  headers['Content-Length']=String(length);
  if(request.method==='HEAD') return new Response(null,{headers});

  const bytes=Uint8Array.from(atob(payload),byte=>byte.charCodeAt(0));
  const range=request.headers.get('Range')?.match(/^bytes=(\d*)-(\d*)$/);
  if(!range || (!range[1] && !range[2])) return new Response(bytes,{headers});

  const start=range[1] ? Number(range[1]) : Math.max(0,length-Number(range[2]));
  const end=range[1] && range[2] ? Math.min(length-1,Number(range[2])) : length-1;
  if(start>end || start>=length) {
    headers['Content-Range']='bytes */'+length;
    headers['Content-Length']='0';
    return new Response(null,{status:416,headers});
  }
  headers['Content-Range']='bytes '+start+'-'+end+'/'+length;
  headers['Content-Length']=String(end-start+1);
  return new Response(bytes.subarray(start,end+1),{status:206,headers});
}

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
    if(contentType==='video/mp4') return videoResponse(request,payload,headers);
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(payload),byte=>byte.charCodeAt(0)),{headers});
  },
};
