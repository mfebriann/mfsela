import { useState } from 'react'
import { StoreImage } from './store-image'
import { Link, useSearchParams } from 'react-router-dom'
import { families, money, number, photo, productPhoto, productUrl, rating, shipping, totalReviews, ratingText, soldOut, type Product } from './model'
import { useShop } from './store'
import { Disclosure, Icon, Message, Rating, Stars } from './ui'
import { revealOnScroll } from './scroll-reveal'

export function Heart({ p }: {p:Product}) {
  const {wishlist,toggle,notify} = useShop()
  const saved = wishlist.includes(p.i)
  function toggleWishlist() {
    toggle(p.i)
    notify(p.name + (saved ? ' dihapus dari Wishlist' : ' ditambahkan ke Wishlist'))
  }
  return <button className="heart icon" aria-pressed={saved} aria-label={(saved ? 'Hapus ' : 'Simpan ') + p.name + (saved ? ' dari Wishlist' : ' ke Wishlist')} onClick={toggleWishlist}><Icon name="heart" filled={saved}/></button>
}
export function Cards({ products, featured=false, buy=false }: {products:Product[]; featured?:boolean; buy?:boolean}) {
  const {add} = useShop()
  return <div className={'cards' + (featured ? ' featured' : '')}>{products.map(p=><article className="card" key={p.i} ref={revealOnScroll}>
    <div className="card-image"><Link className="zoom" to={productUrl(p)} aria-label={p.name}><StoreImage src={productPhoto(p)} alt={p.name}/></Link><Heart p={p}/></div>
    <h3><Link to={productUrl(p)}>{p.name}</Link></h3><p>{p.notes}</p><p className="card-rating"><Rating p={p}/></p><p className="card-price">{money(p.prices[0])} · {p.sizes[0]}</p>
    {buy && <button className="solid" disabled={soldOut(p,0)} onClick={()=>add(p,0)}>{soldOut(p,0)?'Stok habis':'Tambah ke Keranjang'}</button>}
  </article>)}</div>
}
export function Catalog({status,retry}: {status:string; retry:()=>void}) {
  const {products} = useShop()
  const [params,setParams] = useSearchParams()
  const [sort,setSort] = useState('Pilihan')
  const filter = families.find(f=>f.toLowerCase()===params.get('aroma')) ?? 'Semua'
  if(status==='loading') return <section className="wrap page loading" aria-busy="true"><h2>Memuat koleksi...</h2><div className="cards" aria-hidden="true"><i/><i/><i/></div></section>
  if(status==='error') return <Message title="Koleksi gagal dimuat" action="Coba lagi →" onClick={retry}>Periksa koneksi lalu coba kembali.</Message>
  const filtered=products.filter(p=>filter==='Semua' || p.family===filter)
  if(sort==='Harga terendah') filtered.sort((a,b)=>a.prices[0]-b.prices[0])
  if(sort==='Harga tertinggi') filtered.sort((a,b)=>b.prices[0]-a.prices[0])
  if(sort==='Rating tertinggi') filtered.sort((a,b)=>rating(b)-rating(a))
  if(sort==='Terpopuler') filtered.sort((a,b)=>totalReviews(b)-totalReviews(a))
  return <section className="wrap page catalog"><h1>Koleksi Parfum</h1><div className="catalog-controls">
    <div className="filters" aria-label="Kategori aroma">{families.map(f=><button key={f} className={filter===f?'selected':''} aria-pressed={filter===f} onClick={()=>setParams(f==='Semua'?{}:{aroma:f.toLowerCase()},{preventScrollReset:true})}>{f}</button>)}</div>
    <select aria-label="Urutan katalog" value={sort} onChange={e=>setSort(e.target.value)}>{['Pilihan','Terpopuler','Rating tertinggi','Harga terendah','Harga tertinggi'].map(option=><option key={option}>{option}</option>)}</select>
  </div><Cards products={filtered}/></section>
}
export function Wishlist() {
  const {products,wishlist} = useShop()
  const saved = wishlist.flatMap(id=>products.filter(p=>p.i===id))
  return saved.length ? <section className="wrap page"><h1>Wishlist</h1><Cards products={saved} featured buy/></section>
    : <Message title="Wishlist masih kosong" extra="wish-empty">Ketuk ikon hati di foto parfum untuk menyimpannya di sini.</Message>
}

