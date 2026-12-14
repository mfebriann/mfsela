import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { StoreImage } from './store-image'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Admin } from './admin'
import { catalogRevisionKey } from './api'
import { Catalog, Detail, Wishlist } from './catalog'
import { Cart, Checkout, Field, Payment, PaymentConfirmation, RemoveDialog } from './checkout'
import { Guide, Home, Story } from './editorial'
import { adminPreview, defaultSettings, money, productPhoto, productUrl, readCart, readWishlist, save, shipping, slug, soldOut, storefrontHome, type Item, type Product, type ShopSettings } from './model'
import { Store, useShop } from './store'
import { Close, Dialog, Disclosure, Icon, Message } from './ui'
import './style.css'

const nav = [['Koleksi','/koleksi'],['Cerita Kami','/cerita-kami'],['Panduan Aroma','/panduan-aroma'],['Kontak','/kontak']]
const footer = [
  ['KOLEKSI',[['Semua parfum','/koleksi'],['Discovery Set','/produk/discovery-set'],['Panduan Aroma','/panduan-aroma']]],
  ['TENTANG',[['Cerita Kami','/cerita-kami'],['Hubungi Kami','/kontak']]],
  ['BANTUAN',[['Pengiriman & retur','/bantuan'],['Privasi & ketentuan','/privasi'],['Uji tampilan','/koleksi?uji=memuat']]],
  ['AKUN',[['Profil','/akun'],['Wishlist','/wishlist'],['Keranjang','/keranjang']]]
] as const

function Footer({home}: {home:boolean}) {
  return <footer data-spray={home?'right':undefined}><div className="wrap">
    <Link className="logo" to={storefrontHome}>MFSÉLA</Link><p>Aroma yang tinggal dalam ingatan.</p>
    <div className="footer-grid">{footer.map(([name,links])=><div key={name}><div className="eyebrow">{name}</div>{links.map(([label,url])=><Link key={url} to={url}>{label}</Link>)}</div>)}</div>
    <div className="footer-bottom"><span>© 2026 MFSÉLA</span><Link to={storefrontHome} state={{scrollHome:true}}>Kembali ke beranda ↑</Link></div>
  </div></footer>
}
const searchSuggestions = ['Melati','Segar','Kayu','Vanila']

function Search({close}: {close:()=>void}) {
  const {products} = useShop()
  const [query,setQuery] = useState('')
  const term = query.trim().toLocaleLowerCase('id')
  const results = term
    ? products.filter(p=>[p.name,p.family,p.notes,p.a,p.b,p.c,p.mood].join(' ').toLocaleLowerCase('id').includes(term))
    : products.slice(0,3)
  return <Dialog type="search" label="Cari di MFSÉLA" close={close}>
    <div className="search-inner">
      <div className="dialog-title"><h3>Cari di MFSÉLA</h3><Close onClick={close}/></div>
      <input data-focus type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Cari di MFSÉLA"/>
      <div className="search-suggestions" role="group" aria-label="Saran pencarian">
        {searchSuggestions.map(word=><button type="button" key={word}
          aria-pressed={term===word.toLocaleLowerCase('id')} onClick={()=>setQuery(word)}><span className="under">{word}</span></button>)}
      </div>
      <div aria-live="polite">
        {!term && results.length > 0 && <h4 className="search-recommendations">Rekomendasi</h4>}
        {results.map(p=><Link className="search-result" to={productUrl(p)} key={p.i} onClick={close}>
          <StoreImage src={productPhoto(p)} alt=""/><div>{p.name}<small>{p.notes}</small></div><span>{money(p.prices[0])}</span>
        </Link>)}
        {term && results.length === 0 && <Message title="Aroma belum ditemukan">Coba nama bahan atau kata yang lebih singkat.</Message>}
      </div>
    </div>
  </Dialog>
}
function Account() {
  const {notify} = useShop()
  const navigate = useNavigate()
  return <section className="narrow page account"><h2>Akun Saya</h2><div className="account-links"><Link className="under" to="/wishlist">Wishlist</Link><Link className="under" to="/keranjang">Keranjang</Link></div>
    <h3>Masuk</h3><small>Gunakan data contoh.</small>
    <form onSubmit={e=>{e.preventDefault();notify('Masuk berhasil');navigate('/koleksi')}}>
      <Field label="Email" type="email" autoComplete="username"/><Field label="Kata sandi" type="password" autoComplete="current-password"/>
      <div className="account-actions"><button className="solid">Masuk</button><Link to="/koleksi">Lanjut sebagai tamu</Link></div>
    </form>
  </section>
}
function Contact() {
  const {notify,settings} = useShop()
  return <section className="narrow page contact"><h2>Hubungi Kami</h2><p>{settings.hours}</p>{settings.email&&<a className="under" href={'mailto:'+settings.email}>{settings.email}</a>}
    <form onSubmit={e=>{e.preventDefault();e.currentTarget.reset();notify('Terima kasih atas pesanmu.')}}>
      <Field label="Nama" autoComplete="name"/><Field label="Email" type="email" autoComplete="email"/><label className="field">Pesan<textarea required rows={5}/></label><button className="solid">Kirim pesan</button>
    </form>
  </section>
}
function Help() {
  const {settings}=useShop()
  return <section className="narrow page help"><h2>Bantuan</h2><Disclosure title="Berapa ongkirnya?">{shipping(settings)}</Disclosure><Disclosure title="Bagaimana jika pesanan rusak?">Hubungi kami jika pesananmu tiba dalam kondisi rusak.</Disclosure><Link className="under" to="/kontak">Hubungi Kami</Link></section>
}
function Missing() {
  return <Message title="404 · Halaman tidak ditemukan" to={storefrontHome} action="Beranda →">Kembali ke beranda untuk melanjutkan.</Message>
}
function ProductRoute({status}:{status:string}) {
  const {slug:productSlug} = useParams()
  const [query] = useSearchParams()
  const {products} = useShop()
  const p = products.find(item=>slug(item)===productSlug)
  const size = p?.sizes.findIndex(value=>value.replace(' ','')===query.get('ukuran')) ?? -1
  if(!p&&status==='loading') return <section className="wrap page loading" aria-busy="true"><h2>Memuat produk...</h2></section>
  if(!p&&status==='error') return <Message title="Produk gagal dimuat">Periksa koneksi lalu muat ulang halaman.</Message>
  return p ? <Detail key={p.i+':'+size} p={p} initialSize={Math.max(0,size)}/> : <Missing/>
}

