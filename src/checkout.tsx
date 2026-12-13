import { useRef, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { money, photo, productUrl, regularShipping, type Item } from './model'
import { useShop } from './store'
import { Close, Dialog, Message } from './ui'

interface DemoPayment {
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
    if (!p) return null
    const size = p.sizes[item.size]
    return <article className="cart-row" key={item.id+':'+item.size}>
      <Link to={productUrl(p)} tabIndex={summary?-1:undefined}><img src={photo(p.i)} alt={p.name}/></Link>
      <div><strong>{p.name}</strong><div>{size}{summary?' × '+item.qty:''}</div>
        {!summary && <div className="quantity">
          <button aria-label={'Kurangi '+p.name+' '+size} onClick={()=>quantity(item,-1)}>−</button><span>{item.qty}</span><button aria-label={'Tambah '+p.name+' '+size} onClick={()=>quantity(item,1)}>+</button><button className="under" aria-label={'Hapus '+p.name+' '+size} onClick={()=>remove(item)}>Hapus</button>
        </div>}
      </div><span>{money(p.prices[item.size]*item.qty)}</span>
    </article>
  })}</div>
}
export function Cart({drawer=false,close}: {drawer?:boolean;close?:()=>void}) {
  const {cart,subtotal} = useShop()
  if(!drawer && !cart.length) return <Message title="Keranjang masih kosong">Mulai dengan satu aroma atau coba Discovery Set.</Message>
  return <section className={drawer?'cart-panel':'narrow page cart-page'}>
    <div className="cart-title"><h2>Keranjang</h2>{close && <Close onClick={close} focus/>}</div>
    {cart.length ? <><Rows/><p className="shipping-note">{subtotal>=500000?'Kamu mendapat gratis ongkir reguler.':'Tambah '+money(500000-subtotal)+' untuk gratis ongkir reguler.'}</p>
    <div className="shipping-meter" aria-hidden="true"><span style={{width:Math.min(100, subtotal/5000)+'%'}}/></div>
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
  const {cart,subtotal} = useShop()
  const navigate = useNavigate()
  const [express,setExpress] = useState(false)
  const [promo,setPromo] = useState('')
  const [promoResult,setPromoResult] = useState<'valid'|'invalid'|null>(null)
  const discount = promoResult==='valid' ? Math.round(subtotal*.1) : 0
  const delivery = express ? 40000 : regularShipping(subtotal)
  const total = subtotal-discount+delivery
  if(!cart.length) return <Message title="Keranjang masih kosong">Mulai dengan satu aroma atau coba Discovery Set.</Message>
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    navigate('/pembayaran',{state:{total,items:cart} satisfies DemoPayment})
  }
  function applyPromo() {
    if(promoResult==='valid') {
      setPromo('')
      setPromoResult(null)
    } else setPromoResult(promo.trim().toUpperCase()==='SELA10'?'valid':'invalid')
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
        <div className="promo-input"><input id="promo" value={promo} readOnly={promoResult==='valid'} onChange={e=>{setPromo(e.target.value);setPromoResult(null)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();applyPromo()}}}/><button className="solid" type="button" onClick={applyPromo}>{promoResult==='valid'?'Hapus':'Terapkan'}</button></div>
        {promoResult && <p className={'promo-result '+promoResult} role="status">{promoResult==='valid'?'Promo berhasil diterapkan':'Kode promo tidak valid'}</p>}
        <dl><div><dt>Subtotal</dt><dd>{money(subtotal)}</dd></div>
        {discount>0 && <div className="valid"><dt>Diskon 10%</dt><dd>−{money(discount)}</dd></div>}
        <div><dt>Pengiriman</dt><dd>{delivery?money(delivery):'Gratis'}</dd></div></dl>
        <div className="total"><span>Total</span><span>{money(total)}</span></div>
        <button className="solid full" type="submit">Buat pesanan →</button>
      </section>
    </form>
  </section>
}

export function Payment() {
  const {finish} = useShop()
  const {state} = useLocation()
  const navigate = useNavigate()
  const confirmed = useRef(false)
  const payment = state as DemoPayment | null
  if(!payment || !Array.isArray(payment.items) || !payment.items.length || !Number.isSafeInteger(payment.total) || payment.total<=0) {
    return <Navigate to="/checkout" replace/>
  }
  const {total,items} = payment
  function checkStatus() {
    if(confirmed.current) return
    confirmed.current = true
    finish(items)
    navigate('/pesanan-berhasil',{replace:true,state:{paidTotal:total}})
  }
  return <section className="narrow page payment">
    <h1>Pembayaran QRIS</h1>
    <div className="payment-card">
      <p className="eyebrow">SIMULASI PEMBAYARAN</p>
      <div className="payment-amount"><span>Total pembayaran</span><strong className="serif">{money(total)}</strong></div>
      <img className="payment-qr" src="/qris-simulasi.png" alt="Kode QR contoh yang tidak dapat digunakan untuk membayar" width={180} height={180}/>
      <p className="payment-status">Menunggu pembayaran</p>
      <p>Kode QR ini hanya untuk simulasi. Untuk menyelesaikan demo, tekan tombol di bawah.</p>
      <button className="solid full" type="button" onClick={checkStatus}>Cek status pembayaran</button>
    </div>
  </section>
}

export function PaymentConfirmation() {
  const {state} = useLocation()
  const total = state?.paidTotal
  if(typeof total!=='number' || !Number.isSafeInteger(total) || total<=0) return <Navigate to="/checkout" replace/>
  return <Message title="Pesanan berhasil dibuat" action="Lanjut belanja →">
    <strong>Lunas (simulasi) · {money(total)}</strong><br/>
    Terima kasih telah memilih MFSÉLA.
  </Message>
}
