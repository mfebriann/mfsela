let observer: IntersectionObserver | undefined

export function revealOnScroll(element: HTMLElement | null) {
  if (!element || typeof IntersectionObserver === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (element.getBoundingClientRect().top < window.innerHeight) return

  observer ??= new IntersectionObserver((entries, instance) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const target = entry.target as HTMLElement
      target.dataset.scrollReveal = 'visible'
      instance.unobserve(entry.target)
    }
  })

  element.dataset.scrollReveal = 'waiting'
  const instance = observer
  instance.observe(element)
  return () => {
    instance.unobserve(element)
    delete element.dataset.scrollReveal
  }
}