function Toast({text}: {text:string}) {
  return <div className={'toast'+(text?' visible':'')} role="status">{text}</div>
}

function SiteHeader({children}: {children:ReactNode}) {
  const [hidden,setHidden] = useState(false)
  useEffect(()=>{
    let previousY = Math.max(0,window.scrollY)
    let directionStart = previousY
    let direction = 0
    let frame = 0

    function update() {
      frame = 0
      const bottom = Math.max(0,document.documentElement.scrollHeight-window.innerHeight)
      const y = Math.max(0,Math.min(window.scrollY,bottom))
      const nextDirection = Math.sign(y-previousY)
      if(nextDirection && nextDirection!==direction) {
        direction = nextDirection
        directionStart = previousY
      }
      previousY = y
      if(y<=80) setHidden(false)
      else if(Math.abs(y-directionStart)>=8) setHidden(direction>0)
    }
    function onScroll() {
      if(!frame) frame = window.requestAnimationFrame(update)
    }
    window.addEventListener('scroll',onScroll,{passive:true})
    return ()=>{
      window.removeEventListener('scroll',onScroll)
      window.cancelAnimationFrame(frame)
    }
  },[])
  return <header className={hidden?'site-header is-hidden':'site-header'}>{children}</header>
}

type Overlay = 'search'|'cart'|'menu'|null
function App() {
  const location = useLocation()
  const navigate = useNavigate()
  const [products,setProducts] = useState<Product[]>([])
  const [settings,setSettings] = useState(defaultSettings)
  const [status,setStatus] = useState('pending')
  const [initialLoad,setInitialLoad] = useState(true)
  const [retry,setRetry] = useState(0)
  const [wishlist,setWishlist] = useState(readWishlist)
  const [cart,setCart] = useState(readCart)
  const [overlay,setOverlay] = useState<Overlay>(null)
  const [removal,setRemoval] = useState<Item|null>(null)
  const [toast,setToast] = useState('')
  const toastTimer = useRef(0)
  const catalogLoaded = useRef(false)
  const runLoadingView = location.pathname==='/koleksi' && new URLSearchParams(location.search).get('uji')==='memuat'
  const scrollHomeRequest = location.pathname===storefrontHome && location.state?.scrollHome ? location.key : null
  const clearOverlay = () => setOverlay(null)
  useEffect(()=>{
    if(!runLoadingView) return
    const id = window.setTimeout(()=>navigate('/koleksi',{replace:true}),1500)
    return ()=>clearTimeout(id)
  },[runLoadingView,navigate])
  useEffect(()=>{
    const controller = new AbortController()
    const delay = catalogLoaded.current ? undefined : window.setTimeout(()=>setStatus('loading'),750)
    fetch('/api/catalog',{signal:controller.signal,cache:'no-store'}).then(response=>{
      if(!response.ok) throw new Error('Gagal memuat koleksi')
      return response.json() as Promise<{products:Product[];settings:ShopSettings}>
    }).then(data=>{
      if(controller.signal.aborted) return
      catalogLoaded.current=true
      setProducts(data.products)
      setSettings(data.settings)
      setStatus('ready')
      setInitialLoad(false)
    }).catch(()=>{
      if(!controller.signal.aborted&&!catalogLoaded.current){setStatus('error');setInitialLoad(false)}
    }).finally(()=>clearTimeout(delay))
    return ()=>{clearTimeout(delay);controller.abort()}
  },[retry])
  useEffect(()=>{
    const refresh=()=>setRetry(n=>n+1)
    const onVisible=()=>{if(document.visibilityState==='visible') refresh()}
    const onRestore=(event:PageTransitionEvent)=>{if(event.persisted) refresh()}
    const onCatalogChange=(event:StorageEvent)=>{if(event.key===catalogRevisionKey) refresh()}
    window.addEventListener('focus',refresh)
    window.addEventListener('pageshow',onRestore)
    window.addEventListener('storage',onCatalogChange)
    document.addEventListener('visibilitychange',onVisible)
    return ()=>{
      window.removeEventListener('focus',refresh)
      window.removeEventListener('pageshow',onRestore)
      window.removeEventListener('storage',onCatalogChange)
      document.removeEventListener('visibilitychange',onVisible)
    }
  },[])
  useEffect(()=>save('mfsela-wishlist',wishlist),[wishlist])
  useEffect(()=>save('mfsela-cart',cart),[cart])
  useEffect(()=>{
    function sync(e:StorageEvent) {
      if(e.key==='mfsela-wishlist') setWishlist(readWishlist())
      if(e.key==='mfsela-cart') setCart(readCart())
    }
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener('storage',sync);clearTimeout(toastTimer.current)}
  },[])
  useLayoutEffect(()=>{
    setOverlay(null)
    setRemoval(null)
    if(location.hash) requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView())
    else {
      const smooth = scrollHomeRequest && !matchMedia('(prefers-reduced-motion: reduce)').matches
      window.scrollTo({top:0,left:0,behavior:smooth?'smooth':'auto'})
    }
  },[location.pathname,location.hash,scrollHomeRequest])
  function notify(message:string) {
    clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(()=>setToast(''),3000)
  }
  const same = (a:Item,b:Item) => a.id===b.id && a.size===b.size
  function add(p:Product,size:number) {
    if(soldOut(p,size)) return
    const item={id:p.i,size,qty:1}
    if((cart.find(row=>same(row,item))?.qty??0)>=(p.stock?.[size]??Infinity)){notify('Jumlah di keranjang sudah mencapai stok.');return}
    setCart(items=>items.some(row=>same(row,item))?items.map(row=>same(row,item)?{...row,qty:row.qty+1}:row):[...items,item])
    setOverlay('cart')
    notify(p.name+' ditambahkan ke keranjang')
  }
  function quantity(item:Item,delta:number) {
    if(item.qty===1 && delta<0) setRemoval(item)
    else if(delta>0 && item.qty>=(products.find(p=>p.i===item.id)?.stock?.[item.size]??Infinity)) notify('Jumlah di keranjang sudah mencapai stok.')
    else setCart(items=>items.map(row=>same(row,item)?{...row,qty:Math.max(1,row.qty+delta)}:row))
  }
  function finish(purchased:Item[]) {
    setCart(items=>items.flatMap(item=>{
      const qty = item.qty-(purchased.find(row=>same(row,item))?.qty ?? 0)
      return qty>0?[{...item,qty}]:[]
    }))
  }
  const subtotal=cart.reduce((sum,row)=>sum+(products.find(p=>p.i===row.id)?.prices[row.size]??0)*row.qty,0)
  const count=cart.reduce((sum,item)=>sum+item.qty,0)
  const home=location.pathname===storefrontHome
  const retryLoad=()=>setRetry(n=>n+1)
  return <Store.Provider value={{products,settings,reload:retryLoad,wishlist,cart,subtotal,toggle:id=>setWishlist(before=>before.includes(id)?before.filter(value=>value!==id):[...before,id]),add,quantity,remove:setRemoval,finish,notify}}>
    <SiteHeader>{settings.showAnnouncement&&settings.announcement&&<Link className="announcement" to="/bantuan">{settings.announcement}　 →</Link>}
      <div className="navbar">
        <button className="icon menu-toggle" aria-label="Buka menu" onClick={()=>setOverlay('menu')}><Icon name="menu"/></button>
        <Link className="logo" to={storefrontHome}>MFSÉLA</Link>
        <nav aria-label="Navigasi utama">{nav.map(([label,path])=><NavLink key={path} to={path}>{label}</NavLink>)}</nav>
        <div className="nav-icons">
          <button className="icon" aria-label="Cari" onClick={()=>setOverlay('search')}><Icon name="search"/></button>
          <Link className="icon" to="/wishlist" aria-label={'Wishlist, '+wishlist.length+' pilihan'}><Icon name="heart"/>{wishlist.length>0 && <sup>{wishlist.length}</sup>}</Link>
          <Link className="icon nav-account" to="/akun" aria-label="Akun Saya"><Icon name="user"/></Link>
          <button className="icon" aria-label={'Keranjang, '+count+' barang'} onClick={()=>setOverlay('cart')}><Icon name="bag"/>{count>0 && <sup>{count}</sup>}</button>
        </div>
      </div>
    </SiteHeader>
    <main>
      {initialLoad&&!runLoadingView&&!(location.pathname==='/koleksi'&&status==='loading')?<div className="store-initial-load" role="status" aria-label="Memuat toko"/>:<Routes>
        <Route path={storefrontHome} element={<Home paused={overlay!==null || removal!==null}/>}/>
        <Route path="/koleksi" element={<Catalog status={runLoadingView?'loading':status} retry={retryLoad}/>}/>
        <Route path="/produk/:slug" element={<ProductRoute status={status}/>}/>
        <Route path="/panduan-aroma" element={<Guide/>}/>
        <Route path="/cerita-kami" element={<Story/>}/>
        <Route path="/wishlist" element={<Wishlist/>}/>
        <Route path="/keranjang" element={<Cart/>}/>
        <Route path="/checkout" element={<Checkout/>}/>
        <Route path="/pembayaran" element={<Payment/>}/>
        <Route path="/pesanan-berhasil" element={<PaymentConfirmation/>}/>
        <Route path="/akun" element={<Account/>}/>
        <Route path="/kontak" element={<Contact/>}/>
        <Route path="/bantuan" element={<Help/>}/>
        <Route path="/privasi" element={<Message title="Privasi & ketentuan" extra="privacy">Situs ini menyimpan Wishlist dan keranjang di peramban. Formulir checkout menyimpan informasi penerima pada layanan toko untuk pesanan simulasi. Pembayaran QRIS hanya untuk demo.</Message>}/>
        <Route path="*" element={<Missing/>}/>
      </Routes>}
    </main>
    {!initialLoad&&<Footer home={home}/>}
    {overlay==='search' && <Search close={clearOverlay}/>}
    {overlay==='cart' && <Dialog type="drawer" label="Keranjang" close={clearOverlay}><Cart drawer close={clearOverlay}/><Toast text={toast}/></Dialog>}
    {overlay==='menu' && <Dialog type="menu-panel" label="Menu" close={clearOverlay}><div className="dialog-title"><Link className="logo" to={storefrontHome} onClick={clearOverlay}>MFSÉLA</Link><Close onClick={clearOverlay} focus/></div><nav>{[...nav,['Akun Saya','/akun']].map(([label,path])=><NavLink key={path} to={path} onClick={clearOverlay}>{label}</NavLink>)}</nav></Dialog>}
    {removal && <RemoveDialog item={removal} cancel={()=>setRemoval(null)} confirm={()=>{setCart(items=>items.filter(item=>!same(item,removal)));setRemoval(null)}}/>}
    {overlay!=='cart' && <Toast text={toast}/>}
  </Store.Provider>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Routes>{adminPreview&&<Route path="/" element={<Navigate to="/admin" replace/>}/>}<Route path="/admin/*" element={<Admin/>}/><Route path="*" element={<App/>}/></Routes></BrowserRouter>)
