import { useEffect, useRef, useState } from 'react'
import { perfumePlaceholder, StoreImage } from './store-image'

const poster='/Media/senja-semprot.webp'

export function PerfumeFilm() {
  const videoRef=useRef<HTMLVideoElement>(null)
  const [unavailable,setUnavailable]=useState(false)

  useEffect(()=>{
    const video=videoRef.current
    if (!video || typeof IntersectionObserver==='undefined') return
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
    const observer=new IntersectionObserver(entries=>{
      if (!entries.some(entry=>entry.isIntersecting)) return
      observer.disconnect()
      if (!reduceMotion.matches && !document.hidden && video.paused && !video.ended && video.currentTime===0) {
        void video.play().catch(()=>{})
      }
    },{threshold:0.5})
    observer.observe(video)
    return ()=>observer.disconnect()
  },[unavailable])

  return <section className="wrap perfume-film" aria-labelledby="perfume-film-title">
    <h2 id="perfume-film-title">Semprotan Senja</h2>
    {unavailable ? <>
      <StoreImage className="perfume-film-frame" src={poster} alt="Botol parfum Senja MFSÉLA"/>
      <p role="status">Video belum bisa dimuat.</p>
    </> :
    <video className="perfume-film-frame" ref={videoRef} src="/Media/senja-semprot.mp4" poster={poster}
      style={perfumePlaceholder} aria-label="Semprotan halus dari botol parfum Senja MFSÉLA"
      width={960} height={540} muted playsInline controls preload="none" onError={()=>setUnavailable(true)}/>}
  </section>
}
