import { gsap } from 'gsap'

/**
 * Links with [data-roll] get a letter roll on hover: each character slides up and an
 * identical copy rises in beneath it, a few milliseconds after its neighbour. The
 * link keeps its plain text as an aria-label, so screen readers read one word.
 */
export function roll() {
  document.querySelectorAll('[data-roll]').forEach((el) => {
    const text = el.textContent.trim()
    el.setAttribute('aria-label', text)
    const wrap = document.createElement('span')
    wrap.className = 'roll'
    wrap.setAttribute('aria-hidden', 'true')
    ;[...text].forEach((c, i) => {
      const s = document.createElement('span')
      s.className = 'roll__c'
      s.dataset.c = c
      s.textContent = c
      s.style.setProperty('--i', i)
      wrap.append(s)
    })
    el.replaceChildren(wrap)
  })
}

/** Elements with [data-magnetic] lean toward the pointer and spring back on leave (fine pointers only). */
export function magnetic() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const inner = el.firstElementChild
    const xTo = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3.out' })
    const yTo = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3.out' })
    const ixTo = inner && gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'power3.out' })
    const iyTo = inner && gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'power3.out' })

    el.addEventListener('pointermove', (e) => {
      // Read live (the page scrolls under us), minus our own offset, so the pull
      // is measured from the resting centre rather than chasing itself.
      const r = el.getBoundingClientRect()
      const dx = e.clientX - (r.left - gsap.getProperty(el, 'x') + r.width / 2)
      const dy = e.clientY - (r.top - gsap.getProperty(el, 'y') + r.height / 2)
      xTo(dx * 0.35); yTo(dy * 0.35)
      if (inner) { ixTo(dx * 0.15); iyTo(dy * 0.15) }
    })
    el.addEventListener('pointerleave', () => {
      gsap.to(inner ? [el, inner] : el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.4)', overwrite: true })
    })
  })
}
