import { useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { StoreImage } from './store-image'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api } from './api'
import { money, productPhoto, productUrl, regularShipping, type Item } from './model'
import { useShop } from './store'
import { Close, Dialog, Message } from './ui'

interface DemoPayment {
  id: string
  key: string
  total: number
  items: Item[]
}

export function Field({label,...props}: InputHTMLAttributes<HTMLInputElement> & {label:string}) {
  return <label className="field">{label}<input required {...props}/></label>
}
export function Rows({summary=false}: {summary?:boolean}) {
  const {products,cart,quantity,remove} = useShop()
  return <div className="cart-rows">{cart.map(item=>{
    const p = products.find(product=>product.i===item.id)
    if (!p || !p.sizes[item.size]) return <article className="cart-row" key={item.id+':'+item.size}>
      <span/><div>Produk ini sudah tidak tersedia.{!summary&&<div><button className="under" onClick={()=>remove(item)}>Hapus</button></div>}</div>
    </article>
    const size = p.sizes[item.size]
    return <article className="cart-row" key={item.id+':'+item.size}>
      <Link to={productUrl(p)} tabIndex={summary?-1:undefined}><StoreImage src={productPhoto(p)} alt={p.name}/></Link>
      <div><strong>{p.name}</strong><div>{size}{summary?' × '+item.qty:''}</div>
        {!summary && <div className="quantity">
          <button aria-label={'Kurangi '+p.name+' '+size} onClick={()=>quantity(item,-1)}>−</button><span>{item.qty}</span><button aria-label={'Tambah '+p.name+' '+size} onClick={()=>quantity(item,1)}>+</button><button className="under" aria-label={'Hapus '+p.name+' '+size} onClick={()=>remove(item)}>Hapus</button>
        </div>}
      </div><span>{money(p.prices[item.size]*item.qty)}</span>
    </article>
  })}</div>
}
export function Cart({drawer=false,close}: {drawer?:boolean;close?:()=>void}) {
  const {cart,subtotal,settings} = useShop()
  if(!drawer && !cart.length) return <Message title="Keranjang masih kosong">Mulai dengan satu aroma atau coba Discovery Set.</Message>
  return <section className={drawer?'cart-panel':'narrow page cart-page'}>
    <div className="cart-title"><h2>Keranjang</h2>{close && <Close onClick={close} focus/>}</div>
    {cart.length ? <><Rows/><p className="shipping-note">{subtotal>=settings.free?'Kamu mendapat gratis ongkir reguler.':'Tambah '+money(settings.free-subtotal)+' untuk gratis ongkir reguler.'}</p>
    <div className="shipping-meter" aria-hidden="true"><span style={{width:(settings.free?Math.min(100,subtotal/settings.free*100):100)+'%'}}/></div>
    <div className="total"><span>Subtotal</span><span>{money(subtotal)}</span></div>
    <Link className="solid full" to="/checkout" onClick={close}>Lanjut ke checkout →</Link>
    <div className="cart-links"><Link className="under" to="/keranjang" onClick={close}>Lihat keranjang</Link><Link className="under" to="/koleksi" onClick={close}>Lanjut belanja</Link></div></>
    : <section className="message"><h1>Keranjang masih kosong</h1><p>Mulai dengan satu aroma atau coba Discovery Set.</p><Link className="solid" to="/koleksi" onClick={close}>Lanjut belanja →</Link></section>}
  </section>
}
export function RemoveDialog({item,cancel,confirm}: {item:Item;cancel:()=>void;confirm:()=>void}) {
  const p = useShop().products.find(product=>product.i===item.id)
  return <Dialog type="confirm" label="Hapus dari keranjang" close={cancel}>
    <h3>Hapus dari keranjang?</h3><p>{p?.name} · {p?.sizes[item.size]}</p>
    <div className="confirm-actions"><button data-focus className="outline" onClick={cancel}>Batal</button><button className="solid" onClick={confirm}>Hapus</button></div>
  </Dialog>
}
export function Checkout() {
  const {cart,subtotal,settings,reload} = useShop()
  const navigate = useNavigate()
  const [express,setExpress] = useState(false)
  const [promo,setPromo] = useState('')
  const [promoResult,setPromoResult] = useState<'valid'|'invalid'|null>(null)
  const [promoDiscount,setPromoDiscount] = useState(0)
  const [promoError,setPromoError] = useState('')
  const [orderError,setOrderError] = useState('')
  const [busy,setBusy] = useState(false)
  const [checkingPromo,setCheckingPromo] = useState(false)
  const discount = promoResult==='valid' ? promoDiscount : 0
  const service = express?'express':'regular'
  const delivery = express ? settings.express : regularShipping(subtotal,settings)
  const total = subtotal-discount+delivery
  if(!cart.length) return <Message title="Keranjang masih kosong">Mulai dengan satu aroma atau coba Discovery Set.</Message>
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(busy||checkingPromo) return
    const recipient=Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setOrderError('')
    try {
      const payment=await api<{id:string;key:string;total:number}>('checkout/order',{items:cart,service,promo:promoResult==='valid'?promo:'',expectedTotal:total,recipient})
      navigate('/pembayaran',{state:{...payment,items:cart} satisfies DemoPayment})
    } catch(error) {
      setOrderError(error instanceof Error?error.message:'Pesanan gagal dibuat.')
      if(promoResult==='valid') setPromoResult(null)
      reload()
    } finally {setBusy(false)}
  }
  async function applyPromo() {
    if(busy||checkingPromo) return
    if(promoResult==='valid') {
      setPromo('')
      setPromoResult(null)
      return
    }
    setCheckingPromo(true)
    setPromoError('')
    try {
      const quote=await api<{discount:number}>('checkout/quote',{items:cart,service,promo})
      if(!promo.trim()) throw new Error('Masukkan kode promo.')
      setPromoDiscount(quote.discount)
      setPromoResult('valid')
    } catch(error) {
      setPromoResult('invalid')
      setPromoError(error instanceof Error?error.message.replace(/\.$/,''):'Kode promo tidak valid')
    } finally {setCheckingPromo(false)}
  }
  return <section className="wrap page checkout"><h2>Pengiriman</h2>
    <form className="split" onSubmit={submit}>
      <div className="recipient">
        <Field label="Email" name="email" type="email" autoComplete="email"/>
        <Field label="Nama penerima" name="name" autoComplete="name" pattern=".*\S.*"/>
        <Field label="Nomor HP" name="phone" type="tel" autoComplete="tel" pattern="[+]?[0-9](?:[ .\-]?[0-9]){7,14}" title="Masukkan nomor HP yang valid"/>
        <Field label="Alamat lengkap" name="address" autoComplete="street-address" pattern=".*\S.*"/>
        <Field label="Kota" name="city" autoComplete="address-level2" pattern=".*\S.*"/>
        <Field label="Kode pos" name="postal" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}" title="Masukkan lima digit kode pos"/>
        <select aria-label="Pengiriman" value={express?'express':'regular'} onChange={e=>setExpress(e.target.value==='express')}><option value="regular">Reguler · 2–4 hari kerja</option><option value="express">Ekspres · 1–2 hari kerja</option></select>
      </div>
      <section className="order-summary"><h3>Ringkasan pesanan</h3><Rows summary/>
        <label className="field promo-label" htmlFor="promo">Kode promo</label>
        <div className="promo-input"><input id="promo" value={promo} readOnly={promoResult==='valid'||checkingPromo||busy} onChange={e=>{setPromo(e.target.value);setPromoResult(null)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();applyPromo()}}}/><button className="solid" type="button" disabled={checkingPromo||busy} onClick={applyPromo}>{promoResult==='valid'?'Hapus':'Terapkan'}</button></div>
        {promoResult && <p className={'promo-result '+promoResult} role="status">{promoResult==='valid'?'Promo berhasil diterapkan':promoError}</p>}
        <dl><div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
        {discount>0 && <div className="valid"><dt>Diskon {promo.trim().toUpperCase()}</dt><dd>−{money(discount)}</dd></div>}
        <div><dt>Pengiriman</dt><dd>{delivery?money(delivery):'Gratis'}</dd></div></dl>
        <div className="total"><span>Total</span><span>{money(total)}</span></div>
        {orderError&&<p className="promo-result invalid" role="alert">{orderError}</p>}
        <button className="solid full" type="submit" disabled={busy||checkingPromo}>{busy?'Membuat pesanan…':'Buat pesanan →'}</button>
      </section>
    </form>
  </section>
}

