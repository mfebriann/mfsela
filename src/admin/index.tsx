import { useEffect, useState } from 'react'
import { BarChart3, Bell, Box, ChevronDown, LogOut, Menu, Pencil, Settings2, ShoppingCart, Star, Tag, UserRound, UsersRound, X } from 'lucide-react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { storefrontHome } from '../model'
import { asError, AuthScreen, Avatar, Notice, useAction } from './components'
import { Customers, Dashboard, OrderDetail, Orders, ProfilePage, PromoEditor, Reviews, Settings } from './operations'
import { ProductEditor, Products, Stock } from './products'
import type { Data, Session } from './types'
import './admin.css'

const routes=[
  ['', 'Ringkasan',BarChart3],['produk','Produk',Box],['pesanan','Pesanan',ShoppingCart],['pelanggan','Pelanggan',UsersRound],
  ['promo','Promo',Tag],['ulasan','Ulasan',Star],['pengaturan','Pengaturan',Settings2],['profil','Profil',UserRound],
] as const
const adminUrl=(route:string)=>'/admin'+(route?'/'+route:'')
function EditRoute({data,reload}:{data:Data;reload:()=>Promise<void>}) {
  const {id}=useParams()
  const product=data.products.find(p=>p.i===Number(id))
  return product?<ProductEditor key={id} product={product} reload={reload}/>:<p className="ad-empty">Produk tidak ditemukan. <Link className="ad-link" to="/admin/produk">Kembali</Link></p>
}
export function Admin() {
  const [session,setSession]=useState<Session>()
  const [data,setData]=useState<Data>()
  const [error,setError]=useState('')
  const [menu,setMenu]=useState(false)
  const [popover,setPopover]=useState<'profile'|'notifications'|null>(null)
  const location=useLocation()
  const navigate=useNavigate()
  const action=useAction()
  const section=location.pathname.split('/')[2]||''
  const page=routes.find(([route])=>route===section)?.[1]??'Ringkasan'
  const login=section==='masuk'
  const forgot=section==='lupa-kata-sandi'
  async function reload() {
    const next=await api<Session>('admin/session')
    setSession(next)
    if(next.authenticated) setData(await api<Data>('admin/data'))
    else setData(undefined)
  }
  useEffect(()=>{
    document.title='Admin MFSÉLA'
    return ()=>{document.title='MFSÉLA'}
  },[])
  useEffect(()=>{void reload().catch(reason=>setError(asError(reason)))},[])
  useEffect(()=>{
    setMenu(false)
    setPopover(null)
    window.scrollTo(0,0)
  },[location.pathname])
  useEffect(()=>{
    function close(event:KeyboardEvent) {
      if(event.key==='Escape') {setMenu(false);setPopover(null)}
    }
    window.addEventListener('keydown',close)
    return ()=>window.removeEventListener('keydown',close)
  },[])
  function logout() {
    void action.run(async()=>{
      await api('admin/sign-out',{})
      await reload()
      navigate('/admin/masuk',{replace:true})
    })
  }
  if(error) return <div className="admin ad-loading"><Notice kind="error">{error}</Notice><button className="ad-secondary" onClick={()=>window.location.reload()}>Coba lagi</button></div>
  if(!session) return <div className="admin ad-loading" role="status">Memuat admin…</div>
  if(!session.authenticated) return <div className="admin"><AuthScreen key={section} session={session} forgot={forgot} onSignIn={async()=>{
    await reload()
    if(login||forgot) navigate('/admin',{replace:true})
  }}/></div>
  if(login||forgot) return <Navigate to="/admin" replace/>
  if(!data||!session.profile) return <div className="admin ad-loading" role="status">Memuat admin…</div>
  const {profile}=session
  const low=data.products.filter(p=>p.status==='active'&&p.variants.some(v=>v.stock<=data.settings.low)).length
  const fresh=data.orders.filter(order=>order.status==='Baru').length
  const props={data,reload}
  const links=(start:number,end:number)=>routes.slice(start,end).map(([route,label,Icon])=><NavLink key={route} to={adminUrl(route)} end={!route}><Icon aria-hidden="true" size={19} strokeWidth={1.6}/>{label}</NavLink>)
  return <div className="admin ad-layout">
    {menu&&<button type="button" className="ad-menu-scrim" aria-label="Tutup menu admin" onClick={()=>setMenu(false)}/>}
    <aside className={'ad-sidebar'+(menu?' ad-sidebar-open':'')} id="ad-navigation">
      <Link className="ad-brand" to="/admin"><span>MFSÉLA</span><small>ADMIN</small></Link>
      <nav aria-label="Navigasi admin">{links(0,7)}</nav>
      <nav aria-label="Akun admin" className="ad-sidebar-end">{links(7,8)}<button onClick={logout} disabled={action.busy}><LogOut size={19} strokeWidth={1.6}/>Keluar</button></nav>
    </aside>
    <div className="ad-content">
      <header className="ad-topbar">
        <button className="ad-icon ad-mobile-trigger" onClick={()=>setMenu(!menu)} aria-label={menu?'Tutup menu admin':'Buka menu admin'} aria-expanded={menu} aria-controls="ad-navigation">{menu?<X size={22}/>:<Menu size={22}/>}</button>
        <div className="ad-crumb"><Link to="/admin">Admin</Link><span>/</span><Link to={adminUrl(section)}>{page}</Link></div>
        <Link className="ad-mobile-brand ad-brand" to="/admin"><span>MFSÉLA</span></Link>
        <div className="ad-top-actions">
          <div className="ad-top-pop"><button className="ad-icon" aria-label="Notifikasi" aria-expanded={popover==='notifications'} onClick={()=>setPopover(popover==='notifications'?null:'notifications')}><Bell size={19} strokeWidth={1.6}/></button>
            {popover==='notifications'&&<div className="ad-popover"><Link to="/admin/produk" onClick={()=>setPopover(null)}>{low} produk perlu diisi ulang</Link><Link to="/admin/pesanan" onClick={()=>setPopover(null)}>{fresh} pesanan baru</Link></div>}
          </div>
          <div className="ad-top-pop"><button className="ad-profile-button" aria-label="Menu profil" aria-expanded={popover==='profile'} onClick={()=>setPopover(popover==='profile'?null:'profile')}><Avatar name={profile.name} src={profile.avatar}/><span>{profile.name}</span><ChevronDown size={13}/></button>
            {popover==='profile'&&<div className="ad-popover"><Link to="/admin/profil" onClick={()=>setPopover(null)}><Pencil size={14}/> Profil</Link><Link to={storefrontHome}>Lihat toko</Link><button onClick={logout} disabled={action.busy}>Keluar</button></div>}
          </div>
        </div>
      </header>
      <main className="ad-main">
        <Notice kind="error">{action.error}</Notice>
        <Routes>
          <Route index element={<Dashboard {...props}/>}/>
          <Route path="produk" element={<Products {...props}/>}/>
          <Route path="produk/tambah" element={<ProductEditor key="new" reload={reload}/>}/>
          <Route path="produk/:id" element={<EditRoute {...props}/>}/>
          <Route path="produk/:id/stok" element={<Stock {...props}/>}/>
          <Route path="pesanan" element={<Orders {...props}/>}/>
          <Route path="pesanan/:id" element={<OrderDetail key={location.pathname} {...props}/>}/>
          <Route path="pelanggan" element={<Customers {...props}/>}/>
          <Route path="promo" element={<PromoEditor {...props}/>}/>
          <Route path="ulasan" element={<Reviews {...props}/>}/>
          <Route path="pengaturan" element={<Settings {...props}/>}/>
          <Route path="profil" element={<ProfilePage profile={profile} reload={reload}/>}/>
          <Route path="*" element={<Navigate to="/admin" replace/>}/>
        </Routes>
      </main>
    </div>
  </div>
}