function Reviews({p}: {p:Product}) {
  const [filter,setFilter] = useState('Terbaru')
  const [star,setStar] = useState<number|null>(null)
  const reviews = p.ulasan.map(([name,value,copy],i)=>({name,value,copy,date:20-i,index:i})).filter(r=>star===null || r.value===star)
  if(filter==='Rating tertinggi') reviews.sort((a,b)=>b.value-a.value)
  if(filter==='Rating terendah') reviews.sort((a,b)=>a.value-b.value)
  return <section id="ulasan" className="reviews" ref={revealOnScroll}>
    <h2>Ulasan pelanggan</h2>
    <div className="split">
      <div className="rating-summary"><h2>{ratingText(p)} / 5</h2><p><Rating p={p}/></p>
        <div className="histogram">{p.counts.map((count,i)=><button key={i} aria-pressed={star===5-i} aria-label={(5-i)+' bintang, '+count+' ulasan'} onClick={()=>setStar(star===5-i?null:5-i)}><span>{5-i} ★</span><i><b style={{width:(count/(totalReviews(p)||1)*100)+'%'}}/></i><span>{number(count)}</span></button>)}</div>
      </div>
      <div><div className="review-toolbar"><span>{reviews.length} contoh ulasan</span><select aria-label="Urutan ulasan" value={filter} onChange={e=>setFilter(e.target.value)}>{['Terbaru','Rating tertinggi','Rating terendah'].map(option=><option key={option}>{option}</option>)}</select></div>
        {reviews.map(r=><article className="review" key={r.index}><strong>{r.name}</strong> <Stars value={r.value}/><small>Pembelian terverifikasi · {p.sizes[0]} · {r.date} Mei 2026</small><p>{r.copy}</p>{p.replies?.[r.index]&&<p className="review-reply"><strong>Balasan MFSÉLA</strong><br/>{p.replies[r.index]}</p>}</article>)}
      </div>
    </div>
  </section>
}
export function Detail({p, initialSize}: {p:Product;initialSize:number}) {
  const {products,add,settings} = useShop()
  const [size,setSize] = useState(initialSize)
  const [gallery,setGallery] = useState(0)
  const discovery = p.i===6
  const assets = discovery ? [6,0,1,2] : p.i===0 ? [7,0,13] : [p.i,p.art]
  const images = p.images?.length ? p.images : null
  const originalCover = p.i===0 && images?.[0]===photo(0) && images.includes(photo(7))
  const originalGallery = images?.length===1 && images[0]===photo(p.i)
  const photos = originalCover && images ? [photo(7),...images.filter(path=>path!==photo(7))]
    : !images || originalGallery ? assets.map(photo) : images
  const out = soldOut(p,size)
  const available = p.sizes.filter((_,i)=>!soldOut(p,i))
  const notes = [['Pembuka',p.a],['Inti',p.b],['Dasar',p.c],['Ketahanan',p.hours&&p.hours+' jam*'],['Intensitas',p.power],['Waktu pilihan',p.time]].filter(([,value])=>value)
  const text = p.description || (discovery ? p.mood + '. Bandingkan tiga parfum pada hari berbeda sebelum memilih ukuran penuh.' : p.mood+'. '+p.a+' membuka aroma, disusul '+p.b.toLowerCase()+' dan jejak '+p.c.toLowerCase()+'.')
  return <div className="wrap page detail">
    <Link className="under back" to="/koleksi">← Koleksi</Link>
    <div className="split detail-columns">
      <div><div className="detail-photo zoom"><StoreImage src={photos[gallery]??photos[0]} alt={p.name}/></div>
      <div className="thumbs">{photos.map((id,i)=><button key={id} aria-pressed={gallery===i} aria-label={'Foto '+(i+1)+' '+p.name} onClick={()=>setGallery(i)}><StoreImage src={id} alt=""/></button>)}</div></div>
      <section><p className="eyebrow">{(p.category??'Eau de Parfum').toUpperCase()} · {p.family.toUpperCase()}</p><div className="title-heart"><h1>{p.name}</h1><Heart p={p}/></div>
        <a className="under detail-rating" href="#ulasan"><Rating p={p}/></a>
        <p className="description">{text}</p><div className="serif price">{money(p.prices[size])}</div>
        <div className="sizes" aria-label="Ukuran">{p.sizes.map((s,i)=><button className={size===i?'active':''} key={s} aria-pressed={size===i} onClick={()=>setSize(i)}>{s}</button>)}</div>
        <button className="solid add-detail" disabled={out} onClick={()=>add(p,size)}>{out?'Stok '+p.sizes[size]+' habis':'Tambah ke Keranjang'}</button>
        {out && available.length>0&&<p className="stock-note">Ukuran {available.join(', ')} masih tersedia.</p>}
        <div className="profile" ref={revealOnScroll}><h3>{discovery?'Isi paket':'Profil aroma'}</h3>
        {discovery ? products.slice(0,3).map(q=><Link key={q.i} className="set-row" to={productUrl(q)}><span>{q.name} · 2 ml</span><small>{q.notes} →</small></Link>)
          : <><dl>{notes.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><small>*Perkiraan, tergantung kulit dan cuaca.</small></>}
        </div>
        <Disclosure title="Pemakaian & penyimpanan">Semprotkan pada kulit. Simpan di tempat sejuk, jauh dari sinar matahari langsung.</Disclosure>
        <Disclosure title="Pengiriman & retur">{shipping(settings)} <Link className="under" to="/bantuan">Bantuan</Link></Disclosure>
      </section>
    </div>
    <Reviews p={p}/>
    <section className="related"><h2 ref={revealOnScroll}>Coba juga</h2><Cards products={products.filter(q=>q.i!==p.i).slice(0,3)} featured/></section>
  </div>
}
