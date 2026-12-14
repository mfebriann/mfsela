import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { StoreImage } from './store-image'
import { Link } from 'react-router-dom'
import { families, money, photo, productPhoto, productUrl } from './model'
import { useShop } from './store'
import { Cards } from './catalog'
import { Icon } from './ui'
import { Spray } from './spray'
import { PerfumeFilm } from './perfume-film'
import { revealOnScroll } from './scroll-reveal'

const SLIDE_DELAY = 5000

function Hero({paused}:{paused:boolean}) {
  const {products} = useShop()
  const [slide,setSlide] = useState(0)
  const [held,setHeld] = useState(false)
  const [focused,setFocused] = useState(false)
  const [interacting,setInteracting] = useState(false)
  const gesture = useRef<{id:number;x:number;y:number}|null>(null)
  const swiped = useRef(false)
  const candidates = [{p:products.find(p=>p.i===0),image:7,title:<>Senja<br/><em>di Jawa</em></>,action:'Jelajahi Senja →'},
    {p:products.find(p=>p.i===6),image:6,title:<>Discovery<br/><em>Set</em></>,action:'Coba tiga aroma →'},
    {p:products.find(p=>p.i===1),image:1,title:<>Embun</>,action:'Jelajahi Embun →'}]
  const slides = candidates.flatMap(item=>item.p?[{...item,p:item.p}]:[])
  const slideCount = slides.length
  const activeSlide = slideCount ? slide%slideCount : 0
  const suspended = paused || held || focused || interacting

  useEffect(()=>{
    if(suspended||slideCount<2) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: number | undefined
    function schedule() {
      window.clearTimeout(timer)
      if(document.hidden || motion.matches) return
      timer = window.setTimeout(()=>{
        if(!document.hidden && !motion.matches) setSlide(index=>(index+1)%slideCount)
      },SLIDE_DELAY)
    }
    schedule()
    document.addEventListener('visibilitychange',schedule)
    motion.addEventListener('change',schedule)
    return ()=>{
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange',schedule)
      motion.removeEventListener('change',schedule)
    }
  },[suspended,slide,slideCount])

  function moveSlide(direction:number) {
    setSlide(index=>(index+direction+slideCount)%slideCount)
  }
  function startSwipe(event:PointerEvent<HTMLElement>) {
    if(!event.isPrimary || event.button!==0) return
    swiped.current = false
    gesture.current = {id:event.pointerId,x:event.clientX,y:event.clientY}
    setInteracting(true)
  }
  function trackSwipe(event:PointerEvent<HTMLElement>) {
    const start = gesture.current
    if(start?.id!==event.pointerId || event.pointerType!=='mouse') return
    const hero = event.currentTarget
    const x = Math.abs(event.clientX-start.x)
    const y = Math.abs(event.clientY-start.y)
    // Keep receiving a mouse drag that ends outside the banner.
    if(x>=12 && x>y && !hero.hasPointerCapture(event.pointerId)) hero.setPointerCapture(event.pointerId)
  }
  function endSwipe(event:PointerEvent<HTMLElement>) {
    const start = gesture.current
    if(start?.id!==event.pointerId) return
    gesture.current = null
    setInteracting(false)
    if(event.type!=='pointerup') return
    const x = event.clientX-start.x
    const y = event.clientY-start.y
    if(Math.abs(x)<30 || Math.abs(x)<Math.abs(y)*1.25) return
    swiped.current = true
    moveSlide(x<0?1:-1)
  }

  const current = slides[activeSlide]
  if(!current) return null
  return (
    <section className="hero" aria-label="Koleksi pilihan"
      onPointerLeave={event=>{
        if(event.pointerType==='mouse' && !event.currentTarget.hasPointerCapture(event.pointerId)) endSwipe(event)
      }}
      onPointerDown={startSwipe} onPointerMove={trackSwipe} onPointerUp={endSwipe} onPointerCancel={endSwipe}
      onLostPointerCapture={event=>{if(event.target===event.currentTarget) endSwipe(event)}}
      onDragStart={event=>event.preventDefault()}
      onFocus={event=>setFocused(event.target.matches(':focus-visible'))}
      onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)) setFocused(false)}}
      onClickCapture={event=>{
        if(!swiped.current || event.detail===0) return
        swiped.current = false
        event.preventDefault()
        event.stopPropagation()
      }}>
      <div className="hero-media" aria-hidden="true">{slides.map((s,i)=><StoreImage key={s.image} src={s.image===7?photo(7):productPhoto(s.p)} alt="" className={activeSlide===i?'active':''}/>)}</div>
      <div className="hero-copy" key={activeSlide}><div className="eyebrow">EAU DE PARFUM　/　0{activeSlide+1}</div><h1>{current.title}</h1><Link className="solid light" to={productUrl(current.p)}>{current.action}</Link></div>
      <div className="hero-controls">
        <button className="eyebrow" aria-pressed={held} aria-label="Jeda putar otomatis" title={held?'Lanjutkan putar otomatis':'Jeda putar otomatis'} onClick={()=>setHeld(value=>!value)}>0{activeSlide+1} <i/> 0{slideCount}</button>
        <div><button className="icon" aria-label="Slide sebelumnya" onClick={()=>moveSlide(-1)}><Icon name="left"/></button><button className="icon" aria-label="Slide berikutnya" onClick={()=>moveSlide(1)}><Icon name="right"/></button></div>
      </div>
    </section>
  )
}

