import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { number, rating, ratingText, totalReviews, type Product } from './model'

const paths: Record<string,string> = {
  search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  heart:'M12 21S2 15.4 2 8.6C2 3 8.4 2.2 12 7c3.6-4.8 10-4 10 1.6C22 15.4 12 21 12 21Z',
  user:'M4 22c0-6 3-9 8-9s8 3 8 9 M17 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0',
  bag:'M4 8h16l2 13H2L4 8Z M8 10V6a4 4 0 0 1 8 0v4',
  menu:'M3 6h18M3 12h18M3 18h13',
  close:'M5 5l14 14M19 5 5 19',
  left:'M20 12H4m6-6-6 6 6 6',
  right:'M4 12h16m-6-6 6 6-6 6'
}
export function Icon({ name, filled = false }: { name: string; filled?: boolean }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={paths[name]} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
}
export function Stars({ value }: { value: number }) {
  const filled = Math.round(value)
  return <span className="stars" aria-label={value + ' dari 5 bintang'}><span aria-hidden="true">{'★'.repeat(filled)}<i>{'★'.repeat(5-filled)}</i></span></span>
}
export function Rating({ p }: { p: Product }) {
  return <><Stars value={rating(p)}/> {ratingText(p)} · {number(totalReviews(p))} ulasan</>
}
export function Message({ title, children, to='/koleksi', action='Jelajahi koleksi →', onClick, extra='' }: {title:string; children:ReactNode; to?:string; action?:string; onClick?:()=>void; extra?:string}) {
  return <section className={'message ' + extra}><h1>{title}</h1><p>{children}</p>{onClick ? <button className="solid" onClick={onClick}>{action}</button> : <Link className="solid" to={to}>{action}</Link>}</section>
}
export function Disclosure({ title, children }: {title:string; children:ReactNode}) {
  return <details className="disclosure"><summary>{title}</summary><div>{children}</div></details>
}
export function Dialog({ type, label, close, children }: {type:string; label:string; close:()=>void; children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-focus]')?.focus()
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = oldOverflow
      if (previous?.isConnected) previous.focus({preventScroll: true})
    }
  },[])
  return <dialog ref={ref} className={'dialog '+type} aria-label={label} onCancel={event=>{event.preventDefault();close()}} onClick={event=>{if(event.target===event.currentTarget) close()}}>
    <div className="dialog-body">{children}</div>
  </dialog>
}
export function Close({ onClick, focus=false }: {onClick:()=>void; focus?:boolean}) {
  return <button className="icon close" aria-label="Tutup" onClick={onClick} data-focus={focus ? '' : undefined}><Icon name="close"/></button>
}
