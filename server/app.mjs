import { authentication, adminProfile, sessionInfo, signIn, signOut, replacePassword, digest } from './auth.mjs';
import { makeStorage, publicProducts, Rejected } from './state.mjs';
import { check, text, email, integer, productData, recipientData, quote } from './validation.mjs';

const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...extra}});
const stages=['Baru','Diproses','Dikirim','Selesai'];
const mediaPattern=/^\/media\/[a-f0-9-]+\.(webp|png|jpg)$/;
const publicOrder=order=>({id:order.id,total:order.total,items:order.items,payment:order.payment});
const fullOrder=({key,...order})=>order;
const has=(value,key)=>Object.hasOwn(value,key);

async function bytes(request,limit) {
  const stated=Number(request.headers.get('content-length'));
  check(!(stated>limit),'Ukuran data melebihi batas.',413);
  if(!request.body) return new Uint8Array();
  const reader=request.body.getReader();
  const parts=[];
  let length=0;
  for(;;) {
    const next=await reader.read();
    if(next.done) break;
    length+=next.value.byteLength;
    if(length>limit) {
      await reader.cancel();
      throw new Rejected(413,'Ukuran data melebihi batas.');
    }
    parts.push(next.value);
  }
  const result=new Uint8Array(length);
  let offset=0;
  for(const part of parts) { result.set(part,offset); offset+=part.byteLength; }
  return result;
}
async function parse(request) {
  check(request.headers.get('content-type')?.startsWith('application/json'),'Format data harus JSON.',415);
  let value;
  try { value=JSON.parse(new TextDecoder().decode(await bytes(request,96_000))); }
  catch(error) { if(error instanceof Rejected) throw error; throw new Rejected(400,'Format data tidak valid.'); }
  check(value&&typeof value==='object'&&!Array.isArray(value),'Format data tidak valid.',400);
  return value;
}
async function upload(request,bucket) {
  const file=await bytes(request,5*1024*1024);
  const mime=request.headers.get('content-type');
  const starts=values=>values.every((value,index)=>file[index]===value);
  const ascii=(from,to)=>String.fromCharCode(...file.slice(from,to));
  const extension=mime==='image/png'&&starts([137,80,78,71,13,10,26,10])?'png':
    mime==='image/jpeg'&&starts([255,216,255])?'jpg':
    mime==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'?'webp':'';
  check(extension,'Unggah foto JPG, PNG, atau WebP.',415);
  const id=crypto.randomUUID()+'.'+extension;
  await bucket.put(id,file,{httpMetadata:{contentType:mime}});
  return json({path:'/media/'+id},201);
}
function adminData(state) {
  return {products:state.products, orders:state.orders.filter(order=>order.payment==='settled').map(fullOrder),
    promo:state.promo, settings:state.settings, replies:state.replies, adjustments:state.adjustments.slice(-100)};
}
function settingsData(input) {
  const s={name:text(input.name,80),email:text(input.email,150),hours:text(input.hours,150),announcement:text(input.announcement,140),
    regular:input.regular,express:input.express,free:input.free,low:input.low,showAnnouncement:input.showAnnouncement===true};
  check(s.name&&s.hours&&(!s.email||email(s.email))&&[s.regular,s.express,s.free,s.low].every(value=>integer(value,0,100_000_000)),'Periksa informasi toko dan pengiriman.');
  return s;
}
function promoData(input) {
  const p={code:text(input.code,20).toUpperCase(),kind:input.kind,discount:input.discount,minimum:input.minimum,quota:input.quota,
    begins:text(input.begins,10),ends:text(input.ends,10),active:input.active===true};
  check(/^[A-Z0-9-]{2,20}$/.test(p.code)&&['percentage','fixed'].includes(p.kind)&&integer(p.discount,1,p.kind==='percentage'?100:100_000_000)
    &&integer(p.minimum,0,100_000_000)&&integer(p.quota,0,1_000_000)
    &&[p.begins,p.ends].every(value=>!value||/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value)))
    &&(!p.begins||!p.ends||p.begins<=p.ends),'Periksa kode promo, potongan, dan masa berlaku.');
  return p;
}
function keyedOrder(state,input,now) {
  const order=state.orders.find(row=>row.id===input.id&&row.key===input.key);
  check(order&&(order.payment==='settled'||order.expires>now),'Pesanan simulasi kedaluwarsa atau tidak tersedia.',404);
  return order;
}

