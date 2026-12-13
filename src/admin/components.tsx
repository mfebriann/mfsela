import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff, ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { photo } from '../model'
import type { Session } from './types'

export const asError = (error:unknown) => error instanceof Error ? error.message : 'Perubahan gagal disimpan.'
export const dateText=(value:string,short=false)=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:short?'short':'long',year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(value))
export const initials=(name:string)=>name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase()
export function Field({label,...input}: InputHTMLAttributes<HTMLInputElement> & {label:string}) {
  return <label className="ad-field"><span>{label}</span><input {...input}/></label>
}
export function Select({label,options,value,onChange}:{label?:string;options:Array<string|{value:string;label:string}>;value:string;onChange:(value:string)=>void}) {
  const control=<span className="ad-select"><select aria-label={label||undefined} value={value} onChange={event=>onChange(event.target.value)}>{options.map(item=>{
    const option=typeof item==='string'?{value:item,label:item}:item
    return <option key={option.value} value={option.value}>{option.label}</option>
  })}</select><ChevronDown aria-hidden="true" size={14}/></span>
  return label?<label className="ad-field"><span>{label}</span>{control}</label>:control
}
export function Section({title,children,className=''}:{title:string;children:ReactNode;className?:string}) {
  return <section className={'ad-panel '+className}><h2>{title}</h2>{children}</section>
}
export function Title({children,actions}:{children:ReactNode;actions?:ReactNode}) {
  return <div className="ad-title"><h1>{children}</h1>{actions&&<div className="ad-actions">{actions}</div>}</div>
}
export function Pill({children,tone='neutral'}:{children:ReactNode;tone?:'neutral'|'green'|'amber'}) {
  return <span className={'ad-pill '+tone}><span aria-hidden="true">•</span> {children}</span>
}
export function Notice({kind='success',children}:{kind?:'success'|'error';children:ReactNode}) {
  return children?<p className={'ad-notice '+kind} role={kind==='error'?'alert':'status'}>{children}</p>:null
}
export function Avatar({name,src}:{name:string;src?:string}) {
  return <span className="ad-avatar" aria-hidden="true">{src?<img src={src} alt=""/>:initials(name)}</span>
}
export function useAction() {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  async function run(action:()=>Promise<unknown>,success='') {
    if(busy) return
    setBusy(true);setError('');setMessage('')
    try {await action();setMessage(success)}
    catch(reason){setError(asError(reason))}
    finally {setBusy(false)}
  }
  return {busy,error,message,run}
}
export const exportCsv=(name:string,rows:Array<Array<string|number>>)=>{
  const csv=rows.map(row=>row.map(cell=>{
    const value=String(cell)
    return '"'+(/^[=+@\-\t\r]/.test(value)?"'":'')+value.replaceAll('"','""')+'"'
  }).join(',')).join('\r\n')
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=name+'.csv';a.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function Password({label,name,autoComplete}:{label:string;name:string;autoComplete:string}) {
  const [show,setShow]=useState(false)
  return <label className="ad-field"><span>{label}</span><span className="ad-password"><input name={name} type={show?'text':'password'} required minLength={name==='recovery'?undefined:12} maxLength={128} autoComplete={autoComplete} placeholder={label==='Kata sandi'?'Masukkan kata sandi':undefined}/><button type="button" aria-label={show?'Sembunyikan kata sandi':'Tampilkan kata sandi'} onClick={()=>setShow(value=>!value)}>{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>
}
const signInPath='/signin-with-chatgpt?return_to='+encodeURIComponent('/admin')
export function AuthScreen({session,forgot,onSignIn}:{session:Session;forgot:boolean;onSignIn:()=>Promise<void>}) {
  const action=useAction()
  const [verified,setVerified]=useState(false)
  useEffect(()=>setVerified(false),[forgot])
  const local=location.hostname==='localhost'||location.hostname==='127.0.0.1'
  const [resetEmail,setResetEmail]=useState(session.email)
  const [recovery,setRecovery]=useState('')
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=new FormData(event.currentTarget)
    if(forgot && !verified) {setResetEmail(String(form.get('email')));setRecovery(String(form.get('recovery')??''));setVerified(true);return}
    if(forgot) {
      void action.run(async()=>{
        await api('admin/recover',{...Object.fromEntries(form),email:resetEmail,recovery})
        setVerified(false)
      },'Kata sandi diperbarui. Kembali ke halaman masuk.')
      return
    }
    void action.run(async()=>{
      await api('admin/sign-in',{email:form.get('email'),password:form.get('password'),remember:form.has('remember')})
      await onSignIn()
    })
  }
  return <div className="ad-auth">
    <img className="ad-auth-image" src={photo(7)} alt="Parfum Senja MFSÉLA"/>
    <div className="ad-auth-body"><div className="ad-auth-inner">
      <div className="ad-brand"><span>MFSÉLA</span><small>ADMIN</small></div>
      <h1>{forgot?'Lupa kata sandi?':'Masuk'}</h1>
      {forgot&&<p className="ad-description">Verifikasi email pemilik untuk mengatur ulang kata sandi admin.</p>}
      {session.setup&&!forgot&&<p className="ad-description">Akses pertama. Buat kata sandi admin minimal 12 karakter.</p>}
      {session.needsSiteSignIn?<a className="ad-primary ad-full" href={signInPath} target="_top">Masuk dengan ChatGPT</a>:
      <form onSubmit={submit} key={String(forgot)+'-'+String(verified)}>
        {(!forgot||!verified)&&<Field type="email" label="Email" name="email" required defaultValue={session.email} autoComplete="username" placeholder="Masukkan email Anda"/>}
        {forgot?(verified?<><Password label="Kata sandi baru" name="password" autoComplete="new-password"/><Password label="Konfirmasi kata sandi" name="confirmation" autoComplete="new-password"/></>:local&&<Password label="Kode pemulihan lokal" name="recovery" autoComplete="off"/>):
          <><Password label="Kata sandi" name="password" autoComplete={session.setup?'new-password':'current-password'}/>
            <div className="ad-auth-options"><label><input name="remember" type="checkbox"/> Ingat saya</label><Link to="/admin/lupa-kata-sandi">Lupa kata sandi?</Link></div></>}
        <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
        <button className="ad-primary ad-full" disabled={action.busy}>{forgot?(verified?'Simpan kata sandi':'Lanjutkan'):'Masuk'}</button>
      </form>}
      {forgot&&<Link className="ad-back" to="/admin/masuk">Kembali ke halaman masuk</Link>}
    </div></div>
  </div>
}