export function Payment() {
  const {finish,reload} = useShop()
  const {state} = useLocation()
  const navigate = useNavigate()
  const confirmed = useRef(false)
  const [qrUnavailable,setQrUnavailable] = useState(false)
  const [statusError,setStatusError]=useState('')
  const [checking,setChecking]=useState(false)
  const payment = state as DemoPayment | null
  if(!payment || typeof payment.id!=='string' || typeof payment.key!=='string' || !Array.isArray(payment.items) || !payment.items.length || !Number.isSafeInteger(payment.total) || payment.total<0) {
    return <Navigate to="/checkout" replace/>
  }
  const {total,items,id,key} = payment
  async function checkStatus() {
    if(confirmed.current) return
    confirmed.current = true
    setChecking(true)
    setStatusError('')
    try {
      const order=await api<{id:string;total:number}>('checkout/simulate',{id,key})
      finish(items)
      reload()
      navigate('/pesanan-berhasil',{replace:true,state:{paidTotal:order.total,id:order.id}})
    } catch(error) {
      confirmed.current=false
      setStatusError(error instanceof Error?error.message:'Status pembayaran gagal diperiksa.')
    } finally {setChecking(false)}
  }
  return <section className="narrow page payment">
    <h1>Pembayaran QRIS</h1>
    <div className="payment-card">
      <p className="eyebrow">SIMULASI PEMBAYARAN</p>
      <div className="payment-amount"><span>Total pembayaran</span><strong className="serif">{money(total)}</strong></div>
      {qrUnavailable?<p className="payment-qr payment-qr-fallback" role="status">Kode QR simulasi tidak tersedia.</p>:
      <img className="payment-qr" src="/qris-simulasi.png" alt="Kode QR contoh yang tidak dapat digunakan untuk membayar" width={180} height={180} onError={()=>setQrUnavailable(true)}/>}
      <p className="payment-status">Menunggu pembayaran</p>
      <p>Kode QR ini hanya untuk simulasi. Untuk menyelesaikan demo, tekan tombol di bawah.</p>
      {statusError&&<p className="promo-result invalid" role="alert">{statusError} <Link className="under" to="/checkout">Kembali ke checkout</Link></p>}
      <button className="solid full" type="button" disabled={checking} onClick={checkStatus}>{checking?'Memeriksa…':'Cek status pembayaran'}</button>
    </div>
  </section>
}

export function PaymentConfirmation() {
  const {state} = useLocation()
  const total = state?.paidTotal
  if(typeof total!=='number' || !Number.isSafeInteger(total) || total<0) return <Navigate to="/checkout" replace/>
  return <Message title="Pesanan berhasil dibuat" action="Lanjut belanja →">
    <strong>Lunas (simulasi) · {money(total)}</strong><br/>
    {state.id&&<>Nomor pesanan #{state.id}<br/></>}Terima kasih telah memilih MFSÉLA.
  </Message>
}
