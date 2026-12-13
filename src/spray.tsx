import { useEffect, useRef } from 'react'

const clamp = (v: number) => Math.min(1,Math.max(0,v))
function random(seed: number) {
  const n = Math.sin(seed * 78.233) * 43758.5453123
  return n - Math.floor(n)
}

export function Spray({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const layer = canvas.current
    const ctx = layer?.getContext('2d')
    if (!layer || !ctx || paused) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const mobile = matchMedia('(max-width: 600px)')
    const scenes = Array.from(document.querySelectorAll<HTMLElement>('[data-spray]'))
    let pending = 0, width = 0, height = 0, ratio = 1, drawn = false, disposed = false
    function paint() {
      pending = 0
      if (!layer || !ctx) return
      const active = scenes.map(scene => ({scene, top: scene.getBoundingClientRect().top}))
        .find(({top}) => top < height * .77 && top > height * .33)
      if (drawn) ctx.clearRect(0,0,width,height)
      drawn = false
      if (reduced.matches || !active) return
      const {scene, top} = active
      const progress = clamp((height * .77 - top) / (height * .44))
      const fade = progress > .65 ? (1 - progress) / .35 : clamp(progress / .2)
      const spread = 1 - Math.pow(1 - clamp(progress / .82), 2.8)
      const margin = mobile.matches ? 20 : Math.max(52, width * .06)
      const reach = Math.min(width * .34,390,margin + 14 + spread * 64)
      const right = scene.dataset.spray === 'right'
      const count = mobile.matches ? 92 : 190
      const protectedSelectors = 'img,h1,h2,h3,p,blockquote,a,button,small,span'
      const previous = scene.previousElementSibling
      const protectedRects = [scene, previous].flatMap(section => section ? Array.from(section.querySelectorAll(protectedSelectors)) : [])
        .map(el => el.getBoundingClientRect())
      for (let i=0;i<count;i++) {
        const seed = i + 31 * scenes.indexOf(scene)
        const d = (random(seed+3) * .84 + .16) * reach * spread
        const x = right ? width + 5 - d : d - 5
        const y = top - 14 + (random(seed+91)-.5) * (8 + d*.2) + progress*11
        if (protectedRects.some(r => x > r.left-5 && x < r.right+5 && y > r.top-5 && y < r.bottom+5)) continue
        const radius = .35 + random(seed+256) * 1.7
        const alpha = (.10 + random(seed+150)*.3) * fade
        ctx.fillStyle = i % 4 ? 'rgba(184,129,76,' + alpha + ')' : 'rgba(243,218,172,' + alpha + ')'
        ctx.beginPath()
        ctx.arc(x,y,radius,0,Math.PI*2)
        ctx.fill()
      }
      drawn = true
    }
    function schedule() {
      if (!disposed && !pending) pending = requestAnimationFrame(paint)
    }
    function resize() {
      if (!layer || !ctx || disposed) return
      width = innerWidth
      height = innerHeight
      ratio = Math.min(devicePixelRatio || 1, 1.6)
      layer.width = width * ratio
      layer.height = height * ratio
      ctx.setTransform(ratio,0,0,ratio,0,0)
      schedule()
    }
    resize()
    window.addEventListener('scroll',schedule,{passive:true})
    window.addEventListener('resize',resize)
    reduced.addEventListener('change',resize)
    document.fonts.ready.then(resize)
    return () => {
      disposed = true
      cancelAnimationFrame(pending)
      ctx.clearRect(0,0,width,height)
      window.removeEventListener('scroll',schedule)
      window.removeEventListener('resize',resize)
      reduced.removeEventListener('change',resize)
    }
  },[paused])
  return <canvas className="spray" aria-hidden="true" ref={canvas}/>
}
