import { check, email, text } from './validation.mjs';

const day=86_400_000;
const hex=buffer=>Array.from(new Uint8Array(buffer),byte=>byte.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
export const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const cookieKey='mfsela_admin';
const tokenFrom=req=>req.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieKey+'='))?.slice(cookieKey.length+1);
const cookie=(url,value,maxAge)=>cookieKey+'='+value+'; Path=/api/admin; HttpOnly; SameSite=Strict'+(url.protocol==='https:'?'; Secure':'')+(maxAge===undefined?'':'; Max-Age='+maxAge);
const passwordRule=password=>typeof password==='string'&&password.length>=12&&password.length<=128;
async function passwordHash(password,salt) {
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256));
}
function equal(a,b) {
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length) return false;
  let differences=0;
  for(let i=0;i<a.length;i++) differences|=a.charCodeAt(i)^b.charCodeAt(i);
  return differences===0;
}
function platform(req,local) {
  if(local) return {id:'local-owner',email:'',name:''};
  const id=req.headers.get('oai-authenticated-user-id');
  if(!id) return null;
  const encoded=req.headers.get('oai-authenticated-user-full-name');
  let name=encoded??'';
  if(encoded&&req.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8') {
    try { name=decodeURIComponent(encoded); } catch { name=''; }
  }
  return {id,email:req.headers.get('oai-authenticated-user-email')??'',name};
}
export function adminProfile(admin) {
  const {name,email,phone,avatar}=admin;
  return {name,email,phone,avatar,role:'Administrator'};
}
export async function authentication(req, data, local, now, bootstrapEmail='') {
  const visitor=platform(req,local);
  const allowedEmail=bootstrapEmail.trim().toLowerCase();
  const mayEnroll=Boolean(local||(allowedEmail&&visitor?.email.toLowerCase()===allowedEmail));
  const owner=Boolean(visitor&&(data.admin?visitor.id===data.admin.owner:mayEnroll));
  const token=owner?tokenFrom(req):null;
  const hash=token?await digest(token):null;
  const active=Boolean(hash&&data.sessions.some(session=>session.hash===hash&&session.expires>now));
  return {visitor,owner,active,hash};
}
export function sessionInfo(data,auth) {
  return {authenticated:auth.active, setup:!data.admin&&auth.owner,
    needsSiteSignIn:!auth.visitor, email:auth.owner?(data.admin?.email??auth.visitor?.email??''):'',
    profile:auth.active?adminProfile(data.admin):null,
  };
}
async function createSession(storage, url, remember, now, credentialHash) {
  const token=random(),hash=await digest(token),maxAge=remember?day*7:day;
  await storage.change(state=>{
    check(state.admin.hash===credentialHash,'Kata sandi sudah berubah. Masuk kembali.',409);
    state.sessions=state.sessions.filter(session=>session.expires>now).slice(-19);
    state.sessions.push({hash,expires:now+maxAge});
  });
  return cookie(url,token,remember?Math.floor(maxAge/1000):undefined);
}
export async function signIn(storage,req,url,data,auth,input,local,now) {
  check(auth.owner,'Masuk menggunakan akun ChatGPT pemilik situs.',403);
  const address=text(input.email,150).toLowerCase(),password=input.password;
  check(email(address)&&passwordRule(password),'Gunakan email valid dan kata sandi 12–128 karakter.');
  const actor=auth.visitor.id;
  let credentialHash=data.admin?.hash;
  if(!data.admin) {
    check(local||Boolean(auth.visitor.email)&&address===auth.visitor.email.toLowerCase(),'Gunakan email akun ChatGPT pemilik situs.',403);
    const salt=random(),hash=await passwordHash(password,salt);
    credentialHash=hash;
    await storage.change(state=>{
      check(!state.admin,'Akun admin sudah disiapkan. Silakan masuk.',409);
      state.admin={owner:actor,email:address,name:auth.visitor.name||address.split('@')[0],phone:'',avatar:'',salt,hash};
    });
  } else {
    await storage.change(state=>{
      state.attempts=state.attempts.filter(entry=>entry.time>now-900_000);
      check(state.attempts.filter(entry=>entry.actor===actor).length<8,'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',429);
      state.attempts.push({actor,time:now});
    });
    const valid=await passwordHash(password,data.admin.salt);
    check(address===data.admin.email&&equal(valid,data.admin.hash),'Email atau kata sandi salah.',401);
    await storage.change(state=>{state.attempts=state.attempts.filter(entry=>entry.actor!==actor);});
  }
  return createSession(storage,url,input.remember===true,now,credentialHash);
}
export async function signOut(storage,url,auth) {
  if(auth.hash) await storage.change(state=>{state.sessions=state.sessions.filter(session=>session.hash!==auth.hash);});
  return cookie(url,'',0);
}
export async function replacePassword(storage,url,data,auth,input,reset,localKey,now=Date.now()) {
  check(data.admin&&auth.owner&&(reset||auth.active),'Akses admin diperlukan.',403);
  if(reset) {
    const valid=localKey===undefined ? Boolean(auth.visitor.email)&&text(input.email,150).toLowerCase()===data.admin.email
      : Boolean(localKey)&&equal(String(input.recovery??''),localKey)&&text(input.email,150).toLowerCase()===data.admin.email;
    check(valid,'Akun ini belum terverifikasi untuk pemulihan.',403);
  } else {
    check(passwordRule(input.current)&&equal(await passwordHash(input.current,data.admin.salt),data.admin.hash),'Kata sandi saat ini salah.',401);
  }
  check(passwordRule(input.password)&&input.password===input.confirmation,'Kata sandi baru harus 12–128 karakter dan konfirmasinya harus sama.');
  const salt=random(),hash=await passwordHash(input.password,salt);
  await storage.change(state=>{
    check(state.admin.hash===data.admin.hash,'Kata sandi sudah berubah. Masuk kembali.',409);
    Object.assign(state.admin,{salt,hash});
    state.sessions=[];
    state.attempts=[];
  });
  return reset?cookie(url,'',0):createSession(storage,url,false,now,hash);
}