export async function handle(request,env,local=null) {
  const url=new URL(request.url);
  const {pathname:path}=url;
  if(!path.startsWith('/api/')&&!path.startsWith('/media/')) return null;
  try {
    if(path.startsWith('/media/')) {
      check(request.method==='GET'&&mediaPattern.test(path),'Foto tidak ditemukan.',404);
      const picture=await env.BUCKET.get(path.slice(7));
      check(picture,'Foto tidak ditemukan.',404);
      return new Response(picture.body,{headers:{'Content-Type':picture.httpMetadata?.contentType??'application/octet-stream','Cache-Control':'public,max-age=31536000,immutable','X-Content-Type-Options':'nosniff'}});
    }
    const store=makeStorage(env.DB), now=Date.now(), method=request.method;
    if(method!=='GET') check(request.headers.get('origin')===url.origin,'Asal permintaan tidak diizinkan.',403);
    if(path==='/api/catalog'&&method==='GET') {
      const state=await store.get();
      return json({products:publicProducts(state),settings:state.settings});
    }
    if(path==='/api/checkout/quote'&&method==='POST') return json(quote(await store.get(),await parse(request),now));
    if(path==='/api/checkout/order'&&method==='POST') {
      const input=await parse(request);
      const recipient=recipientData(input.recipient);
      const key=crypto.randomUUID()+crypto.randomUUID(),keyHash=await digest(key);
      const id='MF-'+crypto.randomUUID().slice(0,8).toUpperCase();
      const result=await store.change(state=>{
        const priced=quote(state,input,now);
        check(priced.total===input.expectedTotal,'Total pesanan berubah. Periksa ulang checkout.',409);
        state.orders=state.orders.filter(order=>order.payment==='settled'||order.expires>now);
        const order={...priced,id,key:keyHash,recipient,createdAt:new Date(now).toISOString(),expires:now+1_800_000,payment:'pending',status:'Baru',tracking:''};
        state.orders.push(order);
        return publicOrder(order);
      });
      return json({...result,key},201);
    }
    if(path==='/api/checkout/simulate'&&method==='POST') {
      const input=await parse(request);
      check(typeof input.key==='string'&&input.key.length===72,'Bukti simulasi tidak valid.',404);
      const key=await digest(input.key);
      return json(await store.change(state=>{
        const order=keyedOrder(state,{id:input.id,key},now);
        if(order.payment==='settled') return publicOrder(order);
        const priced=quote(state,order,now);
        check(priced.total===order.total&&priced.items.every((item,i)=>item.price===order.items[i].price),'Harga atau promo berubah. Ulangi checkout.',409);
        for(const item of order.items) state.products.find(p=>p.i===item.id).variants[item.size].stock-=item.qty;
        order.payment='settled';
        order.paidAt=new Date(now).toISOString();
        return publicOrder(order);
      }));
    }
    if(!path.startsWith('/api/admin/')) return json({message:'Halaman tidak ditemukan.'},404);
    const data=await store.get();
    const auth=await authentication(request,data,local,now,env.MFSELA_ADMIN_BOOTSTRAP_EMAIL);
    if(path==='/api/admin/session'&&method==='GET') return json(sessionInfo(data,auth));
    if(path==='/api/admin/sign-in'&&method==='POST') {
      return json({ok:true},200,{'Set-Cookie':await signIn(store,request,url,data,auth,await parse(request),local,now)});
    }
    if(path==='/api/admin/sign-out'&&method==='POST') {
      return json({ok:true},200,{'Set-Cookie':await signOut(store,url,auth)});
    }
    if(path==='/api/admin/recover'&&method==='POST') {
      return json({ok:true},200,{'Set-Cookie':await replacePassword(store,url,data,auth,await parse(request),true,local?local.recoveryKey??'':undefined)});
    }
    check(auth.active,'Masuk sebagai administrator.',401);
    if(path==='/api/admin/data'&&method==='GET') return json(adminData(data));
    if(path==='/api/admin/photo'&&method==='POST') return await upload(request,env.BUCKET);
    if(path==='/api/admin/password'&&method==='POST') {
      return json({ok:true},200,{'Set-Cookie':await replacePassword(store,url,data,auth,await parse(request),false)});
    }
    if(method!=='POST') return json({message:'Halaman tidak ditemukan.'},404);
    const input=await parse(request);
    return json(await store.change(state=>{
      check(state.sessions.some(session=>session.hash===auth.hash&&session.expires>now),'Sesi admin berakhir.',401);
      if(path==='/api/admin/product') {
        const current=state.products.find(p=>p.i===input.id);
        check(!has(input,'id')||current,'Produk tidak ditemukan.',404);
        const p=productData(input,state,current);
        if(current) Object.assign(current,p);
        else state.products.push(p);
        return p;
      }
      if(path==='/api/admin/stock') {
        const p=state.products.find(p=>p.i===input.id);
        const v=p?.variants.find(row=>row.sku===input.sku);
        const reason=text(input.reason,80);
        check(v&&integer(input.delta,-999999,999999)&&input.delta!==0&&reason,'Lengkapi perubahan stok dan alasannya.');
        const before=v.stock,after=before+input.delta;
        check(integer(after,0,999999),'Stok akhir di luar batas.');
        v.stock=after;
        state.adjustments.push({sku:v.sku,before,after,reason,date:new Date(now).toISOString()});
        state.adjustments=state.adjustments.slice(-500);
        return {stock:after};
      }
      if(path==='/api/admin/order') {
        const order=state.orders.find(row=>row.id===input.id&&row.payment==='settled');
        check(order,'Pesanan tidak ditemukan.',404);
        if(has(input,'tracking')) order.tracking=text(input.tracking,80);
        if(has(input,'status') && input.status!==order.status) {
          check(input.status===stages[stages.indexOf(order.status)+1],'Ubah status secara berurutan.');
          check(input.status!=='Dikirim'||order.tracking,'Simpan nomor resi sebelum mengirim pesanan.');
          order.status=input.status;
        }
        return fullOrder(order);
      }
      if(path==='/api/admin/promo') return state.promo=promoData(input);
      if(path==='/api/admin/settings') return state.settings=settingsData(input);
      if(path==='/api/admin/reply') {
        const p=state.products.find(p=>p.i===input.id), reply=text(input.text,600);
        check(p?.ulasan[input.index]&&reply,'Ulasan atau balasan tidak valid.');
        return state.replies[p.i+':'+input.index]={text:reply,date:new Date(now).toISOString()};
      }
      if(path==='/api/admin/profile') {
        const name=text(input.name,100), phone=text(input.phone,30), avatar=text(input.avatar,100);
        check(name&&(!avatar||mediaPattern.test(avatar)),'Periksa nama atau foto profil.');
        Object.assign(state.admin,{name,phone,avatar});
        return adminProfile(state.admin);
      }
      throw new Rejected(404,'Halaman tidak ditemukan.');
    }));
  } catch(error) {
    if(error instanceof Rejected) return json({message:error.message},error.status);
    console.error(error);
    return json({message:'Layanan toko sedang tidak tersedia. Coba kembali.'},500);
  }
}
