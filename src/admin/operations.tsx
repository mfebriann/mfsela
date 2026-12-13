import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { money, type ShopSettings } from '../model'
import { Avatar, dateText, exportCsv, Field, Notice, Pill, Section, Select, Title, useAction } from './components'
import type { Data, Order, Profile, Promo } from './types'

type DataProps = {data:Data;reload:()=>Promise<void>}
const stages=['Baru','Diproses','Dikirim','Selesai'] as const
const monthFormat=new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',timeZone:'Asia/Jakarta'})
const monthKey=(date:string)=>{
  const parts=monthFormat.formatToParts(new Date(date))
  return parts.find(part=>part.type==='year')?.value+'-'+parts.find(part=>part.type==='month')?.value
}
const monthLabel=(key:string)=>new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T00:00:00Z'))
const todayMonth=()=>monthKey(new Date().toISOString())
const orderLink=(id:string)=>'/admin/pesanan/'+id
const orderLabel=(id:string)=>'#'+id
const matches=(value:string,query:string)=>value.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id'))
const serviceLabel=(order:Order)=>order.service==='express'?'Ekspres · 1–2 hari':'Reguler · 2–4 hari'
const orderTone=(order:Order)=>order.status==='Baru'||order.status==='Diproses'?'amber':'green'

function Table({headers,rows,empty}:{headers:string[];rows:{id:string;cells:ReactNode[]}[];empty:string}) {
  return rows.length?<table className="ad-table ad-records"><thead><tr>{headers.map(header=><th key={header} scope="col">{header}</th>)}</tr></thead><tbody>
    {rows.map(row=><tr key={row.id}>{row.cells.map((cell,index)=><td key={headers[index]} data-label={headers[index]}>{cell}</td>)}</tr>)}
  </tbody></table>:<p className="ad-empty">{empty}</p>
}
function OrderTable({orders}:{orders:Order[]}) {
  return <Table headers={['Pesanan','Pelanggan','Tanggal','Total','Status']} empty="Belum ada pesanan." rows={orders.map(order=>({id:order.id,cells:[
    <Link to={orderLink(order.id)}>{orderLabel(order.id)}</Link>,order.recipient.name,dateText(order.createdAt,true),money(order.total),<Pill tone={orderTone(order)}>{order.status}</Pill>
  ]}))}/>
}
function Trend({month,orders}:{month:string;orders:Order[]}) {
  const monthsDays=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate()
  const today=Number(new Intl.DateTimeFormat('en',{day:'numeric',timeZone:'Asia/Jakarta'}).format(new Date()))
  const dayCount=month===todayMonth()?today:monthsDays
  const days=Array.from({length:dayCount},()=>0)
  orders.forEach(order=>{
    const day=Number(new Intl.DateTimeFormat('en',{day:'numeric',timeZone:'Asia/Jakarta'}).format(new Date(order.createdAt)))
    days[day-1]++
  })
  const step=Math.max(1,Math.ceil(Math.max(...days)/3))
  const x=(index:number)=>36+index/Math.max(1,days.length-1)*542
  const y=(n:number)=>195-n/(step*3)*177
  const labels=[...new Set([0,Math.floor((dayCount-1)/3),Math.floor((dayCount-1)*2/3),dayCount-1])]
  return <>
    <p className="ad-muted">Jumlah pesanan per hari · 1–{dayCount} {monthLabel(month)}</p>
    <svg className="ad-chart" viewBox="0 0 590 230" role="img" aria-label={'Pesanan per hari: '+days.map((n,i)=>(i+1)+': '+n).join(', ')}>
      {[0,1,2,3].map(i=><g key={i}><line x1="36" x2="578" y1={y(i*step)} y2={y(i*step)}/><text x="2" y={y(i*step)+5}>{i*step}</text></g>)}
      {labels.map(i=><text key={i} x={x(i)} y="222" textAnchor="middle">{i+1}</text>)}
      {days.length===1?<circle cx={x(0)} cy={y(days[0])} r="3" fill="#925d33"/>:<polyline points={days.map((n,i)=>x(i)+','+y(n)).join(' ')}/>}
    </svg>
  </>
}
export function Dashboard({data}:DataProps) {
  const months=[...new Set([todayMonth(),...data.orders.map(order=>monthKey(order.createdAt))])].sort().reverse()
  const [month,setMonth]=useState(months[0])
  const orders=data.orders.filter(order=>monthKey(order.createdAt)===month)
  const sales=new Map<number,{name:string;image:string;qty:number}>()
  for(const order of orders) for(const item of order.items) {
    const entry=sales.get(item.id)
    sales.set(item.id,{name:item.name,image:item.image,qty:(entry?.qty??0)+item.qty})
  }
  const low=data.products.filter(p=>p.status==='active'&&p.variants.some(v=>v.stock<=data.settings.low)).length
  const stats=[['Penjualan',money(orders.reduce((sum,o)=>sum+o.total,0))],['Pesanan',orders.length],['Pelanggan',new Set(orders.map(o=>o.recipient.email)).size],['Stok menipis',low]]
  return <>
    <Title actions={<><Select label="Periode" options={months.map(value=>({value,label:monthLabel(value)}))} value={month} onChange={setMonth}/><Link className="ad-primary" to="/admin/produk/tambah">+ Tambah produk</Link></>}>Ringkasan</Title>
    <dl className="ad-stats">{stats.map(([label,value],index)=><div key={label}><dt>{label}</dt><dd>{value}</dd>{index===0&&<small>QRIS simulasi</small>}</div>)}</dl>
    <div className="ad-columns">
      <Section title="Tren pesanan"><Trend month={month} orders={orders}/></Section>
      <Section title="Produk terlaris">
        {[...sales].sort(([,a],[,b])=>b.qty-a.qty).slice(0,3).map(([id,item])=><div key={id} className="ad-kv"><span className="ad-item-line">{item.image&&<img src={item.image} alt=""/>}{item.name}</span><span>{item.qty} terjual</span></div>)}
        {!sales.size&&<p className="ad-empty">Belum ada produk terjual pada periode ini.</p>}
      </Section>
    </div>
    <Section title="Pesanan terbaru" className="ad-top-space"><OrderTable orders={orders.slice(0,4)}/></Section>
  </>
}
export function Orders({data}:DataProps) {
  const [params,setParams]=useSearchParams()
  const [query,setQuery]=useState('')
  const [status,setStatus]=useState('Semua status')
  const email=params.get('email')
  const orders=data.orders.filter(order=>(!email||order.recipient.email===email)&&matches(order.id+' '+order.recipient.name+' '+order.recipient.email,query)&&(status==='Semua status'||status===order.status))
  const months=[...new Set(orders.map(order=>monthKey(order.createdAt)))]
  function download() {
    exportCsv('pesanan-mfsela',[['Pesanan','Pelanggan','Tanggal','Total','Status','Pembayaran'],...orders.map(o=>[o.id,o.recipient.name,dateText(o.createdAt),o.total,o.status,'QRIS simulasi'])])
  }
  return <>
    <Title actions={<button className="ad-secondary" onClick={download} disabled={!orders.length}>Ekspor</button>}>Pesanan</Title>
    <div className="ad-filters"><input type="search" aria-label="Cari pesanan" placeholder="Cari nomor pesanan atau pelanggan..." value={query} onChange={e=>setQuery(e.target.value)}/><Select label="Status pesanan" options={['Semua status',...stages]} onChange={setStatus} value={status}/></div>
    {email&&<div className="ad-kv"><span>Riwayat {email}</span><button className="ad-link" onClick={()=>setParams({})}>Lihat semua</button></div>}
    <div className="ad-stack">{(months.length?months:[todayMonth()]).map(month=><Section title={monthLabel(month)} key={month}><OrderTable orders={orders.filter(o=>monthKey(o.createdAt)===month)}/></Section>)}</div>
  </>
}
export function OrderDetail({data,reload}:DataProps) {
  const {id}=useParams()
  const order=data.orders.find(order=>order.id===id)
  const action=useAction()
  if(!order) return <><Title>Pesanan</Title><p className="ad-empty">Pesanan tidak ditemukan. <Link className="ad-link" to="/admin/pesanan">Kembali</Link></p></>
  const next=stages[stages.indexOf(order.status)+1]
  const actionLabel=next==='Diproses'?'Proses pesanan':next==='Dikirim'?'Tandai dikirim':'Selesaikan pesanan'
  function update(values:Record<string,string>,message:string) {
    void action.run(async()=>{await api('admin/order',{id,...values});await reload()},message)
  }
  function saveTracking(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    update({tracking:String(new FormData(event.currentTarget).get('tracking'))},'Nomor resi disimpan.')
  }
  return <>
    <Title actions={next&&<button className="ad-primary" disabled={action.busy} onClick={()=>update({status:next},'Status pesanan diperbarui.')}>{actionLabel}</button>}>Pesanan {orderLabel(order.id)}</Title>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <div className="ad-columns">
      <Section title="Rincian pesanan">
        <div className="ad-kv ad-first"><span>{dateText(order.createdAt)}</span><Pill tone={orderTone(order)}>{order.status}</Pill></div>
        <p className="ad-muted">Pembayaran QRIS simulasi</p>
        {order.items.map(item=><div className="ad-kv" key={item.id+':'+item.size}><span className="ad-item-line">{item.image&&<img src={item.image} alt=""/>}{item.name} · {item.label} × {item.qty}</span><span>{money(item.price*item.qty)}</span></div>)}
        <div className="ad-kv"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        {order.discount>0&&<div className="ad-kv"><span>Diskon {order.promo}</span><span>−{money(order.discount)}</span></div>}
        <div className="ad-kv"><span>Pengiriman {order.service==='express'?'ekspres':'reguler'}</span><span>{order.delivery?money(order.delivery):'Gratis'}</span></div>
        <div className="ad-kv ad-total"><span>Total</span><span>{money(order.total)}</span></div>
      </Section>
      <div className="ad-stack">
        <Section title="Penerima"><p>{order.recipient.name}<br/>{order.recipient.phone}</p><p className="ad-top-small">{order.recipient.address}, {order.recipient.city} {order.recipient.postal}</p></Section>
        <Section title="Pengiriman"><form onSubmit={saveTracking} key={order.id}>
          <Field label="Layanan" readOnly value={serviceLabel(order)}/><Field label="Nomor resi" name="tracking" maxLength={80} defaultValue={order.tracking} placeholder="Masukkan nomor resi" required/>
          <button className="ad-secondary" disabled={action.busy}>Simpan resi</button>
        </form></Section>
      </div>
    </div>
  </>
}
export function Customers({data}:DataProps) {
  const [query,setQuery]=useState('')
  const [sort,setSort]=useState('Terbaru')
  const contacts=new Map<string,{name:string;email:string;count:number;latest:string}>()
  for(const {recipient,createdAt} of data.orders) {
    const previous=contacts.get(recipient.email)
    if(previous) previous.count++
    else contacts.set(recipient.email,{name:recipient.name,email:recipient.email,count:1,latest:createdAt})
  }
  const customers=[...contacts.values()].filter(c=>matches(c.name+' '+c.email,query))
  if(sort==='Nama A–Z') customers.sort((a,b)=>a.name.localeCompare(b.name,'id'))
  return <>
    <Title actions={<button className="ad-secondary" disabled={!customers.length} onClick={()=>exportCsv('pelanggan-mfsela',[['Nama','Email','Pesanan','Terakhir belanja'],...customers.map(c=>[c.name,c.email,c.count,dateText(c.latest)])])}>Ekspor</button>}>Pelanggan</Title>
    <div className="ad-filters"><input aria-label="Cari pelanggan" placeholder="Cari pelanggan..." type="search" value={query} onChange={event=>setQuery(event.target.value)}/><Select label="Urutkan pelanggan" options={['Terbaru','Nama A–Z']} value={sort} onChange={setSort}/></div>
    <Table headers={['Nama','Email','Pesanan','Terakhir belanja','Tindakan']} empty="Belum ada pelanggan yang cocok." rows={customers.map(c=>({id:c.email,cells:[<span className="ad-item-line"><Avatar name={c.name}/>{c.name}</span>,c.email,c.count,dateText(c.latest,true),<Link className="ad-link" to={'/admin/pesanan?email='+encodeURIComponent(c.email)}>Lihat riwayat</Link>]}))}/>
  </>
}
function Numeric({label,value,update,min=0,max=100000000}:{label:string;value:number;update:(value:number)=>void;min?:number;max?:number}) {
  return <Field label={label} type="number" required min={min} max={max} value={Number.isNaN(value)?'':value} onChange={e=>update(e.target.valueAsNumber)} />
}
export function PromoEditor({data,reload}:DataProps) {
  const [draft,setDraft]=useState(data.promo)
  const action=useAction()
  const edit=<K extends keyof Promo>(key:K,value:Promo[K])=>setDraft(p=>({...p,[key]:value}))
  const used=data.orders.filter(o=>o.promo===data.promo.code).length
  const example=790000
  const discount=example<draft.minimum?0:Math.min(example,Math.max(0,draft.kind==='percentage'?Math.round(example*(draft.discount||0)/100):(draft.discount||0)))
  function submit(event:FormEvent) {
    event.preventDefault()
    void action.run(async()=>{await api('admin/promo',draft);await reload()},'Promo disimpan.')
  }
  return <form onSubmit={submit}>
    <Title actions={<button className="ad-primary" disabled={action.busy}>Simpan perubahan</button>}>Promo</Title>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <div className="ad-columns"><Section title="Kode promo">
      <Field label="Kode" required value={draft.code} maxLength={20} onChange={e=>edit('code',e.target.value.toUpperCase())}/>
      <div className="ad-field-pair"><Select label="Jenis diskon" value={draft.kind} onChange={v=>edit('kind',v as Promo['kind'])} options={[{value:'percentage',label:'Persentase'},{value:'fixed',label:'Nominal'}]}/><Numeric label={draft.kind==='percentage'?'Potongan (%)':'Potongan (Rp)'} min={1} max={draft.kind==='percentage'?100:100000000} value={draft.discount} update={v=>edit('discount',v)}/></div>
      <Numeric label="Minimum belanja (Rp)" value={draft.minimum} update={v=>edit('minimum',v)}/>
      <div className="ad-field-pair"><Field label="Mulai" type="date" value={draft.begins} onChange={e=>edit('begins',e.target.value)}/><Field label="Berakhir" type="date" min={draft.begins||undefined} value={draft.ends} onChange={e=>edit('ends',e.target.value)}/></div>
      <Numeric label="Kuota penggunaan" max={1000000} value={draft.quota} update={v=>edit('quota',v)}/>
      <label className="ad-check"><input type="checkbox" checked={draft.active} onChange={e=>edit('active',e.target.checked)}/> Aktifkan kode promo</label>
    </Section><div className="ad-stack">
      <Section title="Status"><div className="ad-kv"><span>{data.promo.code}</span><Pill tone={data.promo.active?'green':'neutral'}>{data.promo.active?'Aktif':'Nonaktif'}</Pill></div>
        <p>{data.promo.quota?used+' dari '+data.promo.quota+' kode digunakan':used+' penggunaan · Kuota tanpa batas'}</p>{data.promo.quota>0&&<progress className="ad-progress" aria-label="Kuota promo terpakai" max={data.promo.quota} value={used}/>}
      </Section>
      <Section title="Contoh perhitungan"><div className="ad-kv"><span>Subtotal</span><span>{money(example)}</span></div><div className="ad-kv"><span>Diskon {draft.kind==='percentage'?(draft.discount||0)+'%':''}</span><span>−{money(discount)}</span></div><div className="ad-kv"><span>Total produk</span><span>{money(example-discount)}</span></div></Section>
    </div></div>
  </form>
}
export function Reviews({data,reload}:DataProps) {
  const [query,setQuery]=useState('')
  const [rating,setRating]=useState('')
  const [opened,setOpened]=useState('')
  const action=useAction()
  const rows=data.products.flatMap(p=>matches(p.name,query)?p.ulasan.map(([name,score,body],index)=>({p,name,score,body,index,id:p.i+':'+index})):[]).filter(row=>!rating||row.score===Number(rating))
  return <>
    <Title>Ulasan</Title>
    <div className="ad-filters"><input type="search" aria-label="Cari ulasan berdasarkan produk" placeholder="Cari produk..." value={query} onChange={e=>setQuery(e.target.value)}/><Select label="Rating" options={[{value:'',label:'Semua rating'},...[5,4,3,2,1].map(n=>({value:String(n),label:n+' bintang'}))]} value={rating} onChange={setRating}/></div>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <div className="ad-stack">{rows.map(({p,name,score,body,index,id})=>{
      const reply=data.replies[id]
      return <article className="ad-panel ad-review" key={id}>
        <div className="ad-review-row"><span className="ad-item-line">{p.images[0]&&<img src={p.images[0]} alt=""/>}{p.name} <span aria-label={score+' dari 5 bintang'}>{'★'.repeat(score)}{'☆'.repeat(5-score)}</span></span><Pill tone={reply?'green':'amber'}>{reply?'Dibalas':'Belum dibalas'}</Pill></div>
        <p>{body}</p>
        <div className="ad-review-row"><span>{name}</span><button className={reply?'ad-secondary':'ad-primary'} onClick={()=>setOpened(opened===id?'':id)} aria-expanded={opened===id}>{opened===id?'Tutup':reply?'Lihat balasan':'Balas ulasan'}</button></div>
        {opened===id&&<form onSubmit={e=>{
          e.preventDefault()
          const text=new FormData(e.currentTarget).get('reply')
          void action.run(async()=>{await api('admin/reply',{id:p.i,index,text});await reload();setOpened('')},'Balasan disimpan.')
        }}><label className="ad-field">Balasan MFSÉLA<textarea name="reply" defaultValue={reply?.text??''} required maxLength={600} rows={3}/></label><button className="ad-primary" disabled={action.busy}>Simpan balasan</button></form>}
      </article>
    })}</div>
    {!rows.length&&<p className="ad-empty">Tidak ada ulasan yang cocok.</p>}
  </>
}
export function Settings({data,reload}:DataProps) {
  const [draft,setDraft]=useState(data.settings)
  const action=useAction()
  const edit=<K extends keyof ShopSettings>(key:K,value:ShopSettings[K])=>setDraft(s=>({...s,[key]:value}))
  function submit(event:FormEvent) {
    event.preventDefault()
    void action.run(async()=>{await api('admin/settings',draft);await reload()},'Pengaturan toko disimpan.')
  }
  return <form onSubmit={submit}>
    <Title actions={<button className="ad-primary" disabled={action.busy}>Simpan perubahan</button>}>Pengaturan</Title>
    <Notice kind="error">{action.error}</Notice><Notice>{action.message}</Notice>
    <div className="ad-columns"><div className="ad-stack">
      <Section title="Informasi toko"><Field label="Nama toko" required value={draft.name} onChange={e=>edit('name',e.target.value)}/><Field label="Email kontak" type="email" value={draft.email} onChange={e=>edit('email',e.target.value)}/><Field label="Jam layanan" value={draft.hours} onChange={e=>edit('hours',e.target.value)}/></Section>
      <Section title="Pengumuman"><Field label="Teks di atas navigasi" required={draft.showAnnouncement} value={draft.announcement} onChange={e=>edit('announcement',e.target.value)}/><label className="ad-check"><input type="checkbox" checked={draft.showAnnouncement} onChange={e=>edit('showAnnouncement',e.target.checked)}/> Aktif</label></Section>
    </div><Section title="Pengiriman">
      <Numeric label="Reguler · 2–4 hari (Rp)" value={draft.regular} update={v=>edit('regular',v)}/><Numeric label="Ekspres · 1–2 hari (Rp)" value={draft.express} update={v=>edit('express',v)}/><Numeric label="Gratis ongkir reguler mulai (Rp)" value={draft.free} update={v=>edit('free',v)}/>
      <p className="ad-muted">Ambang dihitung dari subtotal sebelum diskon.</p><Numeric label="Batas stok menipis" max={9999} value={draft.low} update={v=>edit('low',v)}/>
    </Section></div>
  </form>
}
export function ProfilePage({profile,reload}:{profile:Profile;reload:()=>Promise<void>}) {
  const [draft,setDraft]=useState(profile)
  const save=useAction()
  const password=useAction()
  const upload=useAction()
  function submit(event:FormEvent) {
    event.preventDefault()
    void save.run(async()=>{await api('admin/profile',draft);await reload()},'Profil disimpan.')
  }
  function changePassword(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form=event.currentTarget
    void password.run(async()=>{await api('admin/password',Object.fromEntries(new FormData(form)));form.reset();await reload()},'Kata sandi diperbarui.')
  }
  return <>
    <Title actions={<button className="ad-primary" type="submit" form="ad-profile" disabled={save.busy||upload.busy}>Simpan perubahan</button>}>Profil</Title>
    <Notice kind="error">{save.error||upload.error}</Notice><Notice>{save.message}</Notice>
    <div className="ad-columns">
      <Section title="Informasi pribadi"><form id="ad-profile" onSubmit={submit}>
        <div className="ad-profile-photo"><Avatar name={draft.name} src={draft.avatar}/><label className="ad-file"><span className="ad-secondary">{upload.busy?'Mengunggah…':'Ubah foto'}</span><input aria-label="Ubah foto profil" type="file" accept="image/png,image/jpeg,image/webp" disabled={upload.busy} onChange={e=>{
          const file=e.target.files?.[0];e.target.value=''
          if(file) void upload.run(async()=>{const {path}=await api<{path:string}>('admin/photo',file);setDraft(p=>({...p,avatar:path}))})
        }}/></label></div>
        <Field label="Nama lengkap" required value={draft.name} onChange={e=>setDraft(p=>({...p,name:e.target.value}))}/><Field label="Email" type="email" readOnly value={draft.email}/><Field label="Nomor HP" type="tel" value={draft.phone} onChange={e=>setDraft(p=>({...p,phone:e.target.value}))}/>
        <div className="ad-kv"><span>Peran</span><Pill tone="green">{draft.role}</Pill></div>
      </form></Section>
      <Section title="Keamanan"><form onSubmit={changePassword}>
        <Field label="Kata sandi saat ini" name="current" autoComplete="current-password" type="password" required/><Field label="Kata sandi baru" name="password" autoComplete="new-password" type="password" minLength={12} maxLength={128} required/><Field label="Konfirmasi kata sandi" name="confirmation" autoComplete="new-password" type="password" minLength={12} maxLength={128} required/>
        <Notice kind="error">{password.error}</Notice><Notice>{password.message}</Notice>
        <button className="ad-secondary" disabled={password.busy}>Ubah kata sandi</button>
      </form></Section>
    </div>
  </>
}