export function Home({paused}:{paused:boolean}) {
  const {products} = useShop()
  const discovery=products.find(p=>p.i===6)
  const senja=products.find(p=>p.i===0)
  return <>
    <Hero paused={paused}/>
    <section className="wrap best" data-spray="left"><div className="section-title" ref={revealOnScroll}><h2>Paling diminati</h2><Link className="under" to="/koleksi">Lihat semua →</Link></div><Cards products={products.slice(0,3)} featured/></section>
    {discovery&&<section className="wrap split discovery" data-spray="right"><Link className="zoom" ref={revealOnScroll} to={productUrl(discovery)}><StoreImage src={productPhoto(discovery)} alt="Discovery Set"/></Link><div ref={revealOnScroll}><div className="eyebrow">03 AROMA　/　02 ML</div><h2>Discovery <em>Set</em></h2><p>Kenali Senja, Embun, dan Laras di kulitmu sendiri sebelum memilih botol penuh.</p><Link className="solid" to={productUrl(discovery)}>Coba tiga aroma · {money(discovery.prices[0])} →</Link></div></section>}
    <PerfumeFilm/>
    <section className="home-guide" data-spray="left"><div ref={revealOnScroll}><div className="eyebrow">PANDUAN AROMA</div><h2>Aroma apa yang kamu sukai?</h2><Link className="under" to="/panduan-aroma">Temukan pilihanmu →</Link></div></section>
    {senja?.ulasan[0]&&<section className="wrap quote" data-spray="right"><div ref={revealOnScroll}><blockquote>“{senja.ulasan[0][2]}”</blockquote><p>Rani · Senja　<Link className="under" to={productUrl(senja)+'#ulasan'}>Baca ulasan</Link></p></div></section>}
    <section className="wrap split home-story" data-spray="left"><div ref={revealOnScroll}><h2>Dari tanah Jawa</h2><p>Melati di halaman, kayu yang hangat, dan udara setelah hujan.</p><Link className="under" to="/cerita-kami">Cerita Kami →</Link></div><StoreImage ref={revealOnScroll} src={photo(8)} alt="Lanskap Jawa"/></section>
    <Spray paused={paused}/>
  </>
}
export function Guide() {
  return <section className="wrap page guide"><h1>Panduan Aroma</h1><h3>Aroma apa yang kamu sukai?</h3><div className="aromas">{families.slice(1,5).map((name,i)=><Link key={name} ref={revealOnScroll} to={'/koleksi?aroma='+name.toLowerCase()}><span className="zoom"><StoreImage src={photo(9+i)} alt=""/></span><h3>{name} →</h3></Link>)}</div></section>
}
export function Story() {
  return <section className="wrap page split story"><div><h1>Cerita <em>Kami</em></h1><p>MFSÉLA lahir dari ingatan tentang sore di Jawa. Wangi melati dari halaman, kayu yang hangat, dan udara setelah hujan.</p><p>Dalam Senja, kami memadukan melati dan cendana agar hangatnya sore tinggal lebih lama.</p><Link className="under" to="/produk/senja">Jelajahi Senja →</Link></div><StoreImage ref={revealOnScroll} src={photo(8)} alt="Lanskap Jawa"/></section>
}
